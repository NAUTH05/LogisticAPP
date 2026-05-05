// src/routes/orders.js — with driver delivery request flow
import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { query, queryOne } from '../database/db.js';
import { authenticate, isAdmin, isEnterpriseOwner } from '../middleware/authMiddleware.js';

const router = Router();
router.use(authenticate);

const mapOrder = (o) => ({
  id: o.id, code: o.code, status: o.status,
  fromWarehouseId: o.from_warehouse_id, fromWarehouseName: o.from_warehouse_name,
  toWarehouseId: o.to_warehouse_id, toWarehouseName: o.to_warehouse_name,
  cargoName: o.cargo_name, cargoWeight: o.cargo_weight, cargoVolume: o.cargo_volume,
  cargoUnit: o.cargo_unit, cargoNotes: o.cargo_notes,
  enterpriseId: o.enterprise_id, vehicleId: o.vehicle_id, vehiclePlate: o.vehicle_plate,
  driverId: o.driver_id, driverName: o.driver_name,
  requestedDate: o.requested_date,
  timeline: typeof o.timeline === 'string' ? JSON.parse(o.timeline) : (o.timeline || []),
  driverDeliveryRequest: !!o.driver_delivery_request,
  parentOrderId: o.parent_order_id || null,
  orderType: o.order_type || 'normal',
  transportBatchId: o.transport_batch_id || null,
  requestedBatchId: o.requested_batch_id || null,
  joinStatus: o.join_status || null,
  // Populated by driver-route endpoint
  fromLat: o.from_lat != null ? parseFloat(o.from_lat) : null,
  fromLng: o.from_lng != null ? parseFloat(o.from_lng) : null,
  toLat: o.to_lat != null ? parseFloat(o.to_lat) : null,
  toLng: o.to_lng != null ? parseFloat(o.to_lng) : null,
  createdBy: o.created_by, createdAt: o.created_at, updatedAt: o.updated_at,
});

