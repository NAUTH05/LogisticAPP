// src/pages/TransportPage.jsx
import { useState, useEffect } from 'react';
import { Plus, Truck, Package, Pencil, Trash2, Eye, Fuel, Calendar, Gauge, DollarSign, X, Search } from 'lucide-react';
import { getEnterprisesAPI } from '../services/api';
import useAppStore from '../store/useAppStore';
import { useAuth } from '../contexts/AuthContext';
import './TransportPage.css';

const VEHICLE_CLASSES = [
  { key: 'truck_light', label: 'Xe tải nhẹ', desc: '< 2 tấn', icon: '🚛', defaultCap: 1.5, defaultVol: 8, hasBody: true },
  { key: 'truck_medium', label: 'Xe tải trung', desc: '2-5 tấn', icon: '🚚', defaultCap: 3.5, defaultVol: 18, hasBody: true },
  { key: 'truck_heavy', label: 'Xe tải nặng', desc: '5-10 tấn', icon: '🚛', defaultCap: 8, defaultVol: 35, hasBody: true },
  { key: 'truck_super_heavy', label: 'Xe tải siêu nặng', desc: '> 10 tấn', icon: '🏋️', defaultCap: 15, defaultVol: 50, hasBody: true },
  { key: 'tractor', label: 'Đầu kéo', desc: 'Kéo container/rơ-mooc', icon: '🔗', defaultCap: 30, defaultVol: 0, hasBody: false },
  { key: 'refrigerated', label: 'Xe đông lạnh', desc: 'Có hệ thống lạnh', icon: '❄️', defaultCap: 5, defaultVol: 20, hasBody: true },
  { key: 'crane', label: 'Xe cẩu', desc: 'Chuyên dụng', icon: '🏗️', defaultCap: 10, defaultVol: 0, hasBody: false },
  { key: 'dump_truck', label: 'Xe ben', desc: 'VLXD / đất đá', icon: '⛏️', defaultCap: 12, defaultVol: 8, hasBody: false },
];

const BODY_TYPES = [
  { key: 'enclosed', label: 'Thùng kín', icon: '📦' },
  { key: 'canvas', label: 'Mui bạt', icon: '🎪' },
  { key: 'open', label: 'Thùng lửng', icon: '📭' },
];

const STATUS_CONFIG = {
  available: { label: 'Sẵn sàng', badgeClass: 'badge-success', color: 'var(--success)' },
  busy: { label: 'Đang chạy', badgeClass: 'badge-warning', color: 'var(--warning)' },
  maintenance: { label: 'Bảo dưỡng', badgeClass: 'badge-danger', color: 'var(--danger)' },
};

const getClassObj = (cls) => VEHICLE_CLASSES.find(c => c.key === cls);
const getClassLabel = (cls) => getClassObj(cls)?.label || cls;
const getClassIcon = (cls) => getClassObj(cls)?.icon || '🚚';
const getBodyLabel = (bt) => BODY_TYPES.find(b => b.key === bt)?.label || '';
const getBodyIcon = (bt) => BODY_TYPES.find(b => b.key === bt)?.icon || '';

