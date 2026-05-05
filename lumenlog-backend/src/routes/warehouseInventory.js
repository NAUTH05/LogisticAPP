// src/routes/warehouseInventory.js
import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { query, queryOne } from '../database/db.js';
import { authenticate, isAdmin, isEnterpriseOwner } from '../middleware/authMiddleware.js';

const router = Router();
router.use(authenticate);

const mapItem = (r) => ({
  id: r.id,
  warehouseId: r.warehouse_id,
  cargoName: r.cargo_name,
  companyName: r.company_name,
  quantity: r.quantity,
  unit: r.unit,
  storedDate: r.stored_date,
  expectedOutDate: r.expected_out_date,
  notes: r.notes,
  sourceOrderId: r.source_order_id,
  enterpriseId: r.enterprise_id,
  createdAt: r.created_at,
});

// GET /api/warehouses/:whId/inventory
router.get('/:whId/inventory', async (req, res) => {
  try {
    const rows = await query(
      'SELECT * FROM warehouse_inventory WHERE warehouse_id = ? ORDER BY stored_date DESC',
      [req.params.whId]
    );
    res.json(rows.map(mapItem));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/warehouses/:whId/inventory — manual add (ADMIN or warehouse OWNER)
router.post('/:whId/inventory', async (req, res) => {
  try {
    const wh = await queryOne('SELECT * FROM warehouses WHERE id = ?', [req.params.whId]);
    if (!wh) return res.status(404).json({ error: 'Kho không tồn tại' });

    // Permission: admin or owner of this warehouse's enterprise
    if (!isAdmin(req.user) && !(isEnterpriseOwner(req.user) && req.user.enterprise_id === wh.enterprise_id))
      return res.status(403).json({ error: 'Không có quyền thêm hàng vào kho này' });

    const { cargoName, companyName, quantity, unit, storedDate, expectedOutDate, notes } = req.body;
    if (!cargoName || !quantity) return res.status(400).json({ error: 'Thiếu tên hàng hoặc số lượng' });

    const id = uuidv4();
    await query(
      `INSERT INTO warehouse_inventory (id, warehouse_id, cargo_name, company_name, quantity, unit,
        stored_date, expected_out_date, notes, enterprise_id)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [id, req.params.whId, cargoName, companyName || null, quantity,
       unit || 'pallet', storedDate || null, expectedOutDate || null,
       notes || null, req.user.enterprise_id || null]
    );
    res.status(201).json(mapItem(await queryOne('SELECT * FROM warehouse_inventory WHERE id = ?', [id])));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// DELETE /api/warehouses/:whId/inventory/:itemId
router.delete('/:whId/inventory/:itemId', async (req, res) => {
  try {
    const item = await queryOne('SELECT * FROM warehouse_inventory WHERE id = ? AND warehouse_id = ?',
      [req.params.itemId, req.params.whId]);
    if (!item) return res.status(404).json({ error: 'Không tìm thấy' });

    const wh = await queryOne('SELECT * FROM warehouses WHERE id = ?', [req.params.whId]);
    if (!isAdmin(req.user) && !(isEnterpriseOwner(req.user) && req.user.enterprise_id === wh?.enterprise_id))
      return res.status(403).json({ error: 'Không có quyền xóa' });

    await query('DELETE FROM warehouse_inventory WHERE id = ?', [req.params.itemId]);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

export default router;
