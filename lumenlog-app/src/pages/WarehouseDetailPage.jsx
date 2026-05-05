// src/pages/WarehouseDetailPage.jsx
import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, MapPin, Phone, User, Package, Layers, Clock, Pencil, Trash2, TrendingUp, AlertTriangle, Plus, X, Calendar, ChevronRight, CheckCircle, XCircle } from 'lucide-react';
import useAppStore from '../store/useAppStore';
import { useAuth } from '../contexts/AuthContext';
import { getWarehouseStatus, getFillPercent } from '../utils/helpers';
import { getWarehouseInventoryAPI, addWarehouseInventoryAPI, deleteWarehouseInventoryAPI, getWarehouseReservationsAPI, createWarehouseReservationAPI, updateReservationStatusAPI } from '../services/api';
import WarehouseModal from '../components/warehouse/WarehouseModal';
import './WarehouseDetailPage.css';

const STATUS_COLOR = { available: '#10B981', almost: '#F59E0B', full: '#EF4444' };
const TYPE_EMOJI = { tong_hop: '🏭', ngoai_quan: '🌐', lanh: '❄️', nguy_hiem: '⚠️' };
const RES_STATUS = { pending: { label: 'Chờ duyệt', cls: 'badge-warning' }, confirmed: { label: 'Đã duyệt', cls: 'badge-success' }, cancelled: { label: 'Đã hủy', cls: 'badge-danger' } };

