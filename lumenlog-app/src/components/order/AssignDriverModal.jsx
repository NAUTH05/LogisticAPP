// src/components/order/AssignDriverModal.jsx
import { useState, useEffect } from 'react';
import { Truck, User, CheckCircle, X } from 'lucide-react';
import useAppStore from '../../store/useAppStore';
import { getUsersAPI, getEnterpriseUsersAPI } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';

export default function AssignDriverModal({ order, onClose }) {
  const { vehicles, assignDriver } = useAppStore();
  const { isAdmin, currentUser } = useAuth();
  const [selectedVehicleId, setSelectedVehicleId] = useState('');
  const [selectedDriverId, setSelectedDriverId] = useState('');
  const [loading, setLoading] = useState(false);
  const [drivers, setDrivers] = useState([]);

  // Load danh sách tài xế:
  // - ADMIN: lấy toàn hệ thống
  // - Enterprise Owner / Assign Driver: chỉ lấy trong doanh nghiệp mình
  useEffect(() => {
    const fetchDrivers = async () => {
      try {
        let res;
        if (isAdmin) {
          res = await getUsersAPI();
        } else {
          if (!currentUser?.enterpriseId) { setDrivers([]); return; }
          res = await getEnterpriseUsersAPI(currentUser.enterpriseId);
        }
        setDrivers(res.data.filter(u => u.enterprisePermissions?.includes('DRIVER')));
      } catch {
        setDrivers([]);
      }
    };
    fetchDrivers();
  }, [isAdmin, currentUser?.enterpriseId]);

  // Chỉ lấy xe available
  const availableVehicles = vehicles.filter(v => v.status === 'available');

  const selectedVehicle = vehicles.find(v => v.id === selectedVehicleId);
  const selectedDriver = drivers.find(u => u.id === selectedDriverId);

  const handleAssign = async () => {
    if (!selectedVehicleId || !selectedDriverId) return;
    setLoading(true);
    try {
      await assignDriver(
        order.id,
        selectedVehicle.id,
        selectedVehicle.plateNumber,
        selectedDriver.id,
        selectedDriver.displayName
      );
      onClose();
    } finally {
      setLoading(false);
    }
  };

  const canFit = selectedVehicle && order.cargoWeight ? (
    selectedVehicle.capacity >= (parseFloat(order.cargoWeight) || 0) &&
    selectedVehicle.maxVolume >= (parseFloat(order.cargoVolume) || 0)
  ) : null;

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal modal-sm animate-slide-up">
        <div className="modal-header">
          <div className="modal-title">
            <Truck size={18} color="var(--accent-primary)" />
            Phân công xe & Tài xế
          </div>
          <button className="btn btn-ghost btn-icon" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {/* Order Summary */}
          <div style={{
            background: 'var(--bg-input)',
            borderRadius: 'var(--radius-md)',
            padding: '12px 14px',
            marginBottom: 20,
            borderLeft: '3px solid var(--accent-primary)',
          }}>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700, marginBottom: 6 }}>
              ĐƠN HÀNG
            </div>
            <div style={{ fontWeight: 700, color: 'var(--accent-primary)', fontSize: '0.9rem', marginBottom: 4 }}>
              {order.code}
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              {order.fromWarehouseName} → {order.toWarehouseName}
            </div>
            {order.cargoWeight && (
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 4 }}>
                🏋️ {order.cargoWeight} tấn · 📦 {order.cargoVolume} m³
              </div>
            )}
          </div>

          {/* Vehicle Select */}
          <div className="input-group" style={{ marginBottom: 16 }}>
            <label className="input-label">
              <Truck size={13} /> Chọn phương tiện <span className="required">*</span>
            </label>
            <select
              className="input"
              value={selectedVehicleId}
              onChange={e => setSelectedVehicleId(e.target.value)}
              id="assign-vehicle"
            >
              <option value="">-- Chọn xe sẵn sàng --</option>
              {availableVehicles.map(v => (
                <option key={v.id} value={v.id}>
                  {v.plateNumber} · {v.typeLabel} · {v.capacity}T/{v.maxVolume}m³{v.shared && v.enterpriseId !== currentUser?.enterpriseId ? ' 🔗 Xe chia sẻ' : ''}{v.enterpriseName ? ` [${v.enterpriseName}]` : ''}
                </option>
              ))}
            </select>

            {availableVehicles.length === 0 && (
              <div style={{
                background: 'var(--danger-light)',
                color: 'var(--danger)',
                borderRadius: 'var(--radius-sm)',
                padding: '8px 12px',
                fontSize: '0.78rem',
                marginTop: 6,
              }}>
                ⚠️ Không có xe nào đang rảnh!
              </div>
            )}

            {selectedVehicle && canFit !== null && (
              <div style={{
                background: canFit ? 'var(--success-light)' : 'var(--danger-light)',
                color: canFit ? 'var(--success)' : 'var(--danger)',
                borderRadius: 'var(--radius-sm)',
                padding: '8px 12px',
                fontSize: '0.78rem',
                marginTop: 6,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}>
                {canFit
                  ? <><CheckCircle size={13} /> Xe phù hợp với hàng hóa</>
                  : <>⚠️ Xe không đủ tải/thể tích cho đơn hàng này</>
                }
              </div>
            )}
          </div>

          {/* Driver Select */}
          <div className="input-group">
            <label className="input-label">
              <User size={13} /> Chọn tài xế <span className="required">*</span>
            </label>
            <select
              className="input"
              value={selectedDriverId}
              onChange={e => setSelectedDriverId(e.target.value)}
              id="assign-driver"
            >
              <option value="">-- Chọn tài xế --</option>
              {drivers.map(d => (
                <option key={d.id} value={d.id}>
                  {d.displayName} · {d.phone}
                </option>
              ))}
            </select>

            {drivers.length === 0 && (
              <div style={{
                color: 'var(--text-muted)',
                fontSize: '0.78rem',
                marginTop: 6,
              }}>
                Chưa có tài xế nào trong hệ thống.
              </div>
            )}
          </div>

          {/* Preview */}
          {selectedVehicle && selectedDriver && (
            <div style={{
              background: 'var(--accent-primary-light)',
              border: '1px solid rgba(99,102,241,0.2)',
              borderRadius: 'var(--radius-md)',
              padding: '12px 14px',
              marginTop: 16,
            }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--accent-primary)', fontWeight: 700, marginBottom: 8 }}>
                XÁC NHẬN PHÂN CÔNG
              </div>
              <div style={{ display: 'flex', gap: 16 }}>
                <div style={{ fontSize: '0.82rem' }}>
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>Xe</div>
                  <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{selectedVehicle.plateNumber}</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{selectedVehicle.typeLabel}</div>
                </div>
                <div style={{ width: 1, background: 'var(--border-light)' }} />
                <div style={{ fontSize: '0.82rem' }}>
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>Tài xế</div>
                  <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{selectedDriver.displayName}</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{selectedDriver.phone}</div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Hủy</button>
          <button
            className="btn btn-primary"
            onClick={handleAssign}
            disabled={!selectedVehicleId || !selectedDriverId || loading}
            id="confirm-assign-btn"
          >
            {loading
              ? <span className="loading-spinner" style={{ width: 16, height: 16, borderWidth: 2 }} />
              : <><CheckCircle size={15} /> Xác nhận phân công</>
            }
          </button>
        </div>
      </div>
    </div>
  );
}
