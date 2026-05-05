// src/components/warehouse/WarehouseModal.jsx
import { useState } from 'react';
import { X, Package, MapPin, Gauge } from 'lucide-react';

const WAREHOUSE_TYPES = [
  { key: 'tong_hop', label: 'Kho tổng hợp' },
  { key: 'ngoai_quan', label: 'Kho ngoại quan' },
  { key: 'lanh', label: 'Kho lạnh' },
  { key: 'nguy_hiem', label: 'Kho hàng nguy hiểm' },
];

const PROVINCES = [
  'TP. Hồ Chí Minh', 'Đồng Nai', 'Bình Dương', 'Bà Rịa - Vũng Tàu',
  'Long An', 'Tây Ninh', 'Bình Phước', 'Hà Nội', 'Hải Phòng', 'Đà Nẵng',
];

const CAPACITY_UNITS = ['pallet', 'm2', 'slot'];

export default function WarehouseModal({ warehouse, onClose, onSave }) {
  const isEdit = !!warehouse;
  const [form, setForm] = useState({
    name: warehouse?.name || '',
    type: warehouse?.type || 'tong_hop',
    typeLabel: warehouse?.typeLabel || 'Kho tổng hợp',
    address: warehouse?.address || '',
    district: warehouse?.district || '',
    province: warehouse?.province || 'TP. Hồ Chí Minh',
    fullAddress: warehouse?.fullAddress || '',
    lat: warehouse?.lat || '',
    lng: warehouse?.lng || '',
    capacityUnit: warehouse?.capacityUnit || 'pallet',
    totalCapacity: warehouse?.totalCapacity || '',
    usedCapacity: warehouse?.usedCapacity || 0,
    floors: warehouse?.floors || 1,
    area: warehouse?.area || '',
    manager: warehouse?.manager || '',
    hotline: warehouse?.hotline || '',
  });

  const [errors, setErrors] = useState({});

  const set = (key, val) => setForm(f => ({ ...f, [key]: val }));

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = 'Tên kho là bắt buộc';
    if (!form.district.trim()) e.district = 'Quận/Huyện là bắt buộc';
    if (!form.totalCapacity || form.totalCapacity <= 0) e.totalCapacity = 'Sức chứa phải > 0';
    if (!form.lat || isNaN(form.lat)) e.lat = 'Vĩ độ không hợp lệ';
    if (!form.lng || isNaN(form.lng)) e.lng = 'Kinh độ không hợp lệ';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSave = () => {
    if (!validate()) return;
    const typeObj = WAREHOUSE_TYPES.find(t => t.key === form.type);
    onSave({
      ...form,
      typeLabel: typeObj?.label || form.typeLabel,
      lat: parseFloat(form.lat),
      lng: parseFloat(form.lng),
      totalCapacity: parseInt(form.totalCapacity),
      usedCapacity: parseInt(form.usedCapacity) || 0,
      floors: parseInt(form.floors) || 1,
      area: parseInt(form.area) || 0,
    });
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal modal-lg animate-slide-up">
        <div className="modal-header">
          <div className="modal-title">
            <Package size={18} color="var(--accent-primary)" />
            {isEdit ? `Chỉnh sửa kho — ${warehouse.id}` : 'Thêm kho mới'}
          </div>
          <button className="btn btn-ghost btn-icon" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {/* Basic Info */}
          <div className="form-section-title">
            <Package size={14} /> Thông tin cơ bản
          </div>
          <div className="form-grid form-grid-2" style={{ marginBottom: 20 }}>
            <div className="input-group" style={{ gridColumn: '1 / -1' }}>
              <label className="input-label">Tên kho <span className="required">*</span></label>
              <input
                className={`input ${errors.name ? 'input-error' : ''}`}
                value={form.name}
                onChange={e => set('name', e.target.value)}
                placeholder="VD: Kho Cát Lái – Logistics Hub"
                id="warehouse-name"
              />
              {errors.name && <span className="input-err-msg">{errors.name}</span>}
            </div>

            <div className="input-group">
              <label className="input-label">Loại kho <span className="required">*</span></label>
              <select className="input" value={form.type} onChange={e => set('type', e.target.value)} id="warehouse-type">
                {WAREHOUSE_TYPES.map(t => (
                  <option key={t.key} value={t.key}>{t.label}</option>
                ))}
              </select>
            </div>

            <div className="input-group">
              <label className="input-label">Số tầng</label>
              <input
                type="number"
                className="input"
                value={form.floors}
                onChange={e => set('floors', e.target.value)}
                min="1"
                id="warehouse-floors"
              />
            </div>
          </div>

          {/* Address */}
          <div className="form-section-title">
            <MapPin size={14} /> Địa chỉ
          </div>
          <div className="form-grid" style={{ marginBottom: 20 }}>
            <div className="input-group">
              <label className="input-label">Địa chỉ cụ thể</label>
              <input
                className="input"
                value={form.fullAddress}
                onChange={e => set('fullAddress', e.target.value)}
                placeholder="VD: Cảng Cát Lái, Phường Cát Lái"
                id="warehouse-address"
              />
            </div>

            <div className="form-grid form-grid-2">
              <div className="input-group">
                <label className="input-label">Quận / Huyện <span className="required">*</span></label>
                <input
                  className={`input ${errors.district ? 'input-error' : ''}`}
                  value={form.district}
                  onChange={e => set('district', e.target.value)}
                  placeholder="VD: TP. Thủ Đức"
                  id="warehouse-district"
                />
                {errors.district && <span className="input-err-msg">{errors.district}</span>}
              </div>

              <div className="input-group">
                <label className="input-label">Tỉnh / TP <span className="required">*</span></label>
                <select className="input" value={form.province} onChange={e => set('province', e.target.value)} id="warehouse-province">
                  {PROVINCES.map(p => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
            </div>

            <div className="form-grid form-grid-2">
              <div className="input-group">
                <label className="input-label">Vĩ độ (Lat) <span className="required">*</span></label>
                <input
                  className={`input ${errors.lat ? 'input-error' : ''}`}
                  type="number"
                  step="0.0001"
                  value={form.lat}
                  onChange={e => set('lat', e.target.value)}
                  placeholder="10.7523"
                  id="warehouse-lat"
                />
                {errors.lat && <span className="input-err-msg">{errors.lat}</span>}
              </div>
              <div className="input-group">
                <label className="input-label">Kinh độ (Lng) <span className="required">*</span></label>
                <input
                  className={`input ${errors.lng ? 'input-error' : ''}`}
                  type="number"
                  step="0.0001"
                  value={form.lng}
                  onChange={e => set('lng', e.target.value)}
                  placeholder="106.7812"
                  id="warehouse-lng"
                />
                {errors.lng && <span className="input-err-msg">{errors.lng}</span>}
              </div>
            </div>
          </div>

          {/* Capacity */}
          <div className="form-section-title">
            <Gauge size={14} /> Năng lực kho
          </div>
          <div className="form-grid form-grid-2" style={{ marginBottom: 20 }}>
            <div className="input-group">
              <label className="input-label">Đơn vị tính</label>
              <select className="input" value={form.capacityUnit} onChange={e => set('capacityUnit', e.target.value)} id="capacity-unit">
                {CAPACITY_UNITS.map(u => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>

            <div className="input-group">
              <label className="input-label">Diện tích (m²)</label>
              <input
                type="number"
                className="input"
                value={form.area}
                onChange={e => set('area', e.target.value)}
                placeholder="5000"
                id="warehouse-area"
              />
            </div>

            <div className="input-group">
              <label className="input-label">Tổng sức chứa <span className="required">*</span></label>
              <input
                type="number"
                className={`input ${errors.totalCapacity ? 'input-error' : ''}`}
                value={form.totalCapacity}
                onChange={e => set('totalCapacity', e.target.value)}
                placeholder="5000"
                id="total-capacity"
              />
              {errors.totalCapacity && <span className="input-err-msg">{errors.totalCapacity}</span>}
            </div>

            <div className="input-group">
              <label className="input-label">Đang sử dụng</label>
              <input
                type="number"
                className="input"
                value={form.usedCapacity}
                onChange={e => set('usedCapacity', e.target.value)}
                placeholder="0"
                id="used-capacity"
              />
            </div>

            <div className="input-group">
              <label className="input-label">Quản lý kho</label>
              <input
                className="input"
                value={form.manager}
                onChange={e => set('manager', e.target.value)}
                placeholder="Họ tên người quản lý"
                id="warehouse-manager"
              />
            </div>

            <div className="input-group">
              <label className="input-label">Hotline</label>
              <input
                className="input"
                value={form.hotline}
                onChange={e => set('hotline', e.target.value)}
                placeholder="028 3740 xxxx"
                id="warehouse-hotline"
              />
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary" onClick={handleSave} id="save-warehouse-btn">
            {isEdit ? '💾 Lưu thay đổi' : '+ Tạo kho'}
          </button>
        </div>
      </div>
    </div>
  );
}
