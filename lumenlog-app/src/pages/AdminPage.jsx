// src/pages/AdminPage.jsx — REST API version (no Firebase)
import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Building2, Users, Anchor, Plus, Shield, Package, Truck, X, Trash2, Key, Loader, Pencil, Check, AlertCircle } from 'lucide-react';
import {
  getUsersAPI, createUserAPI, updateUserAPI,
  getEnterprisesAPI, createEnterpriseAPI, updateEnterpriseAPI, deleteEnterpriseAPI,
  getDocksAPI, createDockAPI, deleteDockAPI,
  getUsersAPI as _unused,
} from '../services/api';
import useAppStore from '../store/useAppStore';
import './AdminPage.css';

const PERM_LABELS = {
  ENTERPRISE_OWNER: { label: 'Chủ DN', color: 'warning' },
  CREATE_ORDER:     { label: 'Tạo đơn', color: 'accent' },
  MANAGE_VEHICLE:   { label: 'Quản lý xe', color: 'info' },
  ASSIGN_DRIVER:    { label: 'Phân công', color: 'warning' },
  DRIVER:           { label: 'Tài xế', color: 'success' },
};
const ALL_PERMISSIONS = ['ENTERPRISE_OWNER', 'CREATE_ORDER', 'MANAGE_VEHICLE', 'ASSIGN_DRIVER', 'DRIVER'];

function useActiveTab() {
  const { pathname } = useLocation();
  if (pathname.includes('/docks')) return 'docks';
  if (pathname.includes('/users')) return 'users';
  return 'enterprises';
}

