// src/routes/warehouseReservations.js
import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { query, queryOne } from '../database/db.js';
import { authenticate, isAdmin, isEnterpriseOwner } from '../middleware/authMiddleware.js';

const router = Router();
router.use(authenticate);

const mapRes = (r) => ({
  id: r.id,
  warehouseId: r.warehouse_id,
  quantity: r.quantity,
  unit: r.unit,
  entryDate: r.entry_date,
  notes: r.notes,
  status: r.status,
  enterpriseId: r.enterprise_id,
  createdBy: r.created_by,
  createdByName: r.created_by_name || null,
  enterpriseName: r.enterprise_name || null,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

// GET /api/warehouses/:whId/reservations
router.get('/:whId/reservations', async (req, res) => {
  try {
    const rows = await query(`
      SELECT r.*, u.display_name AS created_by_name, e.name AS enterprise_name
      FROM warehouse_reservations r
      LEFT JOIN users u ON r.created_by = u.id
      LEFT JOIN enterprises e ON r.enterprise_id = e.id
      WHERE r.warehouse_id = ?
      ORDER BY r.created_at DESC
    `, [req.params.whId]);
    res.json(rows.map(mapRes));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/warehouses/:whId/reservations
// Drivers cannot reserve. Only ADMIN, ENTERPRISE_OWNER, or MANAGE_WAREHOUSE.
router.post('/:whId/reservations', async (req, res) => {
  try {
    // Block drivers from reserving
    const perms = req.user.enterprisePermissions || [];
    const isDriverOnly = perms.includes('DRIVER') && !perms.includes('ENTERPRISE_OWNER') && !perms.includes('MANAGE_WAREHOUSE');
    if (!isAdmin(req.user) && isDriverOnly)
      return res.status(403).json({ error: 'Tài xế không có quyền đặt chỗ lưu kho' });

    const wh = await queryOne('SELECT * FROM warehouses WHERE id = ?', [req.params.whId]);
    if (!wh) return res.status(404).json({ error: 'Kho không tồn tại' });

    const { quantity, unit, entryDate, notes } = req.body;
    if (!quantity || quantity <= 0) return res.status(400).json({ error: 'Số lượng không hợp lệ' });

    const available = wh.total_capacity - wh.used_capacity;
    if (quantity > available)
      return res.status(400).json({ error: `Kho chỉ còn ${available} ${wh.capacity_unit} trống` });

    const id = uuidv4();
    await query(
      `INSERT INTO warehouse_reservations (id, warehouse_id, quantity, unit, entry_date, notes,
        status, enterprise_id, created_by)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      [id, req.params.whId, quantity, unit || wh.capacity_unit,
       entryDate || null, notes || null, 'pending',
       req.user.enterprise_id || null, req.user.id]
    );

    const created = await queryOne(`
      SELECT r.*, u.display_name AS created_by_name, e.name AS enterprise_name
      FROM warehouse_reservations r
      LEFT JOIN users u ON r.created_by = u.id
      LEFT JOIN enterprises e ON r.enterprise_id = e.id
      WHERE r.id = ?
    `, [id]);
    res.status(201).json(mapRes(created));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PATCH /api/warehouses/:whId/reservations/:resId — confirm or cancel
// Only ADMIN or warehouse OWNER can approve
router.patch('/:whId/reservations/:resId', async (req, res) => {
  try {
    const { status } = req.body;
    if (!['confirmed', 'cancelled'].includes(status))
      return res.status(400).json({ error: 'Status phải là confirmed hoặc cancelled' });

    const reservation = await queryOne(
      'SELECT * FROM warehouse_reservations WHERE id = ? AND warehouse_id = ?',
      [req.params.resId, req.params.whId]
    );
    if (!reservation) return res.status(404).json({ error: 'Không tìm thấy đặt chỗ' });
    if (reservation.status !== 'pending')
      return res.status(400).json({ error: 'Chỉ có thể duyệt/hủy đặt chỗ đang chờ' });

    const wh = await queryOne('SELECT * FROM warehouses WHERE id = ?', [req.params.whId]);
    if (!isAdmin(req.user) && !(isEnterpriseOwner(req.user) && req.user.enterprise_id === wh?.enterprise_id))
      return res.status(403).json({ error: 'Không có quyền duyệt đặt chỗ' });

    // If confirming, update warehouse used_capacity
    if (status === 'confirmed') {
      const available = wh.total_capacity - wh.used_capacity;
      if (reservation.quantity > available)
        return res.status(400).json({ error: `Kho chỉ còn ${available} ${wh.capacity_unit} trống` });

      await query('UPDATE warehouses SET used_capacity = used_capacity + ? WHERE id = ?',
        [reservation.quantity, req.params.whId]);
    }

    await query('UPDATE warehouse_reservations SET status = ?, updated_at = NOW() WHERE id = ?',
      [status, req.params.resId]);

    const updated = await queryOne(`
      SELECT r.*, u.display_name AS created_by_name, e.name AS enterprise_name
      FROM warehouse_reservations r
      LEFT JOIN users u ON r.created_by = u.id
      LEFT JOIN enterprises e ON r.enterprise_id = e.id
      WHERE r.id = ?
    `, [req.params.resId]);
    res.json(mapRes(updated));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

export default router;
