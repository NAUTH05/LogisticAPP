// src/routes/docks.js
import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { query, queryOne } from '../database/db.js';
import { authenticate, requireAdmin } from '../middleware/authMiddleware.js';

const router = Router();
router.use(authenticate);

const mapDock = (d) => ({ id: d.id, name: d.name, type: d.type, typeLabel: d.type_label, address: d.address, lat: parseFloat(d.lat), lng: parseFloat(d.lng), description: d.description });

router.get('/', async (req, res) => {
  try { res.json((await query('SELECT * FROM docks ORDER BY name')).map(mapDock)); }
  catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/', requireAdmin, async (req, res) => {
  try {
    const { name, type, typeLabel, address, lat, lng, description } = req.body;
    const id = uuidv4();
    await query(`INSERT INTO docks (id,name,type,type_label,address,lat,lng,description) VALUES (?,?,?,?,?,?,?,?)`,
      [id, name, type, typeLabel, address, lat, lng, description || '']);
    res.status(201).json(mapDock(await queryOne('SELECT * FROM docks WHERE id = ?', [id])));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.delete('/:id', requireAdmin, async (req, res) => {
  try {
    await query('DELETE FROM docks WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

export default router;
