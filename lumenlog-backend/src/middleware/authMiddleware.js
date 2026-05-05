// src/middleware/authMiddleware.js
import jwt from 'jsonwebtoken';
import { queryOne } from '../database/db.js';

export const authenticate = async (req, res, next) => {
  const auth = req.headers.authorization;
  if (!auth?.startsWith('Bearer ')) return res.status(401).json({ error: 'Chưa đăng nhập' });
  const token = auth.split(' ')[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await queryOne('SELECT * FROM users WHERE id = ? AND is_active = 1', [decoded.id]);
    if (!user) return res.status(401).json({ error: 'Tài khoản không tồn tại' });
    user.enterprisePermissions = typeof user.enterprise_permissions === 'string'
      ? JSON.parse(user.enterprise_permissions) : (user.enterprise_permissions || []);
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Token không hợp lệ hoặc đã hết hạn' });
  }
};

// ─── Role helpers ──────────────────────────────────────────────
export const isAdmin = (user) => user?.global_role === 'ADMIN';

export const isEnterpriseOwner = (user) =>
  isAdmin(user) || user?.enterprisePermissions?.includes('ENTERPRISE_OWNER');

export const hasPermission = (user, perm) =>
  isAdmin(user) ||
  isEnterpriseOwner(user) ||   // ENTERPRISE_OWNER inherits everything
  user?.enterprisePermissions?.includes(perm);

export const isSameEnterprise = (user, enterpriseId) =>
  isAdmin(user) || user?.enterprise_id === enterpriseId;

// ─── Middleware factories ──────────────────────────────────────
export const requireAdmin = (req, res, next) => {
  if (!isAdmin(req.user)) return res.status(403).json({ error: 'Chỉ ADMIN mới có quyền này' });
  next();
};

export const requireEnterpriseOwner = (req, res, next) => {
  if (!isEnterpriseOwner(req.user)) return res.status(403).json({ error: 'Cần quyền Chủ doanh nghiệp (ENTERPRISE_OWNER)' });
  next();
};

// ENTERPRISE_OWNER implies all enterprise perms
export const requirePermission = (perm) => (req, res, next) => {
  if (hasPermission(req.user, perm)) return next();
  return res.status(403).json({ error: `Cần quyền ${perm}` });
};

// Only same enterprise (ADMIN bypasses)
export const requireSameEnterprise = (enterpriseId) => (req, res, next) => {
  if (isSameEnterprise(req.user, enterpriseId)) return next();
  return res.status(403).json({ error: 'Không có quyền truy cập tài nguyên của doanh nghiệp khác' });
};