export default function TransportPage() {
  const { vehicles, addVehicle, editVehicle, updateVehicle, deleteVehicle } = useAppStore();
  const { isAdmin, isEnterpriseOwner, currentUser } = useAuth();
  const canManage = isAdmin || isEnterpriseOwner;

  const [showModal, setShowModal] = useState(null); // null | 'add' | vehicle object (edit)
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [detailVehicle, setDetailVehicle] = useState(null);

  let filtered = statusFilter === 'all' ? vehicles : vehicles.filter(v => v.status === statusFilter);
  if (search) {
    const q = search.toLowerCase();
    filtered = filtered.filter(v =>
      v.plateNumber?.toLowerCase().includes(q) ||
      getClassLabel(v.vehicleClass)?.toLowerCase().includes(q) ||
      v.driverName?.toLowerCase().includes(q)
    );
  }

  const stats = {
    total: vehicles.length,
    available: vehicles.filter(v => v.status === 'available').length,
    busy: vehicles.filter(v => v.status === 'busy').length,
    maintenance: vehicles.filter(v => v.status === 'maintenance').length,
  };

  const canEditVehicle = (v) => {
    if (isAdmin) return true;
    return isEnterpriseOwner && v.enterpriseId === currentUser?.enterpriseId;
  };

  return (
    <div className="transport-page animate-fade-in">
      <div className="page-header">
        <div className="page-header-left">
          <div className="page-title"><Truck size={20} color="var(--accent-primary)" /> Quản lý Vận tải</div>
          <div className="page-subtitle">Quản lý đội xe và phương tiện vận chuyển</div>
        </div>
        <div className="page-header-actions">
          <div className="search-bar">
            <span className="search-bar-icon"><Search size={15} /></span>
            <input className="input" placeholder="Tìm biển số, loại xe..." value={search} onChange={e => setSearch(e.target.value)} id="vehicle-search" />
          </div>
          {canManage && (
            <button className="btn btn-primary btn-sm" onClick={() => setShowModal('add')} id="add-vehicle-btn">
              <Plus size={15} /> Thêm xe
            </button>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', marginBottom: 24 }}>
        {[
          { label: 'Tổng xe', value: stats.total, icon: '🚚', color: 'var(--accent-primary)' },
          { label: 'Sẵn sàng', value: stats.available, icon: '✅', color: 'var(--success)' },
          { label: 'Đang chạy', value: stats.busy, icon: '🟠', color: 'var(--warning)' },
          { label: 'Bảo dưỡng', value: stats.maintenance, icon: '🔧', color: 'var(--danger)' },
        ].map(s => (
          <div key={s.label} className="stat-card">
            <div className="stat-icon" style={{ background: s.color + '20', fontSize: '1.2rem' }}>{s.icon}</div>
            <div className="stat-value" style={{ color: s.color }}>{s.value}</div>
            <div className="stat-label">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Filter */}
      <div className="filter-row">
        {[
          { key: 'all', label: 'Tất cả', count: stats.total },
          { key: 'available', label: 'Sẵn sàng', count: stats.available },
          { key: 'busy', label: 'Đang chạy', count: stats.busy },
          { key: 'maintenance', label: 'Bảo dưỡng', count: stats.maintenance },
        ].map(opt => (
          <button
            key={opt.key}
            className={`filter-btn ${statusFilter === opt.key ? 'active' : ''}`}
            onClick={() => setStatusFilter(opt.key)}
          >
            {opt.label} ({opt.count})
          </button>
        ))}
      </div>

      {/* Vehicles Grid */}
      <div className="vehicles-grid">
        {filtered.map(vehicle => {
          const status = STATUS_CONFIG[vehicle.status];
          return (
            <div key={vehicle.id} className="vehicle-card" onClick={() => setDetailVehicle(vehicle)}>
              <div className="vehicle-card-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: '1.3rem' }}>{getClassIcon(vehicle.vehicleClass)}</span>
                  <div className="vehicle-plate">{vehicle.plateNumber}</div>
                </div>
                <span className={`badge ${status.badgeClass}`}>
                  <span className="badge-dot" /> {status.label}
                </span>
              </div>

              <div className="vehicle-class-label">
                {getClassLabel(vehicle.vehicleClass)}
                {vehicle.bodyType && (
                  <span className="vehicle-body-tag">{getBodyIcon(vehicle.bodyType)} {getBodyLabel(vehicle.bodyType)}</span>
                )}
                {vehicle.isReefer && (
                  <span className="vehicle-reefer-tag">❄️ Đông lạnh</span>
                )}
              </div>
              {vehicle.enterpriseName && (
                <div className="vehicle-enterprise-row">
                  🏢 <span>{vehicle.enterpriseName}</span>
                  {vehicle.shared && (
                    <span style={{ marginLeft: 6, fontSize: '0.65rem', background: 'rgba(56,189,248,0.15)', color: '#38BDF8', padding: '1px 6px', borderRadius: 4, fontWeight: 600 }}>🔗 Chia sẻ</span>
                  )}
                </div>
              )}

              <div className="vehicle-specs">
                <div className="vehicle-spec">
                  <Gauge size={13} color="var(--text-muted)" />
                  <span>{vehicle.capacity} tấn</span>
                </div>
                <div className="vehicle-spec">
                  <Package size={13} color="var(--text-muted)" />
                  <span>{vehicle.maxVolume} m³</span>
                </div>
                {vehicle.fuelConsumption && (
                  <div className="vehicle-spec">
                    <Fuel size={13} color="var(--text-muted)" />
                    <span>{vehicle.fuelConsumption} L/100km</span>
                  </div>
                )}
              </div>

              {vehicle.driverName && (
                <div className="vehicle-driver-row">
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Tài xế:</span>
                  <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-primary)' }}>{vehicle.driverName}</span>
                </div>
              )}

              {vehicle.manufactureYear && (
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4, marginBottom: 8 }}>
                  <Calendar size={11} /> Năm SX: {vehicle.manufactureYear}
                </div>
              )}

              <div className="vehicle-actions" onClick={e => e.stopPropagation()}>
                {vehicle.status !== 'maintenance' ? (
                  <button
                    className={`btn btn-sm ${vehicle.status === 'available' ? 'btn-warning' : 'btn-success'}`}
                    style={{ flex: 1 }}
                    onClick={() => updateVehicle(vehicle.id, {
                      status: vehicle.status === 'available' ? 'busy' : 'available'
                    })}
                    id={`toggle-status-${vehicle.id}`}
                  >
                    {vehicle.status === 'available' ? '🟠 Đang chạy' : '✅ Rảnh'}
                  </button>
                ) : (
                  <button
                    className="btn btn-success btn-sm"
                    style={{ flex: 1 }}
                    onClick={() => updateVehicle(vehicle.id, { status: 'available' })}
                    id={`repair-done-${vehicle.id}`}
                  >
                    ✅ Hoàn tất sửa chữa
                  </button>
                )}
                {canEditVehicle(vehicle) && (
                  <>
                    <button
                      className="btn btn-sm btn-ghost btn-icon"
                      title="Chỉnh sửa"
                      onClick={() => setShowModal(vehicle)}
                      id={`edit-${vehicle.id}`}
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      className="btn btn-sm btn-danger btn-icon"
                      title="Xóa xe"
                      onClick={() => { if (confirm(`Xóa xe ${vehicle.plateNumber}?`)) deleteVehicle(vehicle.id); }}
                      id={`delete-${vehicle.id}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </>
                )}
                <button
                  className={`btn btn-sm btn-icon ${vehicle.status === 'maintenance' ? 'btn-warning' : 'btn-ghost'}`}
                  title={vehicle.status === 'maintenance' ? 'Đang bảo dưỡng' : 'Đưa vào bảo dưỡng'}
                  onClick={() => {
                    if (vehicle.status === 'maintenance') return;
                    if (confirm(`Đưa xe ${vehicle.plateNumber} vào bảo dưỡng?`)) {
                      updateVehicle(vehicle.id, { status: 'maintenance' });
                    }
                  }}
                  id={`maintenance-${vehicle.id}`}
                >
                  🔧
                </button>
              </div>
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="empty-state" style={{ gridColumn: '1 / -1' }}>
            <div className="empty-state-icon"><Truck size={28} /></div>
            <div className="empty-state-title">Không có xe nào</div>
            <div className="empty-state-desc">Thêm phương tiện để quản lý đội xe của doanh nghiệp</div>
            {canManage && (
              <button className="btn btn-primary" onClick={() => setShowModal('add')}>
                <Plus size={15} /> Thêm xe
              </button>
            )}
          </div>
        )}
      </div>

      {/* Add/Edit Vehicle Modal */}
      {showModal && (
        <VehicleFormModal
          vehicle={showModal === 'add' ? null : showModal}
          onClose={() => setShowModal(null)}
          onSave={async (data) => {
            if (showModal === 'add') {
              await addVehicle(data);
            } else {
              await editVehicle(showModal.id, data);
            }
            setShowModal(null);
          }}
          currentUser={currentUser}
          isAdmin={isAdmin}
        />
      )}

      {/* Vehicle Detail Modal */}
      {detailVehicle && (
        <VehicleDetailModal vehicle={detailVehicle} onClose={() => setDetailVehicle(null)} />
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   Vehicle Form Modal (Add / Edit)
   ═══════════════════════════════════════════════════ */
function VehicleFormModal({ vehicle, onClose, onSave, currentUser, isAdmin }) {
  const isEdit = !!vehicle;
  const [form, setForm] = useState({
    plateNumber: vehicle?.plateNumber || '',
    type: vehicle?.type || 'xe_tai_trung',
    typeLabel: vehicle?.typeLabel || '',
    vehicleClass: vehicle?.vehicleClass || 'truck_medium',
    bodyType: vehicle?.bodyType || '',
    isReefer: vehicle?.isReefer || false,
    capacity: vehicle?.capacity?.toString() || '',
    maxVolume: vehicle?.maxVolume?.toString() || '',
    manufactureYear: vehicle?.manufactureYear?.toString() || '',
    fuelConsumption: vehicle?.fuelConsumption?.toString() || '',
    operatingCost: vehicle?.operatingCost?.toString() || '',
    shared: vehicle?.shared || false,
    allowedEnterprises: vehicle?.allowedEnterprises || [],
    shareMode: vehicle?.shareMode || 'vehicle_only',
  });
  const [enterprises, setEnterprises] = useState([]);

  // Load enterprise list for sharing picker
  useEffect(() => {
    if (isAdmin || (currentUser?.enterprisePermissions || []).includes('ENTERPRISE_OWNER')) {
      getEnterprisesAPI().then(r => setEnterprises(r.data || [])).catch(() => {});
    }
  }, []);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const handleClassChange = (cls) => {
    const c = VEHICLE_CLASSES.find(x => x.key === cls);
    set('vehicleClass', cls);
    set('type', cls);
    set('typeLabel', c?.label || cls);
    if (!form.capacity) set('capacity', c?.defaultCap?.toString() || '');
    if (!form.maxVolume) set('maxVolume', c?.defaultVol?.toString() || '');
    // Reset bodyType if class doesn't support it
    if (!c?.hasBody) set('bodyType', '');
    // Auto-set isReefer for refrigerated class
    if (cls === 'refrigerated') set('isReefer', true);
  };

  const handleSave = () => {
    if (!form.plateNumber.trim()) return alert('Vui lòng nhập biển số xe');
    onSave({
      ...form,
      bodyType: form.bodyType || null,
      capacity: parseFloat(form.capacity) || 0,
      maxVolume: parseFloat(form.maxVolume) || 0,
      manufactureYear: form.manufactureYear ? parseInt(form.manufactureYear) : null,
      fuelConsumption: form.fuelConsumption ? parseFloat(form.fuelConsumption) : null,
      operatingCost: form.operatingCost ? parseFloat(form.operatingCost) : null,
      shared: form.shared,
      allowedEnterprises: form.allowedEnterprises,
      shareMode: form.shareMode,
      enterpriseId: isAdmin ? (vehicle?.enterpriseId || null) : currentUser?.enterpriseId,
    });
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal animate-slide-up" style={{ maxWidth: 560 }}>
        <div className="modal-header">
          <div className="modal-title">
            <Truck size={18} color="var(--accent-primary)" />
            {isEdit ? `Chỉnh sửa — ${vehicle.plateNumber}` : 'Thêm phương tiện mới'}
          </div>
          <button className="btn btn-ghost btn-icon" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="modal-body">
          <div className="form-grid" style={{ gap: 14 }}>
            {/* Biển số */}
            <div className="input-group">
              <label className="input-label">Biển số xe <span className="required">*</span></label>
              <input className="input" value={form.plateNumber} onChange={e => set('plateNumber', e.target.value)}
                placeholder="51C-123.45" id="vehicle-plate" disabled={isEdit} />
            </div>

            {/* Loại xe */}
            <div className="input-group">
              <label className="input-label">Loại xe</label>
              <div className="vehicle-class-grid">
                {VEHICLE_CLASSES.map(c => (
                  <button
                    key={c.key}
                    type="button"
                    className={`vehicle-class-btn ${form.vehicleClass === c.key ? 'active' : ''}`}
                    onClick={() => handleClassChange(c.key)}
                  >
                    <span style={{ fontSize: '1.1rem' }}>{c.icon}</span>
                    <span className="vcb-label">{c.label}</span>
                    <span className="vcb-desc">{c.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Tải trọng & Thể tích */}
            <div className="form-grid form-grid-2">
              <div className="input-group">
                <label className="input-label">Tải trọng (tấn) <span className="required">*</span></label>
                <input type="number" className="input" value={form.capacity} onChange={e => set('capacity', e.target.value)}
                  placeholder="5" step="0.5" id="vehicle-capacity" />
              </div>
              <div className="input-group">
                <label className="input-label">Thể tích (m³) <span className="required">*</span></label>
                <input type="number" className="input" value={form.maxVolume} onChange={e => set('maxVolume', e.target.value)}
                  placeholder="20" id="vehicle-volume" />
              </div>
            </div>

            {/* Body Type — only for truck classes */}
            {getClassObj(form.vehicleClass)?.hasBody && (
              <div className="input-group">
                <label className="input-label">Loại thùng xe</label>
                <div className="body-type-grid">
                  {BODY_TYPES.map(b => (
                    <button key={b.key} type="button"
                      className={`body-type-btn ${form.bodyType === b.key ? 'active' : ''}`}
                      onClick={() => set('bodyType', form.bodyType === b.key ? '' : b.key)}
                    >
                      <span>{b.icon}</span> {b.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Reefer toggle — for tractor or any truck */}
            {(form.vehicleClass === 'tractor' || form.vehicleClass !== 'refrigerated') && (
              <div className="input-group">
                <label className="reefer-toggle">
                  <input type="checkbox" checked={form.isReefer} onChange={e => set('isReefer', e.target.checked)} />
                  <span className="reefer-toggle-label">❄️ Có khả năng đông lạnh / vận chuyển hàng lạnh</span>
                </label>
              </div>
            )}

            {/* Năm SX & Nhiên liệu */}
            <div className="form-section">
              <div className="form-section-title"><Fuel size={13} /> Thông tin bổ sung</div>
              <div className="form-grid form-grid-3">
                <div className="input-group">
                  <label className="input-label">Năm SX</label>
                  <input type="number" className="input" value={form.manufactureYear} onChange={e => set('manufactureYear', e.target.value)}
                    placeholder="2022" min="2000" max="2030" id="vehicle-year" />
                </div>
                <div className="input-group">
                  <label className="input-label">Tiêu hao (L/100km)</label>
                  <input type="number" className="input" value={form.fuelConsumption} onChange={e => set('fuelConsumption', e.target.value)}
                    placeholder="12.5" step="0.1" id="vehicle-fuel" />
                </div>
                <div className="input-group">
                  <label className="input-label">Chi phí (VNĐ/km)</label>
                  <input type="number" className="input" value={form.operatingCost} onChange={e => set('operatingCost', e.target.value)}
                    placeholder="5000" step="100" id="vehicle-cost" />
                </div>
              </div>
            </div>

            {/* Chia sẻ xe — chỉ ENTERPRISE_OWNER hoặc ADMIN */}
            {(isAdmin || (currentUser?.enterprisePermissions || []).includes('ENTERPRISE_OWNER')) && (
              <div className="form-section">
                <div className="form-section-title">🤝 Chia sẻ xe liên DN</div>
                <div className="input-group">
                  <label className="reefer-toggle">
                    <input type="checkbox" checked={form.shared} onChange={e => set('shared', e.target.checked)} />
                    <span className="reefer-toggle-label">Cho phép DN khác sử dụng xe này</span>
                  </label>
                </div>
                {form.shared && (
                  <>
                    <div className="input-group" style={{ marginTop: 8 }}>
                      <label className="input-label">Chế độ chia sẻ</label>
                      <select className="input" value={form.shareMode} onChange={e => set('shareMode', e.target.value)} id="share-mode">
                        <option value="vehicle_only">🚛 Chỉ xe (DN nhận tự gán tài xế)</option>
                        <option value="vehicle_with_driver">🚛👤 Xe + Tài xế (combo)</option>
                      </select>
                    </div>
                    <div className="input-group" style={{ marginTop: 8 }}>
                      <label className="input-label">DN được phép sử dụng</label>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                        {enterprises.filter(e => e.id !== currentUser?.enterpriseId).map(ent => (
                          <label key={ent.id} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', color: 'var(--text-secondary)', cursor: 'pointer' }}>
                            <input type="checkbox"
                              checked={form.allowedEnterprises.includes(ent.id)}
                              onChange={e => {
                                if (e.target.checked) set('allowedEnterprises', [...form.allowedEnterprises, ent.id]);
                                else set('allowedEnterprises', form.allowedEnterprises.filter(x => x !== ent.id));
                              }} />
                            🏢 {ent.name}
                          </label>
                        ))}
                        {enterprises.filter(e => e.id !== currentUser?.enterpriseId).length === 0 && (
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Không có DN khác</div>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary" onClick={handleSave} id="save-vehicle-btn">
            {isEdit ? <><Pencil size={14} /> Cập nhật</> : <><Plus size={15} /> Thêm xe</>}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   Vehicle Detail Modal
   ═══════════════════════════════════════════════════ */
function VehicleDetailModal({ vehicle, onClose }) {
  const v = vehicle;
  const status = STATUS_CONFIG[v.status];

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal modal-sm animate-slide-up">
        <div className="modal-header">
          <div className="modal-title">
            <span style={{ fontSize: '1.2rem' }}>{getClassIcon(v.vehicleClass)}</span>
            {v.plateNumber}
          </div>
          <button className="btn btn-ghost btn-icon" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="modal-body">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>{getClassLabel(v.vehicleClass)}</span>
            <span className={`badge ${status.badgeClass}`}><span className="badge-dot" /> {status.label}</span>
          </div>

          <div className="vehicle-detail-grid">
            <div className="vd-item"><Gauge size={14} /><span>Tải trọng</span><strong>{v.capacity} tấn</strong></div>
            <div className="vd-item"><Package size={14} /><span>Thể tích</span><strong>{v.maxVolume} m³</strong></div>
            {v.manufactureYear && <div className="vd-item"><Calendar size={14} /><span>Năm SX</span><strong>{v.manufactureYear}</strong></div>}
            {v.fuelConsumption && <div className="vd-item"><Fuel size={14} /><span>Tiêu hao</span><strong>{v.fuelConsumption} L/100km</strong></div>}
            {v.operatingCost && <div className="vd-item"><DollarSign size={14} /><span>Chi phí</span><strong>{v.operatingCost?.toLocaleString('vi-VN')} ₫/km</strong></div>}
            {v.driverName && <div className="vd-item"><Eye size={14} /><span>Tài xế</span><strong>{v.driverName}</strong></div>}
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Đóng</button>
        </div>
      </div>
    </div>
  );
}