export default function WarehouseDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { warehouses, orders, closeModal, updateWarehouse, deleteWarehouse } = useAppStore();
  const { canEditWarehouse, isAdmin, isEnterpriseOwner, currentUser } = useAuth();
  const [showEditModal, setShowEditModal] = useState(false);
  const [showReserveModal, setShowReserveModal] = useState(false);
  const [showAddInventory, setShowAddInventory] = useState(false);
  const [inventory, setInventory] = useState([]);
  const [reservations, setReservations] = useState([]);

  useEffect(() => { closeModal(); }, []);

  const warehouse = warehouses.find(w => w.id === id);

  useEffect(() => {
    if (!id) return;
    getWarehouseInventoryAPI(id).then(r => setInventory(r.data)).catch(() => {});
    getWarehouseReservationsAPI(id).then(r => setReservations(r.data)).catch(() => {});
  }, [id]);

  if (!warehouse) {
    return (
      <div className="page-content">
        <div className="empty-state" style={{ marginTop: 80 }}>
          <div className="empty-state-icon">📦</div>
          <div className="empty-state-title">Không tìm thấy kho</div>
          <button className="btn btn-primary" onClick={() => navigate('/warehouses')}><ArrowLeft size={15} /> Quay lại</button>
        </div>
      </div>
    );
  }

  const status = getWarehouseStatus(warehouse);
  const pct = getFillPercent(warehouse);
  const color = STATUS_COLOR[status.key];
  const available = warehouse.totalCapacity - warehouse.usedCapacity;
  const nearbyWarehouses = warehouses.filter(w => w.id !== id && w.province === warehouse.province).slice(0, 5);
  const canEdit = canEditWarehouse(warehouse);
  const perms = currentUser?.enterprisePermissions || [];
  const isDriver = perms.includes('DRIVER') && !isEnterpriseOwner && !perms.includes('MANAGE_WAREHOUSE');
  const canReserve = !isDriver;

  const handleDelete = () => { if (confirm(`Xóa kho "${warehouse.name}"?`)) { deleteWarehouse(id); navigate('/warehouses'); } };

  const handleAddInventory = async (data) => {
    const res = await addWarehouseInventoryAPI(id, data);
    setInventory(prev => [res.data, ...prev]);
    setShowAddInventory(false);
  };

  const handleDeleteInventory = async (itemId) => {
    if (!confirm('Xóa lô hàng này?')) return;
    await deleteWarehouseInventoryAPI(id, itemId);
    setInventory(prev => prev.filter(i => i.id !== itemId));
  };

  const handleReserve = async (data) => {
    const res = await createWarehouseReservationAPI(id, data);
    setReservations(prev => [res.data, ...prev]);
    setShowReserveModal(false);
  };

  const handleReservationAction = async (resId, newStatus) => {
    const res = await updateReservationStatusAPI(id, resId, newStatus);
    setReservations(prev => prev.map(r => r.id === resId ? res.data : r));
  };

  return (
    <>
    <div className="wh-detail-page animate-fade-in">
      <div className="wh-detail-nav">
        <button className="btn btn-ghost btn-sm" onClick={() => navigate('/warehouses')}><ArrowLeft size={16} /> Quay lại</button>
        {canEdit && (
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-secondary btn-sm" onClick={() => setShowEditModal(true)}><Pencil size={14} /> Chỉnh sửa</button>
            <button className="btn btn-danger btn-sm" onClick={handleDelete}><Trash2 size={14} /> Xóa kho</button>
          </div>
        )}
      </div>

      <div className="wh-detail-grid">
        {/* ═══ LEFT COLUMN ═══ */}
        <div className="wh-detail-left">
          {/* Compact Hero */}
          <div className="card wh-compact-hero">
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 16 }}>
              <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
                <div className="wh-hero-icon" style={{ background: color + '20', border: `2px solid ${color}30` }}>
                  {TYPE_EMOJI[warehouse.type] || '🏭'}
                </div>
                <div>
                  <h1 className="wh-hero-name">{warehouse.name}</h1>
                  <div className="wh-hero-meta">
                    <MapPin size={13} color="var(--text-muted)" />
                    <span>{warehouse.fullAddress || `${warehouse.district}, ${warehouse.province}`}</span>
                  </div>
                </div>
              </div>
              <span className={`badge badge-${status.color}`} style={{ fontSize: '0.82rem', padding: '5px 12px' }}>
                <span className="badge-dot" /> {status.label}
              </span>
            </div>

            {/* Fill Progress */}
            <div className="wh-fill-section">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Mức độ lấp đầy</span>
                <span style={{ fontSize: '1.1rem', fontWeight: 800, color, fontFamily: 'var(--font-heading)' }}>{pct}%</span>
              </div>
              <div className="progress-bar" style={{ height: 10, borderRadius: 5 }}>
                <div className={`progress-fill ${status.key === 'full' ? 'danger' : status.key === 'almost' ? 'warning' : 'success'}`}
                  style={{ width: `${Math.min(pct, 100)}%`, borderRadius: 5 }} />
              </div>
            </div>

            {/* Capacity Stats */}
            <div className="wh-cap-stats">
              <div className="wh-cap-stat">
                <div className="wh-cap-stat-val" style={{ color }}>{warehouse.usedCapacity.toLocaleString()}</div>
                <div className="wh-cap-stat-unit">{warehouse.capacityUnit}</div>
                <div className="wh-cap-stat-label">Đã sử dụng</div>
              </div>
              <div className="wh-cap-stat">
                <div className="wh-cap-stat-val" style={{ color: 'var(--success)' }}>{available.toLocaleString()}</div>
                <div className="wh-cap-stat-unit">{warehouse.capacityUnit}</div>
                <div className="wh-cap-stat-label">Còn trống</div>
              </div>
              <div className="wh-cap-stat">
                <div className="wh-cap-stat-val">{warehouse.totalCapacity.toLocaleString()}</div>
                <div className="wh-cap-stat-unit">{warehouse.capacityUnit}</div>
                <div className="wh-cap-stat-label">Tổng sức chứa</div>
              </div>
            </div>
          </div>

          {/* Info Grid */}
          <div className="card">
            <div className="wh-info-grid">
              {[
                { icon: '🏭', label: 'Loại kho', value: warehouse.typeLabel },
                { icon: '📐', label: 'Diện tích', value: warehouse.area ? `${warehouse.area.toLocaleString()} m²` : '—' },
                { icon: '🏗️', label: 'Số tầng', value: warehouse.floors ? `${warehouse.floors} tầng` : '—' },
                { icon: '👤', label: 'Quản lý kho', value: warehouse.manager || '—' },
                { icon: '📞', label: 'Hotline', value: warehouse.hotline || '—' },
                { icon: '📍', label: 'Tỉnh / Thành', value: warehouse.province || '—' },
              ].map(item => (
                <div key={item.label} className="wh-info-item-v2">
                  <span className="wh-info-emoji">{item.icon}</span>
                  <div>
                    <div className="wh-info-label">{item.label}</div>
                    <div className="wh-info-value">{item.value}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Action Buttons */}
          <div style={{ display: 'flex', gap: 10 }}>
            {canReserve && (
              <button className="btn btn-primary" onClick={() => setShowReserveModal(true)} id="reserve-btn" style={{ flex: 1 }}>
                📦 Đặt chỗ lưu kho
              </button>
            )}
            {warehouse.hotline && (
              <a href={`tel:${warehouse.hotline}`} className="btn btn-secondary" style={{ flex: 0 }}>📞 Liên hệ</a>
            )}
          </div>

          {/* Reservations */}
          {reservations.length > 0 && (
            <div className="card">
              <div className="card-header">
                <div className="card-title"><Clock size={16} /> Đặt chỗ ({reservations.length})</div>
              </div>
              <div className="wh-reservation-list">
                {reservations.map(r => (
                  <div key={r.id} className="wh-res-item">
                    <div className="wh-res-info">
                      <div className="wh-res-qty">{r.quantity} {r.unit}</div>
                      <div className="wh-res-meta">
                        {r.createdByName || 'N/A'}{r.enterpriseName ? ` — ${r.enterpriseName}` : ''}
                        {r.entryDate && <span> · 📅 {new Date(r.entryDate).toLocaleDateString('vi-VN')}</span>}
                      </div>
                      {r.notes && <div className="wh-res-notes">{r.notes}</div>}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span className={`badge badge-sm ${RES_STATUS[r.status]?.cls}`}>{RES_STATUS[r.status]?.label}</span>
                      {r.status === 'pending' && canEdit && (
                        <>
                          <button className="btn btn-success btn-xs" onClick={() => handleReservationAction(r.id, 'confirmed')} title="Duyệt"><CheckCircle size={14} /></button>
                          <button className="btn btn-danger btn-xs" onClick={() => handleReservationAction(r.id, 'cancelled')} title="Từ chối"><XCircle size={14} /></button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ═══ RIGHT COLUMN ═══ */}
        <div className="wh-detail-right">
          {/* Inventory */}
          <div className="card">
            <div className="card-header">
              <div className="card-title">📦 Hàng hóa đang lưu kho</div>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <span className="badge badge-accent badge-sm">{inventory.length} lô hàng</span>
                {canEdit && <button className="btn btn-ghost btn-sm" onClick={() => setShowAddInventory(true)}><Plus size={14} /></button>}
              </div>
            </div>
            {inventory.length === 0 ? (
              <div style={{ padding: '20px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>Chưa có hàng hóa lưu kho</div>
            ) : (
              <div className="wh-inventory-list">
                {inventory.map(item => (
                  <div key={item.id} className="wh-inv-item">
                    <div className="wh-inv-info">
                      <div className="wh-inv-name">{item.cargoName}</div>
                      <div className="wh-inv-company">{item.companyName || 'N/A'}</div>
                      {item.storedDate && (
                        <div className="wh-inv-date">
                          ⏱ {new Date(item.storedDate).toLocaleDateString('vi-VN')}
                          {item.expectedOutDate && ` → ${new Date(item.expectedOutDate).toLocaleDateString('vi-VN')}`}
                        </div>
                      )}
                    </div>
                    <div className="wh-inv-qty">
                      <span className="wh-inv-qty-val">{item.quantity}</span>
                      <span className="wh-inv-qty-unit">{item.unit}</span>
                    </div>
                    {canEdit && (
                      <button className="btn btn-ghost btn-xs" onClick={() => handleDeleteInventory(item.id)} title="Xóa"><Trash2 size={12} /></button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Nearby Warehouses */}
          <div className="card">
            <div className="card-header">
              <div className="card-title">🏭 Kho cùng khu vực</div>
            </div>
            {nearbyWarehouses.length === 0 ? (
              <div style={{ padding: '20px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>Không có kho nào cùng khu vực</div>
            ) : (
              <div className="wh-nearby-list">
                {nearbyWarehouses.map(w => {
                  const wp = getFillPercent(w);
                  const ws = getWarehouseStatus(w);
                  return (
                    <div key={w.id} className="wh-nearby-item" onClick={() => navigate(`/warehouses/${w.id}`)}>
                      <div className="wh-nearby-info">
                        <div className="wh-nearby-name">{w.name}</div>
                        <div className="wh-nearby-fill" style={{ color: STATUS_COLOR[ws.key] }}>{wp}% đầy</div>
                      </div>
                      <ChevronRight size={16} color="var(--text-muted)" />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>

    {showEditModal && warehouse && (
      <WarehouseModal warehouse={warehouse} onClose={() => setShowEditModal(false)}
        onSave={async (data) => { await updateWarehouse(id, data); setShowEditModal(false); }} />
    )}

    {showReserveModal && <ReserveModal warehouse={warehouse} onClose={() => setShowReserveModal(false)} onSave={handleReserve} />}
    {showAddInventory && <AddInventoryModal onClose={() => setShowAddInventory(false)} onSave={handleAddInventory} />}
    </>
  );
}

/* ═══ Reserve Modal ═══ */
function ReserveModal({ warehouse, onClose, onSave }) {
  const available = warehouse.totalCapacity - warehouse.usedCapacity;
  const [form, setForm] = useState({ quantity: '', entryDate: '', notes: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const handleSave = async () => {
    const qty = parseInt(form.quantity);
    if (!qty || qty <= 0) return setError('Số lượng không hợp lệ');
    if (qty > available) return setError(`Kho chỉ còn ${available} ${warehouse.capacityUnit} trống`);
    setSaving(true); setError('');
    try { await onSave({ quantity: qty, unit: warehouse.capacityUnit, entryDate: form.entryDate || null, notes: form.notes.trim() || null }); }
    catch (e) { setError(e.response?.data?.error || e.message); setSaving(false); }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal modal-sm animate-slide-up">
        <div className="modal-header">
          <div className="modal-title"><CheckCircle size={18} color="var(--success)" /> Đặt chỗ lưu kho</div>
          <button className="btn btn-ghost btn-icon" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="modal-body">
          <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 12 }}>Kho: <strong style={{ color: 'var(--text-primary)' }}>{warehouse.name}</strong></div>
          <div className="wh-reserve-available">
            <span>Chỗ trống hiện tại:</span>
            <span className="wh-reserve-avail-val">{available.toLocaleString()} {warehouse.capacityUnit}</span>
          </div>
          {error && <div style={{ color: 'var(--danger)', fontSize: '0.8rem', background: 'rgba(239,68,68,0.08)', padding: '6px 10px', borderRadius: 6, marginBottom: 10 }}>⚠ {error}</div>}
          <div className="form-grid" style={{ gap: 12 }}>
            <div className="input-group">
              <label className="input-label">Số lượng {warehouse.capacityUnit} cần đặt</label>
              <input type="number" className="input" value={form.quantity} onChange={e => set('quantity', e.target.value)} placeholder={`VD: 100`} min="1" max={available} id="reserve-qty" />
            </div>
            <div className="input-group">
              <label className="input-label">Ngày nhập kho</label>
              <input type="date" className="input" value={form.entryDate} onChange={e => set('entryDate', e.target.value)} id="reserve-date" />
            </div>
            <div className="input-group">
              <label className="input-label">Ghi chú</label>
              <textarea className="input" value={form.notes} onChange={e => set('notes', e.target.value)} rows={3} placeholder="Loại hàng, yêu cầu đặc biệt..." id="reserve-notes" />
            </div>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-primary" onClick={handleSave} disabled={saving} id="confirm-reserve" style={{ flex: 1 }}>
            {saving ? 'Đang xử lý...' : '✅ Xác nhận đặt chỗ'}
          </button>
          <button className="btn btn-secondary" onClick={onClose}>Hủy</button>
        </div>
      </div>
    </div>
  );
}

/* ═══ Add Inventory Modal ═══ */
function AddInventoryModal({ onClose, onSave }) {
  const [form, setForm] = useState({ cargoName: '', companyName: '', quantity: '', unit: 'pallet', storedDate: '', expectedOutDate: '', notes: '' });
  const [saving, setSaving] = useState(false);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const handleSave = async () => {
    if (!form.cargoName.trim()) return alert('Nhập tên hàng hóa');
    if (!form.quantity || parseInt(form.quantity) <= 0) return alert('Số lượng không hợp lệ');
    setSaving(true);
    try { await onSave({ ...form, quantity: parseInt(form.quantity) }); }
    catch { setSaving(false); }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal animate-slide-up" style={{ maxWidth: 480 }}>
        <div className="modal-header">
          <div className="modal-title"><Plus size={18} color="var(--accent-primary)" /> Thêm hàng lưu kho</div>
          <button className="btn btn-ghost btn-icon" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="modal-body">
          <div className="form-grid" style={{ gap: 12 }}>
            <div className="form-grid form-grid-2">
              <div className="input-group">
                <label className="input-label">Tên hàng hóa <span className="required">*</span></label>
                <input className="input" value={form.cargoName} onChange={e => set('cargoName', e.target.value)} placeholder="VD: Linh kiện điện tử" />
              </div>
              <div className="input-group">
                <label className="input-label">Công ty / Đối tác</label>
                <input className="input" value={form.companyName} onChange={e => set('companyName', e.target.value)} placeholder="VD: Phú Thịnh Co." />
              </div>
            </div>
            <div className="form-grid form-grid-2">
              <div className="input-group">
                <label className="input-label">Số lượng <span className="required">*</span></label>
                <input type="number" className="input" value={form.quantity} onChange={e => set('quantity', e.target.value)} placeholder="240" min="1" />
              </div>
              <div className="input-group">
                <label className="input-label">Đơn vị</label>
                <select className="input" value={form.unit} onChange={e => set('unit', e.target.value)}>
                  <option value="pallet">Pallet</option><option value="thùng">Thùng</option><option value="tấn">Tấn</option><option value="m³">m³</option>
                </select>
              </div>
            </div>
            <div className="form-grid form-grid-2">
              <div className="input-group">
                <label className="input-label">Ngày nhập kho</label>
                <input type="date" className="input" value={form.storedDate} onChange={e => set('storedDate', e.target.value)} />
              </div>
              <div className="input-group">
                <label className="input-label">Dự kiến xuất</label>
                <input type="date" className="input" value={form.expectedOutDate} onChange={e => set('expectedOutDate', e.target.value)} />
              </div>
            </div>
            <div className="input-group">
              <label className="input-label">Ghi chú</label>
              <textarea className="input" value={form.notes} onChange={e => set('notes', e.target.value)} rows={2} placeholder="Điều kiện bảo quản..." />
            </div>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary" onClick={handleSave} disabled={saving}>{saving ? '...' : <><Plus size={14} /> Thêm</>}</button>
        </div>
      </div>
    </div>
  );
}
