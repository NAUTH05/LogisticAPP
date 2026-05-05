// src/routes/auth.js
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { query, queryOne } from '../database/db.js';
import { authenticate, requireAdmin } from '../middleware/authMiddleware.js';

const router = Router();

const signToken = (user) => jwt.sign(
  { id: user.id, email: user.email, global_role: user.global_role },
  process.env.JWT_SECRET,
  { expiresIn: process.env.JWT_EXPIRES }
);

const safeUser = (u) => {
  const perms = typeof u.enterprise_permissions === 'string'
    ? JSON.parse(u.enterprise_permissions) : (u.enterprise_permissions || []);
  return {
    id: u.id, email: u.email, displayName: u.display_name,
    phone: u.phone, globalRole: u.global_role,
    enterpriseId: u.enterprise_id, enterpriseName: u.enterprise_name,
    enterprisePermissions: perms,
  };
};

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email và mật khẩu là bắt buộc' });
    const user = await queryOne('SELECT * FROM users WHERE email = ? AND is_active = 1', [email.toLowerCase().trim()]);
    if (!user) return res.status(401).json({ error: 'Email hoặc mật khẩu không đúng' });
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(401).json({ error: 'Email hoặc mật khẩu không đúng' });
    const token = signToken(user);
    res.json({ token, user: safeUser(user) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/auth/me
router.get('/me', authenticate, (req, res) => {
  res.json(safeUser(req.user));
});

// POST /api/auth/register (admin only)
router.post('/register', authenticate, requireAdmin, async (req, res) => {
  try {
    const { email, password, displayName, phone, globalRole, enterpriseId, enterpriseName, enterprisePermissions } = req.body;
    if (!email || !password || !displayName) return res.status(400).json({ error: 'Thiếu thông tin bắt buộc' });
    const exists = await queryOne('SELECT id FROM users WHERE email = ?', [email.toLowerCase()]);
    if (exists) return res.status(409).json({ error: 'Email đã tồn tại' });
    const hash = await bcrypt.hash(password, 12);
    const id = uuidv4();
    await query(
      `INSERT INTO users (id,email,password_hash,display_name,phone,global_role,enterprise_id,enterprise_name,enterprise_permissions) VALUES (?,?,?,?,?,?,?,?,?)`,
      [id, email.toLowerCase(), hash, displayName, phone || null, globalRole || 'USER', enterpriseId || null, enterpriseName || null, JSON.stringify(enterprisePermissions || [])]
    );
    const newUser = await queryOne('SELECT * FROM users WHERE id = ?', [id]);
    res.status(201).json(safeUser(newUser));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
