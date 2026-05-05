// src/routes/warehouses.js
import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { query, queryOne } from '../database/db.js';
import { authenticate, isAdmin, isEnterpriseOwner } from '../middleware/authMiddleware.js';

const router = Router();
router.use(authenticate);

const mapWh = (w) => ({
  id: w.id, name: w.name, type: w.type, typeLabel: w.type_label,
  address: w.district, district: w.district, province: w.province,
  fullAddress: w.full_address, lat: parseFloat(w.lat), lng: parseFloat(w.lng),
  capacityUnit: w.capacity_unit, totalCapacity: w.total_capacity, usedCapacity: w.used_capacity,
  floors: w.floors, area: parseFloat(w.area), manager: w.manager, hotline: w.hotline,
  enterpriseId: w.enterprise_id, enterpriseName: w.enterprise_name || null, createdAt: w.created_at,
});

// Kiểm tra quyền chỉnh sửa kho
const canEditWarehouse = (user, warehouse) => {
  if (isAdmin(user)) return true;
  if (!warehouse.enterprise_id) return isAdmin(user); // kho không thuộc ai → chỉ admin
  return user.enterprise_id === warehouse.enterprise_id && isEnterpriseOwner(user);
};

// GET /api/warehouses — everyone can see all
router.get('/', async (req, res) => {
  try {
    const rows = await query(`
      SELECT w.*, e.name AS enterprise_name
      FROM warehouses w
      LEFT JOIN enterprises e ON w.enterprise_id = e.id
      ORDER BY w.name
    `);
    res.json(rows.map(mapWh));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/warehouses/:id
router.get('/:id', async (req, res) => {
  try {
    const w = await queryOne(`
      SELECT w.*, e.name AS enterprise_name
      FROM warehouses w LEFT JOIN enterprises e ON w.enterprise_id = e.id
      WHERE w.id = ?
    `, [req.params.id]);
    if (!w) return res.status(404).json({ error: 'Không tìm thấy kho' });
    res.json(mapWh(w));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/warehouses — ENTERPRISE_OWNER or ADMIN
router.post('/', async (req, res) => {
  try {
    if (!isEnterpriseOwner(req.user)) return res.status(403).json({ error: 'Cần quyền ENTERPRISE_OWNER hoặc ADMIN để tạo kho' });
    const { name, type, typeLabel, district, province, fullAddress, lat, lng,
            capacityUnit, totalCapacity, usedCapacity, floors, area, manager, hotline, enterpriseId } = req.body;

    // Non-admin can only create for their own enterprise
    const entId = isAdmin(req.user) ? (enterpriseId || null) : req.user.enterprise_id;

    const id = uuidv4();
    await query(
      `INSERT INTO warehouses (id,name,type,type_label,district,province,full_address,lat,lng,capacity_unit,total_capacity,used_capacity,floors,area,manager,hotline,enterprise_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [id, name, type, typeLabel, district, province, fullAddress, lat, lng,
       capacityUnit || 'pallet', totalCapacity || 0, usedCapacity || 0, floors || 1,
       area || 0, manager, hotline, entId]
    );
    const w = await queryOne('SELECT * FROM warehouses WHERE id = ?', [id]);
    res.status(201).json(mapWh(w));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PUT /api/warehouses/:id — only same enterprise owner or admin
router.put('/:id', async (req, res) => {
  try {
    const wh = await queryOne('SELECT * FROM warehouses WHERE id = ?', [req.params.id]);
    if (!wh) return res.status(404).json({ error: 'Không tìm thấy kho' });
    if (!canEditWarehouse(req.user, wh))
      return res.status(403).json({ error: 'Bạn không có quyền chỉnh sửa kho của doanh nghiệp khác' });

    const { name, type, typeLabel, district, province, fullAddress, lat, lng,
            capacityUnit, totalCapacity, usedCapacity, floors, area, manager, hotline } = req.body;
    await query(
      `UPDATE warehouses SET name=?,type=?,type_label=?,district=?,province=?,full_address=?,lat=?,lng=?,capacity_unit=?,total_capacity=?,used_capacity=?,floors=?,area=?,manager=?,hotline=?,updated_at=NOW() WHERE id=?`,
      [name, type, typeLabel, district, province, fullAddress, lat, lng,
       capacityUnit, totalCapacity, usedCapacity, floors, area, manager, hotline, req.params.id]
    );
    const w = await queryOne('SELECT * FROM warehouses WHERE id = ?', [req.params.id]);
    res.json(mapWh(w));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// DELETE /api/warehouses/:id — only same enterprise owner or admin
router.delete('/:id', async (req, res) => {
  try {
    const wh = await queryOne('SELECT * FROM warehouses WHERE id = ?', [req.params.id]);
    if (!wh) return res.status(404).json({ error: 'Không tìm thấy kho' });
    if (!canEditWarehouse(req.user, wh))
      return res.status(403).json({ error: 'Bạn không có quyền xóa kho của doanh nghiệp khác' });
    await query('DELETE FROM warehouses WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

export default router;
