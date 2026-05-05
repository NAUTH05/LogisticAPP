// src/routes/users.js
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { query, queryOne } from '../database/db.js';
import { authenticate, requireAdmin, isAdmin, isEnterpriseOwner, isSameEnterprise } from '../middleware/authMiddleware.js';

const router = Router();
router.use(authenticate);

const safeUser = (u) => ({
  id: u.id, email: u.email, displayName: u.display_name, phone: u.phone,
  globalRole: u.global_role, enterpriseId: u.enterprise_id, enterpriseName: u.enterprise_name,
  enterprisePermissions: typeof u.enterprise_permissions === 'string'
    ? JSON.parse(u.enterprise_permissions) : (u.enterprise_permissions || []),
  isActive: !!u.is_active, createdAt: u.created_at,
});

// ─── Self endpoints (must be before /:id) ─────────────────────

// GET /api/users/me
router.get('/me', async (req, res) => {
  try {
    const user = await queryOne('SELECT * FROM users WHERE id = ?', [req.user.id]);
    res.json(safeUser(user));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PATCH /api/users/me — self update profile
router.patch('/me', async (req, res) => {
  try {
    const { displayName, phone } = req.body;
    await query('UPDATE users SET display_name=?, phone=?, updated_at=NOW() WHERE id=?',
      [displayName || req.user.display_name, phone || null, req.user.id]);
    const user = await queryOne('SELECT * FROM users WHERE id = ?', [req.user.id]);
    res.json(safeUser(user));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PATCH /api/users/me/password — self change password
router.patch('/me/password', async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) return res.status(400).json({ error: 'Thiếu mật khẩu' });
    if (newPassword.length < 6) return res.status(400).json({ error: 'Mật khẩu mới tối thiểu 6 ký tự' });
    const user = await queryOne('SELECT * FROM users WHERE id = ?', [req.user.id]);
    const ok = await bcrypt.compare(currentPassword, user.password_hash);
    if (!ok) return res.status(400).json({ error: 'Mật khẩu hiện tại không đúng' });
    const hash = await bcrypt.hash(newPassword, 12);
    await query('UPDATE users SET password_hash=?, updated_at=NOW() WHERE id=?', [hash, req.user.id]);
    res.json({ success: true, message: 'Đổi mật khẩu thành công' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ─── Enterprise staff list ─────────────────────────────────────

// GET /api/users/enterprise/:enterpriseId
router.get('/enterprise/:enterpriseId', async (req, res) => {
  try {
    // Any authenticated user in same enterprise, or ADMIN
    if (!isAdmin(req.user) && req.user.enterprise_id !== req.params.enterpriseId)
      return res.status(403).json({ error: 'Không có quyền' });
    const users = await query(
      'SELECT * FROM users WHERE enterprise_id = ? AND is_active = 1 ORDER BY display_name',
      [req.params.enterpriseId]
    );
    res.json(users.map(safeUser));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ─── Admin: all users ──────────────────────────────────────────

// GET /api/users
router.get('/', requireAdmin, async (req, res) => {
  try {
    const users = await query('SELECT * FROM users ORDER BY created_at DESC');
    res.json(users.map(safeUser));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/users
// - ADMIN: tạo mọi user với mọi role
// - ENTERPRISE_OWNER: tạo nhân viên trực tiếp cho DN mình (không cần ADMIN)
router.post('/', async (req, res) => {
  try {
    const requester = req.user;
    const reqIsAdmin = isAdmin(requester);
    const reqIsOwner = isEnterpriseOwner(requester);
    if (!reqIsAdmin && !reqIsOwner)
      return res.status(403).json({ error: 'Cần quyền ADMIN hoặc ENTERPRISE_OWNER' });

    const { email, password, displayName, phone, globalRole, enterpriseId, enterpriseName, enterprisePermissions } = req.body;
    if (!email || !password || !displayName) return res.status(400).json({ error: 'Thiếu thông tin bắt buộc' });
    if (password.length < 6) return res.status(400).json({ error: 'Mật khẩu tối thiểu 6 ký tự' });
    const exists = await queryOne('SELECT id FROM users WHERE email = ?', [email.toLowerCase()]);
    if (exists) return res.status(409).json({ error: 'Email đã tồn tại' });

    const id = uuidv4();
    const hash = await bcrypt.hash(password, 12);

    let finalRole, finalEntId, finalEntName, finalPerms;
    if (reqIsAdmin) {
      finalRole = globalRole || 'USER';
      finalEntId = enterpriseId || null;
      finalEntName = enterpriseName || null;
      finalPerms = enterprisePermissions || [];
    } else {
      // ENTERPRISE_OWNER: force own enterprise, cannot create another ENTERPRISE_OWNER
      finalRole = 'USER';
      finalEntId = requester.enterprise_id;
      finalEntName = requester.enterprise_name;
      finalPerms = (enterprisePermissions || []).filter(p => p !== 'ENTERPRISE_OWNER');
    }

    await query(
      `INSERT INTO users (id,email,password_hash,display_name,phone,global_role,enterprise_id,enterprise_name,enterprise_permissions) VALUES (?,?,?,?,?,?,?,?,?)`,
      [id, email.toLowerCase(), hash, displayName, phone || null, finalRole, finalEntId, finalEntName, JSON.stringify(finalPerms)]
    );
    const user = await queryOne('SELECT * FROM users WHERE id = ?', [id]);
    res.status(201).json(safeUser(user));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PUT /api/users/:id — admin full edit OR enterprise_owner edit own staff
router.put('/:id', async (req, res) => {
  try {
    const targetUser = await queryOne('SELECT * FROM users WHERE id = ?', [req.params.id]);
    if (!targetUser) return res.status(404).json({ error: 'Không tìm thấy user' });

    const targetPerms = typeof targetUser.enterprise_permissions === 'string'
      ? JSON.parse(targetUser.enterprise_permissions) : (targetUser.enterprise_permissions || []);

    const requester = req.user;
    const reqIsAdmin = isAdmin(requester);
    const reqIsOwner = isEnterpriseOwner(requester);
    const sameEnt = requester.enterprise_id === targetUser.enterprise_id;

    // ENTERPRISE_OWNER can only edit staff of their own enterprise
    // ENTERPRISE_OWNER cannot edit another ENTERPRISE_OWNER
    if (!reqIsAdmin) {
      if (!reqIsOwner) return res.status(403).json({ error: 'Không có quyền chỉnh sửa người dùng' });
      if (!sameEnt) return res.status(403).json({ error: 'Chỉ có thể chỉnh sửa nhân viên trong doanh nghiệp của bạn' });
      if (targetPerms.includes('ENTERPRISE_OWNER'))
        return res.status(403).json({ error: 'Không thể chỉnh sửa Chủ doanh nghiệp khác' });
    }

    const { displayName, phone, globalRole, enterpriseId, enterpriseName, enterprisePermissions, isActive } = req.body;

    // Enterprise owner can only update permissions within own enterprise, not global_role
    if (reqIsAdmin) {
      await query(
        `UPDATE users SET display_name=?,phone=?,global_role=?,enterprise_id=?,enterprise_name=?,enterprise_permissions=?,is_active=?,updated_at=NOW() WHERE id=?`,
        [displayName, phone || null, globalRole || 'USER', enterpriseId || null, enterpriseName || null,
         JSON.stringify(enterprisePermissions || []), isActive !== false ? 1 : 0, req.params.id]
      );
    } else {
      // ENTERPRISE_OWNER: only update permissions
      await query(
        `UPDATE users SET enterprise_permissions=?,updated_at=NOW() WHERE id=?`,
        [JSON.stringify(enterprisePermissions || []), req.params.id]
      );
    }

    const user = await queryOne('SELECT * FROM users WHERE id = ?', [req.params.id]);
    res.json(safeUser(user));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PATCH /api/users/:id/password — ADMIN only reset password
router.patch('/:id/password', requireAdmin, async (req, res) => {
  try {
    const { newPassword } = req.body;
    if (!newPassword || newPassword.length < 6) return res.status(400).json({ error: 'Mật khẩu mới tối thiểu 6 ký tự' });
    const hash = await bcrypt.hash(newPassword, 12);
    await query('UPDATE users SET password_hash=?, updated_at=NOW() WHERE id=?', [hash, req.params.id]);
    res.json({ success: true, message: 'Đã reset mật khẩu thành công' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// DELETE /api/users/:id — soft delete (admin only)
router.delete('/:id', requireAdmin, async (req, res) => {
  try {
    await query('UPDATE users SET is_active = 0 WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

export default router;
