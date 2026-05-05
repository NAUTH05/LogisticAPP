// src/routes/vehicles.js
import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { query, queryOne } from '../database/db.js';
import { authenticate, isAdmin, isEnterpriseOwner } from '../middleware/authMiddleware.js';

const router = Router();
router.use(authenticate);

const mapVeh = (v) => ({
  id: v.id, plateNumber: v.plate_number, type: v.type, typeLabel: v.type_label,
  vehicleClass: v.vehicle_class || 'truck_medium',
  bodyType: v.body_type || null,
  isReefer: !!v.is_reefer,
  capacity: parseFloat(v.capacity), maxVolume: parseFloat(v.max_volume),
  manufactureYear: v.manufacture_year || null,
  fuelConsumption: v.fuel_consumption ? parseFloat(v.fuel_consumption) : null,
  operatingCost: v.operating_cost ? parseFloat(v.operating_cost) : null,
  enterpriseId: v.enterprise_id, enterpriseName: v.enterprise_name || null,
  status: v.status,
  routes: typeof v.routes === 'string' ? JSON.parse(v.routes) : (v.routes || []),
  currentLat: v.current_lat ? parseFloat(v.current_lat) : null,
  currentLng: v.current_lng ? parseFloat(v.current_lng) : null,
  driverId: v.driver_id, driverName: v.driver_name,
  shared: !!v.shared,
  allowedEnterprises: typeof v.allowed_enterprises === 'string' ? JSON.parse(v.allowed_enterprises) : (v.allowed_enterprises || []),
  shareMode: v.share_mode || 'vehicle_only',
});

