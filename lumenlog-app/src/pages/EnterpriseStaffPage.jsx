// src/pages/EnterpriseStaffPage.jsx — ENTERPRISE_OWNER tự tạo nhân viên
import { useEffect, useState } from 'react';
import { Users, Plus, Key, Trash2, Search, UserCheck, UserX, Building2, Check, AlertCircle, Eye, EyeOff, Loader, Shield } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { getEnterpriseUsersAPI, updateUserAPI, createUserAPI, deleteUserAPI } from '../services/api';
import './EnterpriseStaffPage.css';

const ALL_PERMISSIONS = [
  { key: 'CREATE_ORDER',   label: 'Tạo đơn',    desc: 'Tạo & quản lý đơn hàng',    color: 'accent' },
  { key: 'MANAGE_VEHICLE', label: 'Quản lý xe',  desc: 'Thêm xe, bảo dưỡng',        color: 'info' },
  { key: 'ASSIGN_DRIVER',  label: 'Điều phối',   desc: 'Ghép xe & tài xế',          color: 'warning' },
  { key: 'DRIVER',         label: 'Tài xế',      desc: 'Xem đơn + cập nhật xe',     color: 'success' },
  // ENTERPRISE_OWNER intentionally excluded — cannot be granted by owner to others
];

export default function EnterpriseStaffPage() {
  const { currentUser, canManageStaff, isAdmin } = useAuth();
  const [search, setSearch] = useState('');
  const [editingUser, setEditingUser] = useState(null);
  const [showAddUser, setShowAddUser] = useState(false);
  const [myStaff, setMyStaff] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadStaff = () => {
    if (!currentUser?.enterpriseId) return;
    setLoading(true);
    getEnterpriseUsersAPI(currentUser.enterpriseId)
      .then(res => setMyStaff(res.data.filter(u => u.id !== currentUser.id)))
      .catch(err => console.error('Load staff:', err.response?.data?.error || err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadStaff(); }, [currentUser]);

  const filtered = search
    ? myStaff.filter(u =>
        u.displayName?.toLowerCase().includes(search.toLowerCase()) ||
        u.email?.toLowerCase().includes(search.toLowerCase())
      )
    : myStaff;

  const handleDelete = async (user) => {
    if (!confirm(`Xóa nhân viên "${user.displayName}" khỏi hệ thống?`)) return;
    try {
      await deleteUserAPI(user.id);
      setMyStaff(prev => prev.filter(u => u.id !== user.id));
    } catch (err) {
      alert(err.response?.data?.error || 'Lỗi khi xóa nhân viên');
    }
  };

  return (
    <div className="staff-page animate-fade-in">
      <div className="page-header">
        <div className="page-header-left">
          <div className="page-title"><Users size={20} color="var(--accent-primary)" /> Quản lý Nhân viên</div>
          <div className="page-subtitle">
            <Building2 size={13} /> Doanh nghiệp: <strong>{currentUser?.enterpriseName || 'Chưa xác định'}</strong>
          </div>
        </div>
        <div className="page-header-actions">
          <div className="search-bar">
            <Search size={14} className="search-bar-icon" />
            <input className="input" placeholder="Tìm nhân viên..." value={search}
              onChange={e => setSearch(e.target.value)} id="staff-search" />
          </div>
          {canManageStaff && (
            <button className="btn btn-primary btn-sm" onClick={() => setShowAddUser(true)} id="add-staff-btn">
              <Plus size={15} /> Thêm nhân viên
            </button>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', marginBottom: 24 }}>
        {[
          { label: 'Tổng nhân viên', value: myStaff.length, color: 'var(--accent-primary)', icon: '👥' },
          { label: 'Tài xế', value: myStaff.filter(u => u.enterprisePermissions?.includes('DRIVER')).length, color: 'var(--success)', icon: '🚛' },
          { label: 'Quản lý đơn', value: myStaff.filter(u => u.enterprisePermissions?.includes('CREATE_ORDER')).length, color: 'var(--warning)', icon: '📋' },
          { label: 'Điều phối', value: myStaff.filter(u => u.enterprisePermissions?.includes('ASSIGN_DRIVER')).length, color: 'var(--info)', icon: '🗺️' },
        ].map(s => (
          <div key={s.label} className="stat-card">
            <div className="stat-icon" style={{ background: s.color + '20', fontSize: '1.2rem' }}>{s.icon}</div>
            <div className="stat-value" style={{ color: s.color }}>{s.value}</div>
            <div className="stat-label">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Staff Table */}
      <div className="card" style={{ padding: 0 }}>
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Nhân viên</th>
                <th>Email</th>
                <th>Số điện thoại</th>
                <th>Quyền hạn</th>
                <th>Trạng thái</th>
                {canManageStaff && <th>Thao tác</th>}
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: 40 }}>
                  <Loader size={20} style={{ animation: 'spin 1s linear infinite' }} />
                </td></tr>
              )}
              {!loading && filtered.length === 0 && (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: 40 }}>
                  <div className="empty-state-icon"><Users size={28} /></div>
                  <div className="empty-state-title">Chưa có nhân viên</div>
                  <div className="empty-state-desc">
                    {canManageStaff ? 'Thêm nhân viên vào doanh nghiệp của bạn' : 'Doanh nghiệp chưa có nhân viên nào'}
                  </div>
                </td></tr>
              )}
              {filtered.map(user => {
                const initials = (user.displayName || '?').split(' ').map(w => w[0]).slice(-2).join('').toUpperCase();
                const isOwner = user.enterprisePermissions?.includes('ENTERPRISE_OWNER');
                const isDriver = user.enterprisePermissions?.includes('DRIVER');
                return (
                  <tr key={user.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div className="user-mini-avatar">{initials}</div>
                        <div>
                          <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.875rem' }}>{user.displayName}</div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                            {isOwner ? '🏢 Chủ DN' : isDriver ? '🚛 Tài xế' : '👤 Nhân viên'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="text-sm text-secondary">{user.email}</td>
                    <td className="text-sm text-secondary">{user.phone || '—'}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                        {isOwner && <span className="badge badge-warning" style={{ fontSize: '0.65rem', padding: '2px 7px' }}>🏢 Chủ DN</span>}
                        {user.enterprisePermissions?.filter(p => p !== 'ENTERPRISE_OWNER').map(perm => {
                          const cfg = ALL_PERMISSIONS.find(p => p.key === perm);
                          return cfg ? (
                            <span key={perm} className={`badge badge-${cfg.color}`} style={{ fontSize: '0.65rem', padding: '2px 7px' }}>
                              {cfg.label}
                            </span>
                          ) : null;
                        })}
                        {(!user.enterprisePermissions || user.enterprisePermissions.length === 0) && (
                          <span className="text-xs text-muted">Chưa có quyền</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <span className="badge badge-success"><span className="badge-dot" /> Hoạt động</span>
                    </td>
                    {canManageStaff && (
                      <td>
                        <div style={{ display: 'flex', gap: 4 }}>
                          {/* Cannot edit another ENTERPRISE_OWNER unless ADMIN */}
                          {(!isOwner || isAdmin) && (
                            <>
                              <button className="btn btn-secondary btn-sm btn-icon" title="Sửa quyền"
                                onClick={() => setEditingUser(user)} id={`edit-perm-${user.id}`}>
                                <Key size={14} />
                              </button>
                              <button className="btn btn-danger btn-sm btn-icon" title="Xóa nhân viên"
                                onClick={() => handleDelete(user)} id={`remove-staff-${user.id}`}>
                                <Trash2 size={14} />
                              </button>
                            </>
                          )}
                          {isOwner && !isAdmin && (
                            <span className="text-xs text-muted" style={{ padding: '0 8px' }}>
                              <Shield size={12} /> Chủ DN
                            </span>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {editingUser && (
        <EditPermModal user={editingUser} onClose={() => setEditingUser(null)} onSaved={loadStaff} />
      )}
      {showAddUser && (
        <AddStaffModal onClose={() => setShowAddUser(false)} onSaved={loadStaff}
          enterprise={currentUser?.enterpriseName} />
      )}
    </div>
  );
}

// ─── Edit Permissions Modal ────────────────────────────────────
function EditPermModal({ user, onClose, onSaved }) {
  const [perms, setPerms] = useState(user.enterprisePermissions?.filter(p => p !== 'ENTERPRISE_OWNER') || []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const toggle = (p) => setPerms(prev => prev.includes(p) ? prev.filter(x => x !== p) : [...prev, p]);

  const handleSave = async () => {
    setSaving(true); setError('');
    try {
      await updateUserAPI(user.id, { enterprisePermissions: perms });
      onSaved();
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    } finally { setSaving(false); }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal modal-sm animate-slide-up">
        <div className="modal-header">
          <div className="modal-title"><Key size={18} color="var(--accent-primary)" /> Phân quyền — {user.displayName}</div>
          <button className="btn btn-ghost btn-icon" onClick={onClose}>×</button>
        </div>
        <div className="modal-body">
          {error && <div style={{ color: 'var(--danger)', fontSize: '0.82rem', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 }}><AlertCircle size={13} />{error}</div>}
          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: 14 }}>Chọn quyền hạn cho nhân viên này:</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {ALL_PERMISSIONS.map(perm => {
              const checked = perms.includes(perm.key);
              return (
                <label key={perm.key} style={{
                  display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer',
                  padding: '10px 14px', borderRadius: 'var(--radius-md)',
                  background: checked ? 'var(--accent-primary-light)' : 'var(--bg-input)',
                  border: `1px solid ${checked ? 'rgba(99,102,241,0.3)' : 'var(--border-light)'}`,
                  transition: 'all 0.15s',
                }}>
                  <input type="checkbox" checked={checked} onChange={() => toggle(perm.key)}
                    style={{ accentColor: 'var(--accent-primary)', width: 16, height: 16 }} />
                  <div style={{ flex: 1 }}>
                    <span className={`badge badge-${perm.color}`} style={{ marginRight: 8 }}>{perm.label}</span>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{perm.desc}</span>
                  </div>
                  {checked ? <UserCheck size={15} color="var(--success)" /> : <UserX size={15} color="var(--text-muted)" />}
                </label>
              );
            })}
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary" onClick={handleSave} disabled={saving} id="save-staff-perm-btn">
            {saving ? <><Loader size={14} /> Đang lưu...</> : <><Check size={15} /> Lưu phân quyền</>}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Add Staff Modal (ENTERPRISE_OWNER tự tạo) ────────────────
function AddStaffModal({ onClose, onSaved, enterprise }) {
  const [form, setForm] = useState({ displayName: '', email: '', password: '', phone: '', enterprisePermissions: [] });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [showPw, setShowPw] = useState(false);

  const setField = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const togglePerm = (p) => setForm(f => ({
    ...f,
    enterprisePermissions: f.enterprisePermissions.includes(p)
      ? f.enterprisePermissions.filter(x => x !== p)
      : [...f.enterprisePermissions, p],
  }));

  const handleAdd = async () => {
    if (!form.displayName.trim() || !form.email.trim() || !form.password.trim())
      return setError('Vui lòng điền đầy đủ họ tên, email và mật khẩu');
    if (form.password.length < 6) return setError('Mật khẩu tối thiểu 6 ký tự');
    setSaving(true); setError('');
    try {
      await createUserAPI(form);
      onSaved();
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    } finally { setSaving(false); }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal modal-sm animate-slide-up">
        <div className="modal-header">
          <div className="modal-title"><Plus size={18} color="var(--accent-primary)" /> Thêm nhân viên</div>
          <button className="btn btn-ghost btn-icon" onClick={onClose}>×</button>
        </div>
        <div className="modal-body">
          <div style={{ background: 'var(--accent-primary-light)', border: '1px solid rgba(99,102,241,0.2)', borderRadius: 'var(--radius-md)', padding: '10px 14px', marginBottom: 16, fontSize: '0.82rem', color: 'var(--accent-primary)' }}>
            <Building2 size={13} /> Thêm vào: <strong>{enterprise}</strong>
          </div>
          {error && <div style={{ color: 'var(--danger)', fontSize: '0.82rem', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6, background: 'rgba(239,68,68,0.08)', padding: '8px 12px', borderRadius: 'var(--radius-sm)' }}><AlertCircle size={13} />{error}</div>}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="input-group">
              <label className="input-label">Họ và tên <span className="required">*</span></label>
              <input className="input" value={form.displayName} onChange={e => setField('displayName', e.target.value)} placeholder="Nguyễn Văn A" id="staff-name" />
            </div>
            <div className="input-group">
              <label className="input-label">Email <span className="required">*</span></label>
              <input className="input" type="email" value={form.email} onChange={e => setField('email', e.target.value)} placeholder="nhanvien@email.com" id="staff-email" />
            </div>
            <div className="input-group">
              <label className="input-label">Mật khẩu <span className="required">*</span></label>
              <div style={{ position: 'relative' }}>
                <input className="input" type={showPw ? 'text' : 'password'} value={form.password}
                  onChange={e => setField('password', e.target.value)} placeholder="Tối thiểu 6 ký tự"
                  id="staff-password" style={{ paddingRight: 40 }} />
                <button type="button" onClick={() => setShowPw(v => !v)}
                  style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
                  {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>
            <div className="input-group">
              <label className="input-label">Số điện thoại</label>
              <input className="input" value={form.phone} onChange={e => setField('phone', e.target.value)} placeholder="0901 234 567" id="staff-phone" />
            </div>
            <div className="input-group">
              <label className="input-label">Quyền hạn</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {ALL_PERMISSIONS.map(perm => {
                  const on = form.enterprisePermissions.includes(perm.key);
                  return (
                    <button key={perm.key} type="button"
                      className={`btn btn-sm ${on ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => togglePerm(perm.key)}>
                      {on ? <Check size={12} /> : null} {perm.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary" onClick={handleAdd} disabled={saving} id="confirm-add-staff-btn">
            {saving ? <><Loader size={14} /> Đang tạo...</> : <><Plus size={15} /> Tạo tài khoản</>}
          </button>
        </div>
      </div>
    </div>
  );
}
