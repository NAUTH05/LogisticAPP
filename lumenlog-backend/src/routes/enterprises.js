// src/routes/enterprises.js
import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { query, queryOne } from '../database/db.js';
import { authenticate, requireAdmin, isAdmin, isEnterpriseOwner } from '../middleware/authMiddleware.js';

const router = Router();
router.use(authenticate);

const mapEnt = (e) => ({
  id: e.id, name: e.name, description: e.description,
  address: e.address, phone: e.phone, email: e.email,
  ownerId: e.owner_id, ownerName: e.owner_name,
  memberCount: e.member_count, warehouseCount: e.warehouse_count,
  vehicleCount: e.vehicle_count, createdAt: e.created_at,
});

// GET — everyone can see enterprises list
router.get('/', async (req, res) => {
  try {
    // Enrich with live counts
    const ents = await query(`
      SELECT e.*,
        (SELECT COUNT(*) FROM users u WHERE u.enterprise_id = e.id AND u.is_active = 1) AS member_count,
        (SELECT COUNT(*) FROM warehouses w WHERE w.enterprise_id = e.id) AS warehouse_count,
        (SELECT COUNT(*) FROM vehicles v WHERE v.enterprise_id = e.id) AS vehicle_count
      FROM enterprises e ORDER BY e.name
    `);
    res.json(ents.map(mapEnt));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET by ID
router.get('/:id', async (req, res) => {
  try {
    const e = await queryOne('SELECT * FROM enterprises WHERE id = ?', [req.params.id]);
    if (!e) return res.status(404).json({ error: 'Không tìm thấy doanh nghiệp' });
    res.json(mapEnt(e));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST — admin only
router.post('/', requireAdmin, async (req, res) => {
  try {
    const { name, description, address, phone, email, ownerId, ownerName } = req.body;
    const id = uuidv4();
    await query(
      `INSERT INTO enterprises (id,name,description,address,phone,email,owner_id,owner_name) VALUES (?,?,?,?,?,?,?,?)`,
      [id, name, description || '', address || '', phone || '', email || '', ownerId || null, ownerName || null]
    );
    res.status(201).json(mapEnt(await queryOne('SELECT * FROM enterprises WHERE id = ?', [id])));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PUT — admin or enterprise owner of this enterprise
router.put('/:id', async (req, res) => {
  try {
    const e = await queryOne('SELECT * FROM enterprises WHERE id = ?', [req.params.id]);
    if (!e) return res.status(404).json({ error: 'Không tìm thấy doanh nghiệp' });

    const canEdit = isAdmin(req.user) ||
      (isEnterpriseOwner(req.user) && req.user.enterprise_id === req.params.id);
    if (!canEdit) return res.status(403).json({ error: 'Chỉ ADMIN hoặc Chủ doanh nghiệp mới có thể chỉnh sửa' });

    const { name, description, address, phone, email, ownerId, ownerName } = req.body;
    if (isAdmin(req.user)) {
      await query('UPDATE enterprises SET name=?,description=?,address=?,phone=?,email=?,owner_id=?,owner_name=?,updated_at=NOW() WHERE id=?',
        [name, description, address, phone, email, ownerId || null, ownerName || null, req.params.id]);
    } else {
      // Owner can only update basic info, not transfer ownership
      await query('UPDATE enterprises SET name=?,description=?,address=?,phone=?,email=?,updated_at=NOW() WHERE id=?',
        [name, description, address, phone, email, req.params.id]);
    }
    res.json(mapEnt(await queryOne('SELECT * FROM enterprises WHERE id = ?', [req.params.id])));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// DELETE — admin only
router.delete('/:id', requireAdmin, async (req, res) => {
  try {
    await query('DELETE FROM enterprises WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

export default router;