export default function AdminPage() {
  const tab = useActiveTab();
  const { docks } = useAppStore();

  const [users, setUsers] = useState([]);
  const [enterprises, setEnterprises] = useState([]);
  const [localDocks, setLocalDocks] = useState(docks);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [loadingEnts, setLoadingEnts] = useState(false);

  const [showAddUser, setShowAddUser] = useState(false);
  const [showAddDock, setShowAddDock] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [showEntModal, setShowEntModal] = useState(false); // null = add, object = edit
  const [editingEnt, setEditingEnt] = useState(null);

  // Load users
  useEffect(() => {
    if (tab !== 'users') return;
    setLoadingUsers(true);
    getUsersAPI()
      .then(res => setUsers(res.data))
      .catch(err => console.error('Load users:', err.response?.data?.error || err.message))
      .finally(() => setLoadingUsers(false));
  }, [tab]);

  // Load enterprises
  useEffect(() => {
    if (tab !== 'enterprises') return;
    setLoadingEnts(true);
    getEnterprisesAPI()
      .then(res => setEnterprises(res.data))
      .catch(err => console.error('Load enterprises:', err.response?.data?.error || err.message))
      .finally(() => setLoadingEnts(false));
  }, [tab]);

  // Sync docks from store
  useEffect(() => { setLocalDocks(docks); }, [docks]);

  const handleSavePerms = async (userId, perms) => {
    const user = users.find(u => u.id === userId);
    await updateUserAPI(userId, {
      displayName: user.displayName, phone: user.phone,
      globalRole: user.globalRole, enterpriseId: user.enterpriseId,
      enterpriseName: user.enterpriseName, enterprisePermissions: perms,
    });
    setUsers(prev => prev.map(u => u.id === userId ? { ...u, enterprisePermissions: perms } : u));
    setEditingUser(null);
  };

  const handleAddUser = async (userData) => {
    const res = await createUserAPI(userData);
    setUsers(prev => [...prev, res.data]);
    setShowAddUser(false);
  };

  const handleAddDock = async (dockData) => {
    const res = await createDockAPI(dockData);
    setLocalDocks(prev => [...prev, res.data]);
    setShowAddDock(false);
  };

  const handleDeleteDock = async (id, name) => {
    if (!confirm(`Xóa cảng "${name}"?`)) return;
    await deleteDockAPI(id);
    setLocalDocks(prev => prev.filter(d => d.id !== id));
  };

  // Enterprise CRUD
  const handleSaveEnterprise = async (data) => {
    if (editingEnt) {
      const res = await updateEnterpriseAPI(editingEnt.id, data);
      setEnterprises(prev => prev.map(e => e.id === editingEnt.id ? res.data : e));
    } else {
      const res = await createEnterpriseAPI(data);
      setEnterprises(prev => [...prev, res.data]);
    }
    setShowEntModal(false); setEditingEnt(null);
  };

  const handleDeleteEnterprise = async (ent) => {
    if (!confirm(`Xóa doanh nghiệp "${ent.name}"? Hành động này không thể hoàn tác.`)) return;
    await deleteEnterpriseAPI(ent.id);
    setEnterprises(prev => prev.filter(e => e.id !== ent.id));
  };

  return (
    <div className="admin-page animate-fade-in">
      <div className="page-header">
        <div className="page-header-left">
          <div className="page-title"><Shield size={20} color="var(--accent-primary)" /> Quản trị hệ thống</div>
          <div className="page-subtitle">Chỉ dành cho Quản trị viên (ADMIN)</div>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ marginBottom: 24, padding: '8px 14px', background: 'var(--bg-card)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-light)', display: 'flex', gap: 8, width: 'fit-content' }}>
        {[
          { key: 'enterprises', icon: Building2, label: 'Doanh nghiệp' },
          { key: 'users', icon: Users, label: 'Người dùng' },
          { key: 'docks', icon: Anchor, label: 'Cảng / Dock' },
        ].map(t => (
          <span key={t.key} className={`tab-btn ${tab === t.key ? 'active' : ''}`} style={{ cursor: 'default' }}>
            <t.icon size={15} /> {t.label}
          </span>
        ))}
      </div>

      {/* ENTERPRISES */}
      {tab === 'enterprises' && (
        <div className="admin-section animate-fade-in">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>
              Doanh nghiệp {!loadingEnts && `(${enterprises.length})`}
              {loadingEnts && <Loader size={14} style={{ marginLeft: 8, animation: 'spin 1s linear infinite' }} />}
            </h3>
            <button className="btn btn-primary btn-sm" onClick={() => { setEditingEnt(null); setShowEntModal(true); }} id="add-enterprise-btn">
              <Plus size={14} /> Thêm DN
            </button>
          </div>
          <div className="enterprises-grid">
            {enterprises.map(ent => (
              <div key={ent.id} className="enterprise-card">
                <div className="ent-card-header">
                  <div className="ent-avatar">{ent.name.split(' ').map(w => w[0]).slice(-2).join('').toUpperCase()}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="ent-name">{ent.name}</div>
                    <div className="ent-desc">{ent.description}</div>
                  </div>
                  {/* Edit + Delete */}
                  <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                    <button className="btn btn-secondary btn-icon btn-sm" title="Chỉnh sửa"
                      onClick={() => { setEditingEnt(ent); setShowEntModal(true); }} id={`edit-ent-${ent.id}`}>
                      <Pencil size={13} />
                    </button>
                    <button className="btn btn-danger btn-icon btn-sm" title="Xóa"
                      onClick={() => handleDeleteEnterprise(ent)} id={`del-ent-${ent.id}`}>
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
                <div className="ent-info">
                  <div className="ent-info-row">📍 {ent.address || '—'}</div>
                  <div className="ent-info-row">📞 {ent.phone || '—'}</div>
                  <div className="ent-info-row">✉️ {ent.email || '—'}</div>
                  {ent.ownerName && <div className="ent-info-row">👤 Chủ DN: {ent.ownerName}</div>}
                </div>
                <div className="ent-stats">
                  <div className="ent-stat"><Users size={13} /> {ent.memberCount} thành viên</div>
                  <div className="ent-stat"><Package size={13} /> {ent.warehouseCount} kho</div>
                  <div className="ent-stat"><Truck size={13} /> {ent.vehicleCount} xe</div>
                </div>
              </div>
            ))}
            {!loadingEnts && enterprises.length === 0 && (
              <div style={{ color: 'var(--text-muted)', padding: 32, textAlign: 'center', gridColumn: '1/-1' }}>Chưa có doanh nghiệp nào</div>
            )}
          </div>
        </div>
      )}

      {/* USERS */}
      {tab === 'users' && (
        <div className="admin-section animate-fade-in">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>
              Người dùng {!loadingUsers && `(${users.length})`}
              {loadingUsers && <Loader size={14} style={{ marginLeft: 8, animation: 'spin 1s linear infinite' }} />}
            </h3>
            <button className="btn btn-primary btn-sm" onClick={() => setShowAddUser(true)} id="add-user-btn">
              <Plus size={14} /> Thêm user
            </button>
          </div>
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Người dùng</th><th>Email</th><th>Global Role</th>
                  <th>Doanh nghiệp</th><th>Quyền nội bộ</th><th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {users.map(user => {
                  const initials = (user.displayName || user.email || '?').split(' ').map(w => w[0]).slice(-2).join('').toUpperCase();
                  return (
                    <tr key={user.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div className="user-mini-avatar">{initials}</div>
                          <div>
                            <div style={{ fontWeight: 600, fontSize: '0.875rem' }}>{user.displayName}</div>
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{user.phone}</div>
                          </div>
                        </div>
                      </td>
                      <td className="text-sm text-secondary">{user.email}</td>
                      <td><span className={`badge ${user.globalRole === 'ADMIN' ? 'badge-warning' : 'badge-muted'}`}>{user.globalRole}</span></td>
                      <td className="text-sm text-secondary">{user.enterpriseName || '—'}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                          {(user.enterprisePermissions || []).map(perm => {
                            const cfg = PERM_LABELS[perm];
                            return cfg ? <span key={perm} className={`badge badge-${cfg.color}`} style={{ fontSize: '0.65rem', padding: '2px 7px' }}>{cfg.label}</span> : null;
                          })}
                          {(!user.enterprisePermissions || user.enterprisePermissions.length === 0) && <span className="text-xs text-muted">—</span>}
                        </div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button className="btn btn-ghost btn-sm btn-icon" title="Sửa quyền" onClick={() => setEditingUser(user)}><Key size={14} /></button>
                          <button className="btn btn-danger btn-sm btn-icon" title="Xóa" onClick={() => setUsers(p => p.filter(u => u.id !== user.id))}><Trash2 size={14} /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {!loadingUsers && users.length === 0 && (
                  <tr><td colSpan={6} style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>Chưa có user nào</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* DOCKS */}
      {tab === 'docks' && (
        <div className="admin-section animate-fade-in">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>Cảng / Dock ({localDocks.length})</h3>
            <button className="btn btn-primary btn-sm" onClick={() => setShowAddDock(true)} id="add-dock-btn"><Plus size={14} /> Thêm cảng</button>
          </div>
          <div className="docks-grid">
            {localDocks.map(dock => (
              <div key={dock.id} className="dock-card">
                <div className="dock-header">
                  <div className="dock-icon">⚓</div>
                  <div style={{ flex: 1 }}>
                    <div className="dock-name">{dock.name}</div>
                    <span className="badge badge-info" style={{ fontSize: '0.65rem' }}>{dock.typeLabel}</span>
                  </div>
                  <button className="btn btn-danger btn-icon btn-sm" onClick={() => handleDeleteDock(dock.id, dock.name)}><X size={13} /></button>
                </div>
                <div className="dock-info">
                  <div>📍 {dock.address}</div>
                  <div>🌐 {dock.lat}, {dock.lng}</div>
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem', marginTop: 4 }}>{dock.description}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {showAddUser && <AddUserModal onClose={() => setShowAddUser(false)} onSave={handleAddUser} enterprises={enterprises} />}
      {showAddDock && <AddDockModal onClose={() => setShowAddDock(false)} onSave={handleAddDock} />}
      {editingUser && <EditPermissionsModal user={editingUser} onClose={() => setEditingUser(null)} onSave={handleSavePerms} />}
      {showEntModal && (
        <EnterpriseModal
          enterprise={editingEnt}
          onClose={() => { setShowEntModal(false); setEditingEnt(null); }}
          onSave={handleSaveEnterprise}
        />
      )}
    </div>
  );
}

function EditPermissionsModal({ user, onClose, onSave }) {
  const [perms, setPerms] = useState(user.enterprisePermissions || []);
  const [saving, setSaving] = useState(false);
  const toggle = p => setPerms(prev => prev.includes(p) ? prev.filter(x => x !== p) : [...prev, p]);
  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal modal-sm animate-slide-up">
        <div className="modal-header">
          <div className="modal-title"><Key size={18} color="var(--accent-primary)" /> Phân quyền: {user.displayName}</div>
          <button className="btn btn-ghost btn-icon" onClick={onClose}>×</button>
        </div>
        <div className="modal-body">
          <div style={{ marginBottom: 12, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            Doanh nghiệp: <strong style={{ color: 'var(--text-primary)' }}>{user.enterpriseName || 'Chưa thuộc DN'}</strong>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {ALL_PERMISSIONS.map(perm => {
              const cfg = PERM_LABELS[perm];
              const checked = perms.includes(perm);
              return (
                <label key={perm} style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', padding: '10px 12px', borderRadius: 'var(--radius-md)', background: checked ? 'var(--accent-primary-light)' : 'var(--bg-input)', border: `1px solid ${checked ? 'rgba(99,102,241,0.3)' : 'var(--border-light)'}`, transition: 'all 0.15s' }}>
                  <input type="checkbox" checked={checked} onChange={() => toggle(perm)} style={{ accentColor: 'var(--accent-primary)' }} />
                  <span className={`badge badge-${cfg.color}`}>{cfg.label}</span>
                  <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', flex: 1 }}>
                    {perm === 'CREATE_ORDER' && 'Tạo & quản lý đơn hàng'}
                    {perm === 'MANAGE_VEHICLE' && 'Quản lý phương tiện, bảo dưỡng'}
                    {perm === 'ASSIGN_DRIVER' && 'Ghép xe & tài xế vào đơn hàng'}
                    {perm === 'DRIVER' && 'Xem đơn được phân công, cập nhật hành trình'}
                  </span>
                </label>
              );
            })}
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary" disabled={saving} onClick={async () => { setSaving(true); await onSave(user.id, perms); setSaving(false); }} id="save-perm-btn">
            {saving ? <Loader size={14} /> : <Key size={15} />} Lưu quyền
          </button>
        </div>
      </div>
    </div>
  );
}

function AddUserModal({ onClose, onSave, enterprises }) {
  const [form, setForm] = useState({ displayName: '', email: '', password: '', phone: '', globalRole: 'USER', enterpriseId: '', enterpriseName: '', enterprisePermissions: [] });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const togglePerm = p => setForm(f => ({ ...f, enterprisePermissions: f.enterprisePermissions.includes(p) ? f.enterprisePermissions.filter(x => x !== p) : [...f.enterprisePermissions, p] }));

  const handleSubmit = async () => {
    if (!form.displayName.trim() || !form.email.trim() || !form.password.trim()) { setError('Vui lòng điền đầy đủ họ tên, email và mật khẩu.'); return; }
    if (form.password.length < 6) { setError('Mật khẩu tối thiểu 6 ký tự.'); return; }
    setSaving(true); setError('');
    try {
      const ent = enterprises.find(e => e.id === form.enterpriseId);
      await onSave({ ...form, enterpriseName: ent?.name || '' });
    } catch (err) {
      setError(err.response?.data?.error || err.message);
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal modal-sm animate-slide-up">
        <div className="modal-header">
          <div className="modal-title"><Users size={18} color="var(--accent-primary)" /> Thêm người dùng mới</div>
          <button className="btn btn-ghost btn-icon" onClick={onClose}>×</button>
        </div>
        <div className="modal-body">
          {error && <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: 'var(--danger)', padding: '8px 12px', borderRadius: 'var(--radius-md)', marginBottom: 14, fontSize: '0.82rem' }}>{error}</div>}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="input-group"><label className="input-label">Họ tên <span className="required">*</span></label><input className="input" value={form.displayName} onChange={e => set('displayName', e.target.value)} placeholder="Nguyễn Văn A" id="new-user-name" /></div>
            <div className="input-group"><label className="input-label">Email <span className="required">*</span></label><input className="input" type="email" value={form.email} onChange={e => set('email', e.target.value)} placeholder="user@lumenlog.vn" id="new-user-email" /></div>
            <div className="input-group"><label className="input-label">Mật khẩu <span className="required">*</span></label><input className="input" type="password" value={form.password} onChange={e => set('password', e.target.value)} placeholder="Tối thiểu 6 ký tự" id="new-user-pass" /></div>
            <div className="input-group"><label className="input-label">Số điện thoại</label><input className="input" value={form.phone} onChange={e => set('phone', e.target.value)} placeholder="0901 234 567" id="new-user-phone" /></div>
            <div className="input-group"><label className="input-label">Global Role</label>
              <select className="input" value={form.globalRole} onChange={e => set('globalRole', e.target.value)} id="new-user-role">
                <option value="USER">USER</option><option value="ADMIN">ADMIN</option>
              </select>
            </div>
            <div className="input-group"><label className="input-label">Doanh nghiệp</label>
              <select className="input" value={form.enterpriseId} onChange={e => set('enterpriseId', e.target.value)} id="new-user-ent">
                <option value="">— Không thuộc DN nào —</option>
                {enterprises.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
            </div>
            {form.enterpriseId && (
              <div className="input-group">
                <label className="input-label">Quyền trong doanh nghiệp</label>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                  {ALL_PERMISSIONS.map(perm => {
                    const cfg = PERM_LABELS[perm];
                    const checked = form.enterprisePermissions.includes(perm);
                    return (
                      <label key={perm} style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', padding: '5px 10px', borderRadius: 'var(--radius-md)', background: checked ? 'var(--accent-primary-light)' : 'var(--bg-input)', border: `1px solid ${checked ? 'rgba(99,102,241,0.3)' : 'var(--border-light)'}`, fontSize: '0.78rem' }}>
                        <input type="checkbox" checked={checked} onChange={() => togglePerm(perm)} style={{ accentColor: 'var(--accent-primary)' }} />
                        <span className={`badge badge-${cfg.color}`} style={{ fontSize: '0.62rem' }}>{cfg.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary" onClick={handleSubmit} disabled={saving} id="save-new-user-btn">
            {saving ? <><Loader size={14} /> Đang tạo...</> : <><Plus size={15} /> Tạo tài khoản</>}
          </button>
        </div>
      </div>
    </div>
  );
}

function AddDockModal({ onClose, onSave }) {
  const [form, setForm] = useState({ name: '', type: 'seaport', address: '', lat: '', lng: '', description: '' });
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const TYPE_LABELS = { seaport: 'Cảng biển', airport: 'Sân bay', inland: 'ICD (Cảng cạn)' };
  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal modal-sm animate-slide-up">
        <div className="modal-header">
          <div className="modal-title"><Anchor size={18} color="var(--accent-primary)" /> Thêm Cảng / Dock</div>
          <button className="btn btn-ghost btn-icon" onClick={onClose}>×</button>
        </div>
        <div className="modal-body">
          <div className="form-grid" style={{ gap: 14 }}>
            <div className="input-group"><label className="input-label">Tên cảng <span className="required">*</span></label><input className="input" value={form.name} onChange={e => set('name', e.target.value)} placeholder="Cảng Cát Lái" id="dock-name" /></div>
            <div className="input-group"><label className="input-label">Loại</label>
              <select className="input" value={form.type} onChange={e => set('type', e.target.value)} id="dock-type">
                {Object.entries(TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div className="input-group"><label className="input-label">Địa chỉ</label><input className="input" value={form.address} onChange={e => set('address', e.target.value)} id="dock-address" /></div>
            <div className="form-grid form-grid-2">
              <div className="input-group"><label className="input-label">Vĩ độ (Lat)</label><input type="number" className="input" value={form.lat} onChange={e => set('lat', e.target.value)} step="0.0001" id="dock-lat" /></div>
              <div className="input-group"><label className="input-label">Kinh độ (Lng)</label><input type="number" className="input" value={form.lng} onChange={e => set('lng', e.target.value)} step="0.0001" id="dock-lng" /></div>
            </div>
            <div className="input-group"><label className="input-label">Mô tả</label><textarea className="input" value={form.description} onChange={e => set('description', e.target.value)} id="dock-desc" /></div>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary" onClick={() => onSave({ ...form, typeLabel: TYPE_LABELS[form.type], lat: parseFloat(form.lat), lng: parseFloat(form.lng) })} id="save-dock-btn">
            <Plus size={15} /> Thêm cảng
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Enterprise Add/Edit Modal ─────────────────────────────────────
function EnterpriseModal({ enterprise, onClose, onSave }) {
  const [form, setForm] = useState({
    name: enterprise?.name || '',
    description: enterprise?.description || '',
    address: enterprise?.address || '',
    phone: enterprise?.phone || '',
    email: enterprise?.email || '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = async () => {
    if (!form.name.trim()) return setError('Tên doanh nghiệp không được để trống');
    setSaving(true); setError('');
    try { await onSave({ ...form, name: form.name.trim() }); }
    catch (err) { setError(err.response?.data?.error || err.message); setSaving(false); }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal modal-sm animate-slide-up">
        <div className="modal-header">
          <div className="modal-title"><Building2 size={18} color="var(--accent-primary)" /> {enterprise ? 'Chỉnh sửa Doanh nghiệp' : 'Thêm Doanh nghiệp mới'}</div>
          <button className="btn btn-ghost btn-icon" onClick={onClose}>×</button>
        </div>
        <div className="modal-body">
          {error && <div style={{ color: 'var(--danger)', fontSize: '0.82rem', background: 'rgba(239,68,68,0.08)', padding: '8px 12px', borderRadius: 'var(--radius-md)', marginBottom: 12 }}>⚠ {error}</div>}
          <div className="form-grid" style={{ gap: 12 }}>
            <div className="input-group">
              <label className="input-label">Tên Doanh nghiệp <span className="required">*</span></label>
              <input className="input" value={form.name} onChange={e => set('name', e.target.value)} placeholder="VD: SG Logistics Corp" id="ent-name" />
            </div>
            <div className="input-group">
              <label className="input-label">Mô tả</label>
              <input className="input" value={form.description} onChange={e => set('description', e.target.value)} placeholder="Ngành nghề, khu vực hoạt động..." id="ent-desc" />
            </div>
            <div className="input-group">
              <label className="input-label">Địa chỉ</label>
              <input className="input" value={form.address} onChange={e => set('address', e.target.value)} placeholder="Số nhà, đường, quận, tỉnh" id="ent-address" />
            </div>
            <div className="form-grid form-grid-2">
              <div className="input-group">
                <label className="input-label">Số điện thoại</label>
                <input className="input" value={form.phone} onChange={e => set('phone', e.target.value)} placeholder="028 3740 5678" id="ent-phone" />
              </div>
              <div className="input-group">
                <label className="input-label">Email</label>
                <input type="email" className="input" value={form.email} onChange={e => set('email', e.target.value)} placeholder="info@company.vn" id="ent-email" />
              </div>
            </div>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary" onClick={handleSubmit} disabled={saving} id="save-ent-btn">
            {saving ? <><Loader size={14} /> Đang lưu...</> : <><Check size={14} /> {enterprise ? 'Cập nhật' : 'Tạo DN'}</>}
          </button>
        </div>
      </div>
    </div>
  );
}
