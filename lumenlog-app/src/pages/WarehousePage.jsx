// src/pages/WarehousePage.jsx
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Grid3X3, List, Package, MapPin, Phone, User, Eye, Pencil, Trash2, ChevronUp, ChevronDown, X } from 'lucide-react';
import useAppStore from '../store/useAppStore';
import { useAuth } from '../contexts/AuthContext';
import { getWarehouseStatus, getFillPercent } from '../utils/helpers';
import WarehouseModal from '../components/warehouse/WarehouseModal';
import './WarehousePage.css';

const STATUS_COLOR = { available: '#10B981', almost: '#F59E0B', full: '#EF4444' };
const WAREHOUSE_TYPES = [
  { key: 'tong_hop', label: 'Kho tổng hợp', emoji: '🏭' },
  { key: 'ngoai_quan', label: 'Kho ngoại quan', emoji: '🌐' },
  { key: 'lanh', label: 'Kho lạnh', emoji: '❄️' },
  { key: 'nguy_hiem', label: 'Hàng nguy hiểm', emoji: '⚠️' },
];
const TYPE_EMOJI = Object.fromEntries(WAREHOUSE_TYPES.map(t => [t.key, t.emoji]));

export default function WarehousePage() {
  const {
    warehouses, warehouseFilter, setWarehouseFilter,
    warehouseSearch, setWarehouseSearch,
    warehouseView, setWarehouseView,
    getFilteredWarehouses, openModal, modalState, closeModal,
    addWarehouse, updateWarehouse, deleteWarehouse,
  } = useAppStore();
  const navigate = useNavigate();
  const { isAdmin, hasPermission, currentUser, isEnterpriseOwner } = useAuth();
  // Per-warehouse edit check: ADMIN can edit all, others only their own enterprise's warehouses
  const canEditWarehouse = (wh) => {
    if (isAdmin) return true;
    if (!isEnterpriseOwner && !hasPermission('CREATE_ORDER')) return false;
    // Only edit warehouses of your own enterprise
    return wh.enterpriseId === currentUser?.enterpriseId;
  };
  const canAddWarehouse = isAdmin || isEnterpriseOwner || hasPermission('CREATE_ORDER');

  const [selectedType, setSelectedType] = useState('all');
  const [selectedProvince, setSelectedProvince] = useState('all');
  const [sortKey, setSortKey] = useState('name');
  const [sortDir, setSortDir] = useState('asc');

  const provinces = ['all', ...new Set(warehouses.map(w => w.province))];

  let filtered = getFilteredWarehouses();

  if (selectedType !== 'all') filtered = filtered.filter(w => w.type === selectedType);
  if (selectedProvince !== 'all') filtered = filtered.filter(w => w.province === selectedProvince);

  filtered = [...filtered].sort((a, b) => {
    let va = a[sortKey], vb = b[sortKey];
    if (sortKey === 'fill') { va = getFillPercent(a); vb = getFillPercent(b); }
    if (typeof va === 'string') return sortDir === 'asc' ? va.localeCompare(vb) : vb.localeCompare(va);
    return sortDir === 'asc' ? va - vb : vb - va;
  });

  const stats = {
    total: warehouses.length,
    available: warehouses.filter(w => getFillPercent(w) < 80).length,
    almost: warehouses.filter(w => { const p = getFillPercent(w); return p >= 80 && p < 100; }).length,
    full: warehouses.filter(w => getFillPercent(w) >= 100).length,
    avgFill: Math.round(warehouses.reduce((s, w) => s + getFillPercent(w), 0) / warehouses.length),
    totalCapacity: warehouses.reduce((s, w) => s + w.totalCapacity, 0),
  };

  const toggleSort = (key) => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('asc'); }
  };

  return (
    <div className="wh-page animate-fade-in">
      {/* Stats */}
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(6, 1fr)' }}>
        {[
          { label: 'Tổng số kho', value: stats.total, icon: '🏭', color: 'var(--accent-primary)' },
          { label: 'Còn trống', value: stats.available, icon: '✅', color: 'var(--success)' },
          { label: 'Gần hết chỗ', value: stats.almost, icon: '⚠️', color: 'var(--warning)' },
          { label: 'Hết chỗ', value: stats.full, icon: '🔴', color: 'var(--danger)' },
          { label: 'Lấp đầy TB', value: `${stats.avgFill}%`, icon: '📊', color: 'var(--accent-violet)' },
          { label: 'Tổng pallet', value: stats.totalCapacity.toLocaleString(), icon: '📦', color: 'var(--info)' },
        ].map(s => (
          <div key={s.label} className="stat-card">
            <div className="stat-icon" style={{ background: s.color + '20', fontSize: '1.2rem' }}>{s.icon}</div>
            <div className="stat-value" style={{ color: s.color, fontSize: '1.4rem' }}>{s.value}</div>
            <div className="stat-label">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Controls */}
      <div className="wh-controls">
        <div className="wh-controls-left">
          <div className="search-bar">
            <Search size={15} className="search-bar-icon" />
            <input
              className="input"
              placeholder="Tìm kho..."
              value={warehouseSearch}
              onChange={e => setWarehouseSearch(e.target.value)}
              id="warehouse-search"
            />
          </div>

          <select
            className="input"
            style={{ width: 160 }}
            value={selectedProvince}
            onChange={e => setSelectedProvince(e.target.value)}
            id="province-filter"
          >
            <option value="all">Tất cả tỉnh</option>
            {provinces.filter(p => p !== 'all').map(p => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>

          <select
            className="input"
            style={{ width: 170 }}
            value={selectedType}
            onChange={e => setSelectedType(e.target.value)}
            id="type-filter"
          >
            <option value="all">Tất cả loại kho</option>
            {WAREHOUSE_TYPES.map(t => (
              <option key={t.key} value={t.key}>{t.emoji} {t.label}</option>
            ))}
          </select>
        </div>

        <div className="wh-controls-right">
          {/* Status Filter */}
          <div className="filter-row" style={{ margin: 0 }}>
            {[
              { key: 'all', label: 'Tất cả' },
              { key: 'available', label: 'Còn trống', color: '#10B981' },
              { key: 'almost', label: 'Gần hết', color: '#F59E0B' },
              { key: 'full', label: 'Hết chỗ', color: '#EF4444' },
            ].map(opt => (
              <button
                key={opt.key}
                className={`filter-btn ${warehouseFilter === opt.key ? 'active' : ''}`}
                onClick={() => setWarehouseFilter(opt.key)}
              >
                {opt.color && <span className="dot" style={{ background: opt.color }} />}
                {opt.label}
              </button>
            ))}
          </div>

          {/* Sort */}
          <select
            className="input"
            style={{ width: 140 }}
            value={sortKey}
            onChange={e => setSortKey(e.target.value)}
          >
            <option value="name">Tên kho</option>
            <option value="fill">% Lấp đầy</option>
            <option value="totalCapacity">Sức chứa</option>
          </select>

          <button className="btn btn-ghost btn-icon" onClick={() => setSortDir(d => d === 'asc' ? 'desc' : 'asc')} title="Đảo thứ tự">
            {sortDir === 'asc' ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>

          {/* View Toggle */}
          <div className="view-toggle">
            <button
              className={`view-toggle-btn ${warehouseView === 'grid' ? 'active' : ''}`}
              onClick={() => setWarehouseView('grid')}
              id="view-grid"
            >
              <Grid3X3 size={15} />
            </button>
            <button
              className={`view-toggle-btn ${warehouseView === 'list' ? 'active' : ''}`}
              onClick={() => setWarehouseView('list')}
              id="view-list"
            >
              <List size={15} />
            </button>
          </div>

          {canAddWarehouse && (
            <button
              className="btn btn-primary btn-sm"
              onClick={() => openModal('add-warehouse')}
              id="add-warehouse-btn"
            >
              <Plus size={15} /> Thêm kho mới
            </button>
          )}
        </div>
      </div>

      <div className="wh-result-count">Hiển thị {filtered.length} / {warehouses.length} kho</div>

      {/* Grid View */}
      {warehouseView === 'grid' ? (
        <div className="wh-grid">
          {filtered.map(wh => (
            <WarehouseCard
              key={wh.id}
              warehouse={wh}
              canEdit={canEditWarehouse(wh)}
              onView={() => navigate(`/warehouses/${wh.id}`)}
              onEdit={() => openModal('edit-warehouse', wh)}
              onDelete={() => { if (confirm(`Xóa kho "${wh.name}"?`)) deleteWarehouse(wh.id); }}
            />
          ))}
        </div>
      ) : (
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Tên kho</th>
                <th>Loại</th>
                <th>Địa chỉ</th>
                <th>Trạng thái</th>
                <th>Lấp đầy</th>
                <th>Sức chứa</th>
                <th>Quản lý</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(wh => {
                const status = getWarehouseStatus(wh);
                const pct = getFillPercent(wh);
                return (
                  <tr key={wh.id}>
                    <td>
                      <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                        {TYPE_EMOJI[wh.type]} {wh.name}
                      </div>
                      {wh.enterpriseName && (
                        <div style={{ fontSize: '0.7rem', color: 'var(--accent-primary)', marginTop: 2, display: 'flex', alignItems: 'center', gap: 3 }}>
                          🏢 {wh.enterpriseName}
                        </div>
                      )}
                    </td>
                    <td><span className="text-sm text-muted">{wh.typeLabel}</span></td>
                    <td>
                      <div className="text-sm" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <MapPin size={12} color="var(--text-muted)" />
                        {wh.district}, {wh.province}
                      </div>
                    </td>
                    <td>
                      <span className={`badge badge-${status.color}`}>
                        <span className="badge-dot" /> {status.label}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div className="progress-bar" style={{ width: 60 }}>
                          <div
                            className={`progress-fill ${status.key === 'full' ? 'danger' : status.key === 'almost' ? 'warning' : 'success'}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span style={{ fontSize: '0.8rem', fontWeight: 700, color: STATUS_COLOR[status.key] }}>{pct}%</span>
                      </div>
                    </td>
                    <td className="text-sm">{wh.totalCapacity.toLocaleString()} {wh.capacityUnit}</td>
                    <td className="text-sm text-secondary">{wh.manager}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn btn-ghost btn-icon btn-sm" onClick={() => navigate(`/warehouses/${wh.id}`)} title="Xem chi tiết">
                          <Eye size={14} />
                        </button>
                        {canEditWarehouse(wh) && (
                          <>
                            <button className="btn btn-ghost btn-icon btn-sm" onClick={() => openModal('edit-warehouse', wh)} title="Sửa">
                              <Pencil size={14} />
                            </button>
                            <button className="btn btn-danger btn-icon btn-sm" onClick={() => { if (confirm(`Xóa kho "${wh.name}"?`)) deleteWarehouse(wh.id); }} title="Xóa">
                              <Trash2 size={14} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <div className="empty-state">
              <div className="empty-state-icon"><Package size={28} /></div>
              <div className="empty-state-title">Không tìm thấy kho</div>
              <div className="empty-state-desc">Thử thay đổi điều kiện lọc hoặc tìm kiếm</div>
            </div>
          )}
        </div>
      )}

      {/* Modals */}
      {(modalState.type === 'add-warehouse' || modalState.type === 'edit-warehouse') && (
        <WarehouseModal
          warehouse={modalState.data}
          onClose={closeModal}
          onSave={(data) => {
            if (modalState.type === 'add-warehouse') addWarehouse(data);
            else updateWarehouse(modalState.data.id, data);
            closeModal();
          }}
        />
      )}
    </div>
  );
}

function WarehouseCard({ warehouse: wh, canEdit, onView, onEdit, onDelete }) {
  const status = getWarehouseStatus(wh);
  const pct = getFillPercent(wh);
  const color = STATUS_COLOR[status.key];

  return (
    <div className={`wh-card wh-card-${status.key}`}>
      <div className="wh-card-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
          <div className="wh-card-icon" style={{ background: color + '20', color }}>
            {TYPE_EMOJI[wh.type] || '🏭'}
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="wh-card-name">{wh.name}</div>
            <div className="wh-card-type">{wh.typeLabel}</div>
            {wh.enterpriseName && (
              <div style={{ fontSize: '0.65rem', color: 'var(--accent-primary)', marginTop: 2, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 3 }}>
                🏢 {wh.enterpriseName}
              </div>
            )}
          </div>
        </div>
        {canEdit && (
          <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
            <button className="btn btn-ghost btn-icon btn-sm" onClick={onEdit} title="Sửa"><Pencil size={13} /></button>
            <button className="btn btn-danger btn-icon btn-sm" onClick={onDelete} title="Xóa"><Trash2 size={13} /></button>
          </div>
        )}
      </div>

      <div className="wh-card-status-row">
        <span className={`badge badge-${status.color}`}>
          <span className="badge-dot" /> {status.label}
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.75rem', color: 'var(--text-muted)' }}>
          <MapPin size={11} /> {wh.district}, {wh.province}
        </div>
      </div>

      <div className="wh-card-fill">
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', marginBottom: 6 }}>
          <span style={{ color: 'var(--text-muted)' }}>Mức lấp đầy</span>
          <span style={{ color, fontWeight: 700, fontSize: '0.875rem' }}>{pct}%</span>
        </div>
        <div className="progress-bar">
          <div
            className={`progress-fill ${status.key === 'full' ? 'danger' : status.key === 'almost' ? 'warning' : 'success'}`}
            style={{ width: `${pct}%` }}
          />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 6 }}>
          <span>{wh.usedCapacity.toLocaleString()} đang dùng</span>
          <span style={{ color: 'var(--success)' }}>{(wh.totalCapacity - wh.usedCapacity).toLocaleString()} trống</span>
        </div>
      </div>

      <div className="wh-card-meta">
        <div className="wh-meta-item">
          <span>📐</span> {wh.area?.toLocaleString()} m²
        </div>
        <div className="wh-meta-item">
          <span>🏗️</span> {wh.floors} tầng
        </div>
        <div className="wh-meta-item">
          <span>👤</span> {wh.manager}
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        <button className="btn btn-secondary btn-sm" style={{ flex: 1 }} onClick={onView}>
          <Eye size={13} /> Xem chi tiết
        </button>
        {canEdit && (
          <button className="btn btn-ghost btn-sm" onClick={onEdit}>
            <Pencil size={13} /> Sửa
          </button>
        )}
      </div>
    </div>
  );
}