// GET /api/orders — filtered by role
router.get('/', async (req, res) => {
  try {
    const user = req.user;
    let rows;
    if (isAdmin(user)) {
      rows = await query('SELECT * FROM orders ORDER BY created_at DESC');
    } else if (user.enterprisePermissions?.includes('DRIVER') && !isEnterpriseOwner(user)) {
      // Driver: only sees their own assigned orders
      rows = await query('SELECT * FROM orders WHERE driver_id = ? ORDER BY created_at DESC', [user.id]);
    } else {
      // Enterprise member: sees all orders of their enterprise
      // ALSO shows cross-DN child orders (split_child) whose parent belongs to this enterprise
      rows = await query(
        `SELECT * FROM orders
         WHERE enterprise_id = ?
            OR (parent_order_id IS NOT NULL AND parent_order_id IN (
              SELECT id FROM orders WHERE enterprise_id = ?
            ))
            OR id IN (
              SELECT parent_order_id FROM orders
              WHERE enterprise_id = ? AND parent_order_id IS NOT NULL
            )
            OR (join_status = 'pending' AND requested_batch_id IN (
              SELECT DISTINCT transport_batch_id FROM orders
              WHERE enterprise_id = ? AND transport_batch_id IS NOT NULL
            ))
         ORDER BY created_at DESC`,
        [user.enterprise_id, user.enterprise_id, user.enterprise_id, user.enterprise_id]
      );
    }
    res.json(rows.map(mapOrder));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ═══ GET /api/orders/driver-route — MUST be before /:id ═══
router.get('/driver-route', async (req, res) => {
  try {
    const user = req.user;
    const rows = await query(`
      SELECT o.*,
        fw.lat AS from_lat, fw.lng AS from_lng, fw.full_address AS from_address,
        tw.lat AS to_lat, tw.lng AS to_lng, tw.full_address AS to_address
      FROM orders o
      LEFT JOIN warehouses fw ON o.from_warehouse_id = fw.id
      LEFT JOIN warehouses tw ON o.to_warehouse_id = tw.id
      WHERE o.driver_id = ?
        AND o.status IN ('accepted','in_transit')
      ORDER BY o.created_at
    `, [user.id]);
    res.json(rows.map(mapOrder));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/orders/available-batches — trips from other enterprises open for join requests
// Includes: formal batches (transport_batch_id) + single-vehicle trips (grouped by vehicle_id)
router.get('/available-batches', async (req, res) => {
  try {
    const user = req.user;
    if (!user.enterprise_id) return res.json([]);
    const batches = await query(`
      SELECT
        COALESCE(o.transport_batch_id, o.vehicle_id) AS batchId,
        MIN(o.enterprise_id) AS operatorEnterpriseId,
        MIN(e.name) AS operatorEnterpriseName,
        MIN(o.vehicle_id) AS vehicleId,
        MIN(o.vehicle_plate) AS vehiclePlate,
        MIN(v.capacity) AS vehicleCapacity,
        MIN(v.max_volume) AS vehicleMaxVolume,
        SUM(o.cargo_weight) AS totalWeight,
        SUM(o.cargo_volume) AS totalVolume,
        GROUP_CONCAT(DISTINCT o.to_warehouse_name ORDER BY o.to_warehouse_name SEPARATOR ', ') AS destinations,
        COUNT(o.id) AS orderCount
      FROM orders o
      LEFT JOIN enterprises e ON o.enterprise_id = e.id
      LEFT JOIN vehicles v ON o.vehicle_id = v.id
      WHERE o.vehicle_id IS NOT NULL
        AND o.status IN ('pending', 'accepted')
        AND o.enterprise_id != ?
      GROUP BY COALESCE(o.transport_batch_id, o.vehicle_id)
    `, [user.enterprise_id]);
    res.json(batches.map(b => ({
      batchId: b.batchId,
      operatorEnterpriseId: b.operatorEnterpriseId,
      operatorEnterpriseName: b.operatorEnterpriseName,
      vehicleId: b.vehicleId,
      vehiclePlate: b.vehiclePlate,
      vehicleCapacity: b.vehicleCapacity != null ? parseFloat(b.vehicleCapacity) : null,
      vehicleMaxVolume: b.vehicleMaxVolume != null ? parseFloat(b.vehicleMaxVolume) : null,
      totalWeight: parseFloat(b.totalWeight || 0),
      totalVolume: parseFloat(b.totalVolume || 0),
      destinations: b.destinations || '',
      orderCount: parseInt(b.orderCount || 0),
    })));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/:id', async (req, res) => {
  try {
    const o = await queryOne('SELECT * FROM orders WHERE id = ?', [req.params.id]);
    if (!o) return res.status(404).json({ error: 'Không tìm thấy đơn hàng' });
    res.json(mapOrder(o));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST — ENTERPRISE_OWNER or CREATE_ORDER
// Auto-split when from_warehouse and to_warehouse belong to different enterprises
router.post('/', async (req, res) => {
  try {
    const user = req.user;
    const hasRight = isAdmin(user) || isEnterpriseOwner(user) || user.enterprisePermissions?.includes('CREATE_ORDER');
    if (!hasRight) return res.status(403).json({ error: 'Cần quyền CREATE_ORDER' });

    const { fromWarehouseId, fromWarehouseName, toWarehouseId, toWarehouseName,
      cargoName, cargoWeight, cargoVolume, cargoUnit, cargoNotes, enterpriseId, requestedDate,
      handoverAddress, handoverDockId, handoverWarehouseId,
      handoverLat: handoverLatRaw, handoverLng: handoverLngRaw } = req.body;

    // Lookup warehouse enterprise ownership + coordinates
    const fromWh = await queryOne('SELECT enterprise_id, lat, lng FROM warehouses WHERE id = ?', [fromWarehouseId]);
    const toWh = await queryOne('SELECT enterprise_id, lat, lng FROM warehouses WHERE id = ?', [toWarehouseId]);
    const fromEntId = fromWh?.enterprise_id;
    const toEntId = toWh?.enterprise_id;

    // ── Ownership guard: at least one warehouse must belong to the user's enterprise ──
    // This prevents DN A from creating orders using only DN B's warehouses.
    if (!isAdmin(user) && user.enterprise_id) {
      const ownsFrom = !fromEntId || fromEntId === user.enterprise_id;
      const ownsTo = !toEntId || toEntId === user.enterprise_id;
      if (!ownsFrom && !ownsTo) {
        return res.status(403).json({
          error: 'Không thể tạo đơn: cả 2 kho đều không thuộc doanh nghiệp của bạn. Ít nhất 1 kho phải thuộc DN bạn.'
        });
      }
    }

    const isCrossDN = fromEntId && toEntId && fromEntId !== toEntId;

    if (isCrossDN) {
      // ═══ SPLIT: Create 2 orders ═══
      // Resolve handover point name + coordinates
      // Priority: dock → warehouse → direct lat/lng → address-only
      let handoverName = handoverAddress || 'Điểm trung chuyển';
      let handoverLat = handoverLatRaw != null ? parseFloat(handoverLatRaw) : null;
      let handoverLng = handoverLngRaw != null ? parseFloat(handoverLngRaw) : null;
      if (handoverDockId) {
        const dock = await queryOne('SELECT name, address, lat, lng FROM docks WHERE id = ?', [handoverDockId]);
        if (dock) {
          handoverName = dock.name + (dock.address ? ` — ${dock.address}` : '');
          handoverLat = dock.lat != null ? parseFloat(dock.lat) : null;
          handoverLng = dock.lng != null ? parseFloat(dock.lng) : null;
        }
      } else if (handoverWarehouseId) {
        const hwh = await queryOne('SELECT name, full_address, lat, lng FROM warehouses WHERE id = ?', [handoverWarehouseId]);
        if (hwh) {
          handoverName = hwh.name + (hwh.full_address ? ` — ${hwh.full_address}` : '');
          handoverLat = hwh.lat != null ? parseFloat(hwh.lat) : null;
          handoverLng = hwh.lng != null ? parseFloat(hwh.lng) : null;
        }
      }
      // If direct lat/lng was provided (map pick) but no name yet, keep address as name

      const ts = new Date().toISOString();
      const baseNote = `Đơn cross-DN: ${fromWarehouseName} → ${toWarehouseName}. Trung chuyển: ${handoverName}`;

      // Build MAP waypoints — only include if coords exist
      const fromLat = fromWh?.lat != null ? parseFloat(fromWh.lat) : null;
      const fromLng = fromWh?.lng != null ? parseFloat(fromWh.lng) : null;
      const toLat = toWh?.lat != null ? parseFloat(toWh.lat) : null;
      const toLng = toWh?.lng != null ? parseFloat(toWh.lng) : null;

      const waypointsA = [
        fromLat && fromLng ? { type: 'pickup', lat: fromLat, lng: fromLng, name: fromWarehouseName, note: 'Lấy hàng', timestamp: ts } : null,
        handoverLat && handoverLng ? { type: 'handover', lat: handoverLat, lng: handoverLng, name: handoverName, note: 'Điểm trung chuyển', timestamp: ts } : null,
      ].filter(Boolean);

      const waypointsB = [
        handoverLat && handoverLng ? { type: 'handover', lat: handoverLat, lng: handoverLng, name: handoverName, note: 'Điểm trung chuyển', timestamp: ts } : null,
        toLat && toLng ? { type: 'delivery', lat: toLat, lng: toLng, name: toWarehouseName, note: 'Giao hàng', timestamp: ts } : null,
      ].filter(Boolean);

      // Order A: fromWarehouse (DN A) → Handover
      const idA = uuidv4();
      const codeA = 'DH' + Date.now().toString().slice(-8);
      const tlA = JSON.stringify([
        { status: 'pending', timestamp: ts, note: `[Chặng 1] ${baseNote}`, by: user.display_name },
        ...waypointsA,
      ]);
      await query(
        `INSERT INTO orders (id,code,status,from_warehouse_id,from_warehouse_name,to_warehouse_id,to_warehouse_name,
          cargo_name,cargo_weight,cargo_volume,cargo_unit,cargo_notes,enterprise_id,requested_date,timeline,
          parent_order_id,order_type,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [idA, codeA, 'pending', fromWarehouseId, fromWarehouseName, null, handoverName,
          cargoName, cargoWeight || 0, cargoVolume || 0, cargoUnit || 'pallet', cargoNotes || '',
          fromEntId, requestedDate || null, tlA, null, 'normal', user.id]
      );

      // Order B: Handover → toWarehouse (DN B)
      const idB = uuidv4();
      const codeB = 'DH' + (Date.now() + 1).toString().slice(-8);
      const tlB = JSON.stringify([
        { status: 'pending', timestamp: ts, note: `[Chặng 2] ${baseNote}`, by: user.display_name },
        ...waypointsB,
      ]);
      await query(
        `INSERT INTO orders (id,code,status,from_warehouse_id,from_warehouse_name,to_warehouse_id,to_warehouse_name,
          cargo_name,cargo_weight,cargo_volume,cargo_unit,cargo_notes,enterprise_id,requested_date,timeline,
          parent_order_id,order_type,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [idB, codeB, 'pending', null, handoverName, toWarehouseId, toWarehouseName,
          cargoName, cargoWeight || 0, cargoVolume || 0, cargoUnit || 'pallet', cargoNotes || '',
          toEntId, requestedDate || null, tlB, idA, 'split_child', user.id]
      );

      const oA = await queryOne('SELECT * FROM orders WHERE id = ?', [idA]);
      const oB = await queryOne('SELECT * FROM orders WHERE id = ?', [idB]);
      req.io?.emit('order:created', mapOrder(oA));
      req.io?.emit('order:created', mapOrder(oB));
      return res.status(201).json({ split: true, orders: [mapOrder(oA), mapOrder(oB)] });
    }

    // ═══ NORMAL: Single order ═══
    const id = uuidv4();
    const code = 'DH' + Date.now().toString().slice(-8);
    const timeline = JSON.stringify([{ status: 'pending', timestamp: new Date().toISOString(), note: 'Đơn hàng được tạo', by: user.display_name }]);
    await query(
      `INSERT INTO orders (id,code,status,from_warehouse_id,from_warehouse_name,to_warehouse_id,to_warehouse_name,
        cargo_name,cargo_weight,cargo_volume,cargo_unit,cargo_notes,enterprise_id,requested_date,timeline,
        order_type,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [id, code, 'pending', fromWarehouseId, fromWarehouseName, toWarehouseId, toWarehouseName,
        cargoName, cargoWeight || 0, cargoVolume || 0, cargoUnit || 'pallet', cargoNotes || '',
        enterpriseId || user.enterprise_id, requestedDate || null, timeline, 'normal', user.id]
    );
    const o = await queryOne('SELECT * FROM orders WHERE id = ?', [id]);
    req.io?.emit('order:created', mapOrder(o));
    res.status(201).json(mapOrder(o));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PATCH /api/orders/:id/status — role-based status transitions
router.patch('/:id/status', async (req, res) => {
  try {
    const { status, note } = req.body;
    const user = req.user;
    const o = await queryOne('SELECT * FROM orders WHERE id = ?', [req.params.id]);
    if (!o) return res.status(404).json({ error: 'Không tìm thấy đơn hàng' });

    const isDriver = user.enterprisePermissions?.includes('DRIVER') && !isEnterpriseOwner(user);
    const isOwnOrder = o.driver_id === user.id;
    const hasApproveRight = isAdmin(user) || isEnterpriseOwner(user) ||
      user.enterprisePermissions?.includes('ASSIGN_DRIVER') ||
      user.enterprisePermissions?.includes('CREATE_ORDER');

    // Driver can only mark in_transit for own order, or request delivery
    if (isDriver) {
      if (!isOwnOrder) return res.status(403).json({ error: 'Tài xế chỉ có thể cập nhật đơn hàng được gán cho mình' });
      if (status === 'in_transit') {
        // Driver can self-approve pickup
      } else if (status === 'delivered') {
        // Driver requests delivery → needs approval
        await query('UPDATE orders SET driver_delivery_request=1, updated_at=NOW() WHERE id=?', [o.id]);
        // Add pending note to timeline
        const timeline = typeof o.timeline === 'string' ? JSON.parse(o.timeline) : (o.timeline || []);
        timeline.push({ status: 'delivery_requested', timestamp: new Date().toISOString(), note: `Tài xế ${user.display_name} xác nhận đã giao — chờ duyệt`, by: user.display_name });
        await query('UPDATE orders SET timeline=? WHERE id=?', [JSON.stringify(timeline), o.id]);
        req.io?.emit('order:delivery_request', { orderId: o.id, driverName: user.display_name });
        return res.json({ success: true, message: 'Đã gửi yêu cầu xác nhận giao hàng — chờ phê duyệt' });
      } else {
        return res.status(403).json({ error: 'Tài xế chỉ có thể đánh dấu đang vận chuyển hoặc yêu cầu xác nhận giao' });
      }
    } else if (!hasApproveRight) {
      return res.status(403).json({ error: 'Không có quyền cập nhật trạng thái đơn hàng' });
    }

    const timeline = typeof o.timeline === 'string' ? JSON.parse(o.timeline) : (o.timeline || []);
    timeline.push({ status, timestamp: new Date().toISOString(), note: note || '', by: user.display_name });

    // Clear delivery request flag if approving delivery
    await query('UPDATE orders SET status=?, timeline=?, driver_delivery_request=0, updated_at=NOW() WHERE id=?',
      [status, JSON.stringify(timeline), o.id]);

    // ─── Auto update warehouse capacity & vehicle ───────────────
    // Tính số pallet thay đổi dựa trên đơn vị hàng hóa:
    //  - Nếu unit = 'pallet' → dùng cargo_volume (số lượng pallet thực tế)
    //  - Nếu unit khác       → ước tính từ cargo_weight (1 tấn ≈ 1 pallet unit)
    const palletDelta = o.cargo_unit === 'pallet'
      ? Math.max(1, Math.round(parseFloat(o.cargo_volume) || 1))
      : Math.max(1, Math.round(parseFloat(o.cargo_weight) || 1));

    if (status === 'in_transit') {
      // Hàng rời kho lấy → giảm used_capacity của kho xuất
      if (o.from_warehouse_id) {
        await query(
          'UPDATE warehouses SET used_capacity = GREATEST(0, used_capacity - ?), updated_at=NOW() WHERE id=?',
          [palletDelta, o.from_warehouse_id]
        );
      }
    }

    if (status === 'delivered') {
      // Hàng đến kho nhận → tăng used_capacity của kho đích
      if (o.to_warehouse_id) {
        await query(
          'UPDATE warehouses SET used_capacity = LEAST(total_capacity, used_capacity + ?), updated_at=NOW() WHERE id=?',
          [palletDelta, o.to_warehouse_id]
        );
      }
      // Clear batch_id from this order
      await query('UPDATE orders SET transport_batch_id = NULL WHERE id = ?', [o.id]);
      // Release vehicle atomically — only if no other active orders remain (prevents race condition)
      if (o.vehicle_id) {
        await query(
          `UPDATE vehicles SET status='available', driver_id=NULL, driver_name=NULL, updated_at=NOW()
           WHERE id = ?
           AND NOT EXISTS (
             SELECT 1 FROM orders WHERE vehicle_id = ? AND id != ?
             AND status NOT IN ('delivered','cancelled')
           )`,
          [o.vehicle_id, o.vehicle_id, o.id]
        );
      }
    }

    if (status === 'cancelled') {
      // Clear batch_id from cancelled order
      await query('UPDATE orders SET transport_batch_id = NULL WHERE id = ?', [o.id]);

      if (o.status === 'in_transit') {
        // Hủy khi đang vận chuyển → trả lại kho xuất
        if (o.from_warehouse_id) {
          await query(
            'UPDATE warehouses SET used_capacity = LEAST(total_capacity, used_capacity + ?), updated_at=NOW() WHERE id=?',
            [palletDelta, o.from_warehouse_id]
          );
        }
      }
      // Release vehicle atomically — only if no other active orders remain (prevents race condition)
      if (o.vehicle_id) {
        await query(
          `UPDATE vehicles SET status='available', driver_id=NULL, driver_name=NULL, updated_at=NOW()
           WHERE id = ?
           AND NOT EXISTS (
             SELECT 1 FROM orders WHERE vehicle_id = ? AND id != ?
             AND status NOT IN ('delivered','cancelled')
           )`,
          [o.vehicle_id, o.vehicle_id, o.id]
        );
      }
    }
    // ────────────────────────────────────────────────────────────

    const updated = await queryOne('SELECT * FROM orders WHERE id = ?', [req.params.id]);
    // Broadcast kho + xe đã thay đổi cho realtime update
    req.io?.emit('order:updated', mapOrder(updated));
    if (status === 'in_transit' || status === 'delivered' || status === 'cancelled') {
      const updatedWarehouses = await query('SELECT * FROM warehouses ORDER BY name');
      req.io?.emit('warehouses:updated', updatedWarehouses);
      const updatedVehicles = await query('SELECT * FROM vehicles ORDER BY plate_number');
      req.io?.emit('vehicles:updated', updatedVehicles);
    }
    res.json(mapOrder(updated));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PATCH /api/orders/:id/assign — ENTERPRISE_OWNER or ASSIGN_DRIVER
router.patch('/:id/assign', async (req, res) => {
  try {
    const user = req.user;
    const hasRight = isAdmin(user) || isEnterpriseOwner(user) || user.enterprisePermissions?.includes('ASSIGN_DRIVER');
    if (!hasRight) return res.status(403).json({ error: 'Cần quyền ASSIGN_DRIVER hoặc ENTERPRISE_OWNER' });

    const { vehicleId, vehiclePlate, driverId, driverName } = req.body;

    // Enterprise cross-check: vehicle and driver must be same enterprise
    const vehicle = await queryOne('SELECT * FROM vehicles WHERE id = ?', [vehicleId]);
    if (!vehicle) return res.status(404).json({ error: 'Không tìm thấy xe' });
    const driver = await queryOne('SELECT * FROM users WHERE id = ?', [driverId]);
    if (!driver) return res.status(404).json({ error: 'Không tìm thấy tài xế' });

    // Shared vehicle check
    const vehEntId = vehicle.enterprise_id;
    const userEntId = user.enterprise_id;
    const isOwnVehicle = vehEntId === userEntId;
    const allowedEnts = typeof vehicle.allowed_enterprises === 'string'
      ? JSON.parse(vehicle.allowed_enterprises) : (vehicle.allowed_enterprises || []);
    const isSharedToUser = vehicle.shared && allowedEnts.includes(userEntId);

    if (!isAdmin(user) && !isOwnVehicle && !isSharedToUser)
      return res.status(403).json({ error: 'Xe không thuộc DN bạn và chưa được chia sẻ' });

    // If vehicle_with_driver mode: driver comes with vehicle (skip enterprise check)
    // If vehicle_only mode: driver must be from user's enterprise
    if (vehicle.share_mode !== 'vehicle_with_driver' || isOwnVehicle) {
      if (vehicle.enterprise_id && driver.enterprise_id && vehicle.enterprise_id !== driver.enterprise_id
        && isOwnVehicle) {
        // Own vehicle but cross-DN driver → block
        return res.status(400).json({ error: 'Tài xế và xe phải thuộc cùng doanh nghiệp' });
      }
      if (!isAdmin(user) && driver.enterprise_id !== userEntId) {
        return res.status(400).json({ error: 'Tài xế phải thuộc doanh nghiệp của bạn' });
      }
    }

    // ─── Capacity validation: check existing load on vehicle ───
    const o = await queryOne('SELECT * FROM orders WHERE id = ?', [req.params.id]);
    const existingLoad = await query(
      `SELECT COALESCE(SUM(cargo_weight),0) AS totalWeight, COALESCE(SUM(cargo_volume),0) AS totalVolume
       FROM orders WHERE vehicle_id = ? AND status IN ('accepted','in_transit')`, [vehicleId]
    );
    const usedWeight = parseFloat(existingLoad[0]?.totalWeight || 0);
    const usedVolume = parseFloat(existingLoad[0]?.totalVolume || 0);
    const newWeight = parseFloat(o.cargo_weight || 0);
    const newVolume = parseFloat(o.cargo_volume || 0);
    if (usedWeight + newWeight > parseFloat(vehicle.capacity))
      return res.status(400).json({ error: `Quá tải: xe chịu ${vehicle.capacity}T, đã chở ${usedWeight}T, đơn này ${newWeight}T` });
    if (usedVolume + newVolume > parseFloat(vehicle.max_volume))
      return res.status(400).json({ error: `Quá thể tích: xe chứa ${vehicle.max_volume}m³, đã dùng ${usedVolume}m³, đơn này ${newVolume}m³` });

    // ─── Assign + auto batch ───
    // If vehicle already has active orders → group into same batch
    let batchId = o.transport_batch_id;
    const existingBatchOrder = await queryOne(
      `SELECT transport_batch_id FROM orders WHERE vehicle_id = ? AND status IN ('accepted','in_transit') AND transport_batch_id IS NOT NULL LIMIT 1`,
      [vehicleId]
    );
    if (existingBatchOrder?.transport_batch_id) {
      batchId = existingBatchOrder.transport_batch_id;
    } else {
      // Always create a batch — enables join requests from other enterprises
      batchId = uuidv4();
      if (usedWeight > 0) {
        // Group existing orders on this vehicle into the new batch
        await query('UPDATE orders SET transport_batch_id = ? WHERE vehicle_id = ? AND status IN (\'accepted\',\'in_transit\')', [batchId, vehicleId]);
      }
    }

    const timeline = typeof o.timeline === 'string' ? JSON.parse(o.timeline) : (o.timeline || []);
    // Cross-enterprise audit: record owner vs operator when using a shared vehicle
    const isCrossEntVehicle = isSharedToUser && vehEntId !== userEntId;
    const timelineEntry = {
      status: 'accepted',
      timestamp: new Date().toISOString(),
      note: `Ghép xe ${vehiclePlate} — Tài xế: ${driverName}`,
      by: user.display_name,
    };
    if (isCrossEntVehicle) {
      timelineEntry.vehicleOwnerEnterpriseId = vehEntId;
      timelineEntry.operatingEnterpriseId = userEntId;
      timelineEntry.note += ` [Cross-DN: xe của DN ${vehEntId}]`;
    }
    timeline.push(timelineEntry);
    await query(
      'UPDATE orders SET vehicle_id=?, vehicle_plate=?, driver_id=?, driver_name=?, status=?, timeline=?, transport_batch_id=?, updated_at=NOW() WHERE id=?',
      [vehicleId, vehiclePlate, driverId, driverName, 'accepted', JSON.stringify(timeline), batchId, req.params.id]
    );
    await query('UPDATE vehicles SET status=?, driver_id=?, driver_name=? WHERE id=?', ['busy', driverId, driverName, vehicleId]);
    const updated = await queryOne('SELECT * FROM orders WHERE id = ?', [req.params.id]);
    req.io?.emit('order:updated', mapOrder(updated));
    res.json(mapOrder(updated));
  } catch (err) { res.status(500).json({ error: err.message }); }
});


// ═══ POST /api/orders/batch — Create batch from multiple orders ═══
router.post('/batch', async (req, res) => {
  try {
    const user = req.user;
    const hasRight = isAdmin(user) || isEnterpriseOwner(user) || user.enterprisePermissions?.includes('ASSIGN_DRIVER');
    if (!hasRight) return res.status(403).json({ error: 'Cần quyền ASSIGN_DRIVER' });

    const { orderIds, vehicleId } = req.body;
    if (!Array.isArray(orderIds) || orderIds.length < 2)
      return res.status(400).json({ error: 'Cần ít nhất 2 đơn hàng để gộp' });

    // Get vehicle
    const vehicle = await queryOne('SELECT * FROM vehicles WHERE id = ?', [vehicleId]);
    if (!vehicle) return res.status(404).json({ error: 'Không tìm thấy xe' });

    // Get all orders
    const placeholders = orderIds.map(() => '?').join(',');
    const orders = await query(`SELECT * FROM orders WHERE id IN (${placeholders})`, orderIds);
    if (orders.length !== orderIds.length)
      return res.status(400).json({ error: 'Một số đơn hàng không tồn tại' });

    // Batch state lock: only allow pending orders without an active batch
    const lockedOrders = orders.filter(o => o.status !== 'pending' || o.transport_batch_id);
    if (lockedOrders.length > 0)
      return res.status(400).json({
        error: 'Một số đơn không thể gộp: chỉ gộp đơn ở trạng thái pending và chưa có batch',
        locked: lockedOrders.map(o => o.code),
      });

    // Capacity validation
    const totalWeight = orders.reduce((s, o) => s + parseFloat(o.cargo_weight || 0), 0);
    const totalVolume = orders.reduce((s, o) => s + parseFloat(o.cargo_volume || 0), 0);
    if (totalWeight > parseFloat(vehicle.capacity))
      return res.status(400).json({
        error: `Quá tải: tổng ${totalWeight}T > xe ${vehicle.capacity}T`,
        totalWeight, totalVolume, vehicleCapacity: parseFloat(vehicle.capacity), vehicleVolume: parseFloat(vehicle.max_volume)
      });
    if (totalVolume > parseFloat(vehicle.max_volume))
      return res.status(400).json({
        error: `Quá thể tích: tổng ${totalVolume}m³ > xe ${vehicle.max_volume}m³`,
        totalWeight, totalVolume, vehicleCapacity: parseFloat(vehicle.capacity), vehicleVolume: parseFloat(vehicle.max_volume)
      });

    // Create batch
    const batchId = uuidv4();
    await query(`UPDATE orders SET transport_batch_id = ?, updated_at = NOW() WHERE id IN (${placeholders})`,
      [batchId, ...orderIds]);

    const updated = await query(`SELECT * FROM orders WHERE transport_batch_id = ?`, [batchId]);
    res.json({ batchId, orders: updated.map(mapOrder), totalWeight, totalVolume });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/orders/:id/join-request — enterprise requests to join an existing batch
router.post('/:id/join-request', async (req, res) => {
  try {
    const user = req.user;
    const { batchId } = req.body;
    if (!batchId) return res.status(400).json({ error: 'Thiếu batchId' });
    const o = await queryOne('SELECT * FROM orders WHERE id = ?', [req.params.id]);
    if (!o) return res.status(404).json({ error: 'Không tìm thấy đơn hàng' });
    if (!isAdmin(user) && o.enterprise_id !== user.enterprise_id)
      return res.status(403).json({ error: 'Không có quyền cập nhật đơn này' });
    if (o.status !== 'pending')
      return res.status(400).json({ error: 'Chỉ có thể yêu cầu ghép khi đơn đang Chờ xác nhận' });
    if (o.transport_batch_id)
      return res.status(400).json({ error: 'Đơn đã trong batch rồi' });
    if (o.join_status === 'pending')
      return res.status(400).json({ error: 'Đơn đã gửi yêu cầu ghép, đang chờ duyệt' });
    // batchId can be a real transport_batch_id OR a vehicle_id (for single-vehicle trips)
    const batchCheck = await queryOne(
      'SELECT enterprise_id FROM orders WHERE transport_batch_id = ? OR vehicle_id = ? LIMIT 1',
      [batchId, batchId]);
    if (!batchCheck) return res.status(404).json({ error: 'Chuyến xe không tồn tại' });
    await query(
      'UPDATE orders SET requested_batch_id = ?, join_status = ?, updated_at = NOW() WHERE id = ?',
      [batchId, 'pending', req.params.id]);
    const updated = await queryOne('SELECT * FROM orders WHERE id = ?', [req.params.id]);
    req.io?.emit('order:updated', mapOrder(updated));
    res.json(mapOrder(updated));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/orders/:id/join-decision — batch operator accepts or rejects a join request
router.post('/:id/join-decision', async (req, res) => {
  try {
    const user = req.user;
    const { decision } = req.body;
    if (!['accepted', 'rejected'].includes(decision))
      return res.status(400).json({ error: "decision phải là 'accepted' hoặc 'rejected'" });
    const hasRight = isAdmin(user) || isEnterpriseOwner(user) ||
      user.enterprisePermissions?.includes('ASSIGN_DRIVER');
    if (!hasRight) return res.status(403).json({ error: 'Cần quyền ASSIGN_DRIVER' });
    const o = await queryOne('SELECT * FROM orders WHERE id = ?', [req.params.id]);
    if (!o) return res.status(404).json({ error: 'Không tìm thấy đơn hàng' });
    if (o.join_status !== 'pending' || !o.requested_batch_id)
      return res.status(400).json({ error: 'Đơn không có yêu cầu ghép đang chờ' });
    // requested_batch_id can be a real batch_id or a vehicle_id (for single-vehicle trips)
    let batchOrders = await query(
      'SELECT * FROM orders WHERE transport_batch_id = ?', [o.requested_batch_id]);
    let realBatchId = o.requested_batch_id;

    if (batchOrders.length === 0) {
      // Treat requested_batch_id as vehicle_id — promote to a real batch
      batchOrders = await query(
        `SELECT * FROM orders WHERE vehicle_id = ? AND status IN ('accepted','in_transit')`,
        [o.requested_batch_id]);
      if (batchOrders.length === 0)
        return res.status(404).json({ error: 'Chuyến xe không còn tồn tại' });
      realBatchId = uuidv4();
      await query(
        `UPDATE orders SET transport_batch_id = ? WHERE vehicle_id = ? AND status IN ('accepted','in_transit')`,
        [realBatchId, o.requested_batch_id]);
      // Update the join request to point to the real batch
      await query('UPDATE orders SET requested_batch_id = ? WHERE id = ?', [realBatchId, o.id]);
    }

    const operatorEnterpriseId = batchOrders[0].enterprise_id;
    if (!isAdmin(user) && user.enterprise_id !== operatorEnterpriseId)
      return res.status(403).json({ error: 'Chỉ chủ xe (operator) mới được duyệt yêu cầu ghép' });
    const timeline = typeof o.timeline === 'string' ? JSON.parse(o.timeline) : (o.timeline || []);
    if (decision === 'accepted') {
      const vehicleId = batchOrders[0].vehicle_id;
      const vehicle = vehicleId
        ? await queryOne('SELECT * FROM vehicles WHERE id = ?', [vehicleId])
        : null;
      if (vehicle) {
        const usedWeight = batchOrders.reduce((s, bo) => s + parseFloat(bo.cargo_weight || 0), 0);
        const usedVolume = batchOrders.reduce((s, bo) => s + parseFloat(bo.cargo_volume || 0), 0);
        if (usedWeight + parseFloat(o.cargo_weight || 0) > parseFloat(vehicle.capacity))
          return res.status(400).json({ error: `Quá tải: xe ${vehicle.capacity}T, đã dùng ${usedWeight}T, đơn này ${o.cargo_weight}T` });
        if (usedVolume + parseFloat(o.cargo_volume || 0) > parseFloat(vehicle.max_volume))
          return res.status(400).json({ error: `Quá thể tích: xe ${vehicle.max_volume}m³, đã dùng ${usedVolume}m³, đơn này ${o.cargo_volume}m³` });
      }
      timeline.push({
        status: 'join_accepted', timestamp: new Date().toISOString(),
        note: `Yêu cầu ghép tải được chấp nhận bởi ${user.display_name}`, by: user.display_name
      });
      // Assign the batch's vehicle+driver to the joined order and set accepted
      const driverNote = vehicle ? ` — Xe: ${batchOrders[0].vehicle_plate}, Tài xế: ${batchOrders[0].driver_name}` : '';
      timeline.push({
        status: 'accepted', timestamp: new Date().toISOString(),
        note: `Tự động ghép xe theo chuyến${driverNote}`, by: 'system'
      });
      await query(
        `UPDATE orders SET
          transport_batch_id = ?, join_status = ?, timeline = ?,
          vehicle_id = ?, vehicle_plate = ?, driver_id = ?, driver_name = ?,
          status = 'accepted', updated_at = NOW()
         WHERE id = ?`,
        [realBatchId, 'accepted', JSON.stringify(timeline),
          batchOrders[0].vehicle_id, batchOrders[0].vehicle_plate,
          batchOrders[0].driver_id, batchOrders[0].driver_name,
          req.params.id]);
    } else {
      timeline.push({
        status: 'join_rejected', timestamp: new Date().toISOString(),
        note: `Yêu cầu ghép tải bị từ chối bởi ${user.display_name}`, by: user.display_name
      });
      await query(
        'UPDATE orders SET join_status = ?, timeline = ?, updated_at = NOW() WHERE id = ?',
        ['rejected', JSON.stringify(timeline), req.params.id]);
    }
    const updated = await queryOne('SELECT * FROM orders WHERE id = ?', [req.params.id]);
    req.io?.emit('order:updated', mapOrder(updated));
    res.json(mapOrder(updated));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// DELETE /api/orders/:id — ENTERPRISE_OWNER or CREATE_ORDER
router.delete('/:id', async (req, res) => {
  try {
    const user = req.user;
    const hasRight = isAdmin(user) || isEnterpriseOwner(user) || user.enterprisePermissions?.includes('CREATE_ORDER');
    if (!hasRight) return res.status(403).json({ error: 'Không có quyền xóa đơn hàng' });
    await query('DELETE FROM orders WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

export default router;