// GET /api/vehicles
// ADMIN: sees all. Others: own enterprise + shared vehicles allowed for them.
router.get('/', async (req, res) => {
  try {
    let rows;
    if (isAdmin(req.user)) {
      rows = await query(`SELECT v.*, e.name AS enterprise_name FROM vehicles v
        LEFT JOIN enterprises e ON v.enterprise_id = e.id ORDER BY v.plate_number`);
    } else if (req.user.enterprise_id) {
      // Own vehicles + shared vehicles that include this enterprise
      rows = await query(`SELECT v.*, e.name AS enterprise_name FROM vehicles v
        LEFT JOIN enterprises e ON v.enterprise_id = e.id
        WHERE v.enterprise_id = ?
           OR (v.shared = 1 AND JSON_CONTAINS(v.allowed_enterprises, JSON_QUOTE(?)))
        ORDER BY v.plate_number`, [req.user.enterprise_id, req.user.enterprise_id]);
    } else {
      rows = [];
    }
    res.json(rows.map(mapVeh));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/vehicles — ENTERPRISE_OWNER of same enterprise, or ADMIN
router.post('/', async (req, res) => {
  try {
    if (!isEnterpriseOwner(req.user)) return res.status(403).json({ error: 'Cần quyền ENTERPRISE_OWNER để thêm xe' });
    const { plateNumber, type, typeLabel, vehicleClass, bodyType, isReefer, capacity, maxVolume,
            manufactureYear, fuelConsumption, operatingCost, enterpriseId } = req.body;
    const entId = isAdmin(req.user) ? (enterpriseId || null) : req.user.enterprise_id;
    const id = uuidv4();
    await query(
      `INSERT INTO vehicles (id,plate_number,type,type_label,vehicle_class,body_type,is_reefer,
        capacity,max_volume,manufacture_year,fuel_consumption,operating_cost,enterprise_id,routes)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [id, plateNumber, type, typeLabel, vehicleClass || 'truck_medium',
       bodyType || null, isReefer ? 1 : 0,
       capacity || 0, maxVolume || 0, manufactureYear || null,
       fuelConsumption || null, operatingCost || null, entId, '[]']
    );
    res.status(201).json(mapVeh(await queryOne('SELECT * FROM vehicles WHERE id = ?', [id])));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PUT /api/vehicles/:id — Update full vehicle info + sharing config
// ADMIN: any vehicle. ENTERPRISE_OWNER: own enterprise vehicles only.
router.put('/:id', async (req, res) => {
  try {
    const vehicle = await queryOne('SELECT * FROM vehicles WHERE id = ?', [req.params.id]);
    if (!vehicle) return res.status(404).json({ error: 'Không tìm thấy xe' });
    if (!isAdmin(req.user) && !(isEnterpriseOwner(req.user) && req.user.enterprise_id === vehicle.enterprise_id))
      return res.status(403).json({ error: 'Không có quyền chỉnh sửa xe này' });

    const { plateNumber, type, typeLabel, vehicleClass, bodyType, isReefer, capacity, maxVolume,
            manufactureYear, fuelConsumption, operatingCost, shared, allowedEnterprises, shareMode } = req.body;

    await query(
      `UPDATE vehicles SET plate_number=?, type=?, type_label=?, vehicle_class=?,
        body_type=?, is_reefer=?, capacity=?, max_volume=?, manufacture_year=?,
        fuel_consumption=?, operating_cost=?, shared=?, allowed_enterprises=?,
        share_mode=?, updated_at=NOW() WHERE id=?`,
      [plateNumber ?? vehicle.plate_number, type ?? vehicle.type, typeLabel ?? vehicle.type_label,
       vehicleClass ?? vehicle.vehicle_class, bodyType ?? vehicle.body_type,
       isReefer !== undefined ? (isReefer ? 1 : 0) : vehicle.is_reefer,
       capacity ?? vehicle.capacity, maxVolume ?? vehicle.max_volume,
       manufactureYear ?? vehicle.manufacture_year,
       fuelConsumption ?? vehicle.fuel_consumption, operatingCost ?? vehicle.operating_cost,
       shared !== undefined ? (shared ? 1 : 0) : vehicle.shared,
       allowedEnterprises ? JSON.stringify(allowedEnterprises) : (vehicle.allowed_enterprises || '[]'),
       shareMode ?? vehicle.share_mode ?? 'vehicle_only',
       req.params.id]
    );

    const updated = mapVeh(await queryOne(`SELECT v.*, e.name AS enterprise_name FROM vehicles v
      LEFT JOIN enterprises e ON v.enterprise_id = e.id WHERE v.id = ?`, [req.params.id]));
    req.io?.emit('vehicle:updated', updated);
    res.json(updated);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PATCH /api/vehicles/:id/status
// - ADMIN: bất kỳ xe nào
// - ENTERPRISE_OWNER: xe của enterprise mình
// - MANAGE_VEHICLE: xe của enterprise mình
// - DRIVER: chỉ được đổi thành 'maintenance_request' cho xe ĐƯỢC GÁN cho họ
router.patch('/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    const vehicle = await queryOne('SELECT * FROM vehicles WHERE id = ?', [req.params.id]);
    if (!vehicle) return res.status(404).json({ error: 'Không tìm thấy xe' });

    const user = req.user;
    const sameEnt = user.enterprise_id === vehicle.enterprise_id;
    const isDriver = user.enterprisePermissions?.includes('DRIVER') && !isEnterpriseOwner(user);
    const isOwnVehicle = vehicle.driver_id === user.id;

    if (isAdmin(user)) {
      // Admin: full control
    } else if (isEnterpriseOwner(user) && sameEnt) {
      // Owner: full control of own enterprise vehicles
    } else if (user.enterprisePermissions?.includes('MANAGE_VEHICLE') && sameEnt) {
      // Manager: can change status of enterprise vehicles
    } else if (isDriver && isOwnVehicle && status === 'maintenance') {
      // Driver: can only request maintenance for their own vehicle
    } else {
      return res.status(403).json({ error: isDriver && !isOwnVehicle
        ? 'Tài xế chỉ có thể báo cáo bảo dưỡng cho xe được gán của mình'
        : 'Không có quyền thay đổi trạng thái xe này' });
    }

    await query('UPDATE vehicles SET status=?, updated_at=NOW() WHERE id=?', [status, req.params.id]);
    const updated = mapVeh(await queryOne('SELECT * FROM vehicles WHERE id = ?', [req.params.id]));
    req.io?.emit('vehicle:updated', updated);
    res.json(updated);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// DELETE /api/vehicles/:id — ENTERPRISE_OWNER or ADMIN
router.delete('/:id', async (req, res) => {
  try {
    const vehicle = await queryOne('SELECT * FROM vehicles WHERE id = ?', [req.params.id]);
    if (!vehicle) return res.status(404).json({ error: 'Không tìm thấy xe' });
    if (!isAdmin(req.user) && !(isEnterpriseOwner(req.user) && req.user.enterprise_id === vehicle.enterprise_id))
      return res.status(403).json({ error: 'Không có quyền xóa xe này' });
    await query('DELETE FROM vehicles WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

export default router;
