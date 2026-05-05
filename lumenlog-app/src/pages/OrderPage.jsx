// src/pages/OrderPage.jsx
import { format, formatDistanceToNow } from 'date-fns';
import { vi } from 'date-fns/locale';
import { CheckCircle, ChevronLeft, ChevronRight, ClipboardList, Eye, Layers, Plus, Search, Truck, UserCheck, XCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import AssignDriverModal from '../components/order/AssignDriverModal';
import { useAuth } from '../contexts/AuthContext';
import { createBatchAPI, getAvailableBatchesAPI } from '../services/api';
import useAppStore from '../store/useAppStore';
import { getOrderStatusConfig } from '../utils/helpers';
import './OrderPage.css';

const STATUS_TABS = [
  { key: 'all', label: 'Tất cả' },
  { key: 'pending', label: 'Chờ xác nhận' },
  { key: 'accepted', label: 'Đã ghép xe' },
  { key: 'in_transit', label: 'Đang vận chuyển' },
  { key: 'delivered', label: 'Đã giao' },
  { key: 'cancelled', label: 'Đã hủy' },
];

export default function OrderPage() {
  const { orders, orderStatusFilter, setOrderStatusFilter, updateOrderStatus, openModal, modalState, closeModal, addOrder, joinBatchRequest, joinBatchDecision } = useAppStore();
  const { isAdmin, hasPermission, isDriver, currentUser } = useAuth();
  const canManageOrders = isAdmin || hasPermission('CREATE_ORDER') || hasPermission('ASSIGN_DRIVER');
  const canAssignDriver = isAdmin || hasPermission('ASSIGN_DRIVER');
  const canCreateOrder = isAdmin || hasPermission('CREATE_ORDER');
  // Workflow: cannot approve/reject own orders (creator = requester, not approver)
  const canApproveOrder = (order) =>
    canManageOrders && (isAdmin || order.creatorUserId !== currentUser?.id);
  const [search, setSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [assignOrder, setAssignOrder] = useState(null);
  const [batchSelection, setBatchSelection] = useState([]);
  const [showBatchModal, setShowBatchModal] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [joinRequestOrder, setJoinRequestOrder] = useState(null);
  const [joinDecisionError, setJoinDecisionError] = useState('');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 10;

  // Reset page when filter or search changes
  useEffect(() => { setPage(1); }, [search, orderStatusFilter]);

  const statusCounts = STATUS_TABS.reduce((acc, tab) => {
    acc[tab.key] = tab.key === 'all' ? orders.length : orders.filter(o => o.status === tab.key).length;
    return acc;
  }, {});

  // Reset page when filter or search changes
  useEffect(() => { setPage(1); }, [search, orderStatusFilter]);

  // Incoming join requests (other enterprises requesting to join my batches)
  const incomingJoinRequests = canAssignDriver
    ? orders.filter(o => o.joinStatus === 'pending' && o.enterpriseId !== currentUser?.enterpriseId)
    : [];

  let filtered = orders;
  // Exclude incoming join requests from the main table (shown in the panel above)
  filtered = filtered.filter(o => !(o.joinStatus === 'pending' && o.enterpriseId !== currentUser?.enterpriseId));
  if (orderStatusFilter !== 'all') filtered = filtered.filter(o => o.status === orderStatusFilter);
  if (search) {
    const q = search.toLowerCase();
    filtered = filtered.filter(o =>
      o.code.toLowerCase().includes(q) ||
      o.fromWarehouseName?.toLowerCase().includes(q) ||
      o.toWarehouseName?.toLowerCase().includes(q) ||
      o.cargoName?.toLowerCase().includes(q)
    );
  }

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="order-page animate-fade-in">
      {/* Header Row */}
      <div className="page-header">
        <div className="page-header-left">
          <div className="page-title"><ClipboardList size={20} color="var(--accent-primary)" /> Quản lý Đơn hàng</div>
          <div className="page-subtitle">Theo dõi và quản lý toàn bộ đơn vận chuyển</div>
        </div>
        <div className="page-header-actions">
          <div className="search-bar">
            <Search size={14} className="search-bar-icon" />
            <input
              className="input"
              placeholder="Tìm mã đơn, kho, hàng hóa..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              id="order-search"
            />
          </div>
          {canCreateOrder && (
            <button
              className="btn btn-primary btn-sm"
              onClick={() => setShowCreateModal(true)}
              id="create-order-btn"
            >
              <Plus size={15} /> Tạo đơn mới
            </button>
          )}
          {canAssignDriver && batchSelection.length >= 2 && (
            <button className="btn btn-sm" onClick={() => setShowBatchModal(true)} id="batch-btn"
              style={{ background: 'rgba(56,189,248,0.12)', color: 'var(--accent-primary)', border: '1px solid rgba(56,189,248,0.3)' }}>
              <Layers size={14} /> Gộp {batchSelection.length} đơn
            </button>
          )}
        </div>
      </div>

      {/* Status Tabs */}
      <div className="order-tabs">
        {STATUS_TABS.map(tab => {
          const count = statusCounts[tab.key];
          const cfg = tab.key !== 'all' ? getOrderStatusConfig(tab.key) : null;
          return (
            <button
              key={tab.key}
              className={`order-tab ${orderStatusFilter === tab.key ? 'active' : ''}`}
              onClick={() => setOrderStatusFilter(tab.key)}
              id={`tab-${tab.key}`}
            >
              <span>{tab.label}</span>
              <span className={`order-tab-count ${orderStatusFilter === tab.key && cfg ? `order-tab-count-${cfg.color}` : ''}`}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Join Requests Panel — visible to batch operators */}
      {incomingJoinRequests.length > 0 && (
        <div style={{ background: 'rgba(245,158,11,0.06)', border: '1px solid rgba(245,158,11,0.28)', borderRadius: 'var(--radius-md)', padding: '12px 16px', marginBottom: 16 }}>
          <div style={{ fontWeight: 700, color: 'var(--warning)', fontSize: '0.88rem', marginBottom: 10 }}>
            🔔 Yêu cầu ghép tải đang chờ duyệt ({incomingJoinRequests.length})
          </div>
          {joinDecisionError && (
            <div style={{ color: 'var(--danger)', fontSize: '0.78rem', marginBottom: 8 }}>{joinDecisionError}</div>
          )}
          {incomingJoinRequests.map(req => (
            <div key={req.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', background: 'rgba(0,0,0,0.18)', borderRadius: 'var(--radius-sm)', marginBottom: 6, flexWrap: 'wrap', gap: 8 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <span style={{ fontWeight: 700, color: 'var(--accent-primary)', marginRight: 8, fontSize: '0.85rem' }}>{req.code}</span>
                <span style={{ fontSize: '0.77rem', color: 'var(--text-muted)', marginRight: 8 }}>
                  {req.fromWarehouseName} → {req.toWarehouseName}
                </span>
                <span style={{ fontSize: '0.77rem', color: 'var(--warning)' }}>{req.cargoWeight}T · {req.cargoVolume}m³ · {req.cargoName}</span>
              </div>
              <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                <button className="btn btn-success btn-sm" style={{ fontSize: '0.75rem', padding: '4px 10px' }}
                  onClick={async () => {
                    setJoinDecisionError('');
                    try { await joinBatchDecision(req.id, 'accepted'); }
                    catch (e) { setJoinDecisionError(e.response?.data?.error || e.message); }
                  }}>✓ Chấp nhận
                </button>
                <button className="btn btn-danger btn-sm" style={{ fontSize: '0.75rem', padding: '4px 10px' }}
                  onClick={async () => {
                    setJoinDecisionError('');
                    try { await joinBatchDecision(req.id, 'rejected'); }
                    catch (e) { setJoinDecisionError(e.response?.data?.error || e.message); }
                  }}>✗ Từ chối
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Orders Table */}
      <div className="card" style={{ padding: 0 }}>
        <div className="table-container">
          <table>
            <thead>
              <tr>
                {canAssignDriver && <th style={{ width: 32 }}></th>}
                <th>Mã đơn</th>
                <th>Tuyến đường</th>
                <th>Hàng hóa</th>
                <th>Xe / Tài xế</th>
                <th>Ngày tạo</th>
                <th>Giá (VNĐ)</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {paginated.map(order => {
                const cfg = getOrderStatusConfig(order.status);
                return (
                  <tr key={order.id} onClick={() => setSelectedOrder(order)}>
                    {canAssignDriver && (
                      <td onClick={e => e.stopPropagation()} style={{ textAlign: 'center' }}>
                        {order.status === 'pending' && !order.transportBatchId && (
                          <input type="checkbox" checked={batchSelection.includes(order.id)}
                            onChange={e => {
                              if (e.target.checked) setBatchSelection(prev => [...prev, order.id]);
                              else setBatchSelection(prev => prev.filter(x => x !== order.id));
                            }} />
                        )}
                        {order.status === 'pending' && order.transportBatchId && (
                          <span title="Đơn đã trong batch, không thể gộp thêm" style={{ cursor: 'not-allowed', opacity: 0.45, fontSize: '0.75rem' }}>🔒</span>
                        )}
                        {(order.status === 'accepted' || order.status === 'in_transit') && order.transportBatchId && (
                          <span title="Batch đang vận chuyển — chỉ đọc" style={{ cursor: 'not-allowed', opacity: 0.45, fontSize: '0.75rem' }}>🔒</span>
                        )}
                      </td>
                    )}
                    <td>
                      <div style={{ fontWeight: 700, color: 'var(--accent-primary)', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: 5 }}>
                        {order.code}
                        {order.orderType === 'split_child' && (
                          <span style={{ fontSize: '0.62rem', background: 'rgba(245,158,11,0.15)', color: 'var(--warning)', padding: '1px 6px', borderRadius: 4, fontWeight: 600 }}>🔗 Đơn tách</span>
                        )}
                        {order.transportBatchId && (
                          <span style={{ fontSize: '0.62rem', background: 'rgba(56,189,248,0.12)', color: '#38BDF8', padding: '1px 6px', borderRadius: 4, fontWeight: 600 }}>📦 Batch</span>
                        )}
                        {!order.transportBatchId && order.joinStatus === 'pending' && (
                          <span style={{ fontSize: '0.62rem', background: 'rgba(245,158,11,0.15)', color: 'var(--warning)', padding: '1px 6px', borderRadius: 4, fontWeight: 600 }}>⏳ Chờ ghép</span>
                        )}
                        {!order.transportBatchId && order.joinStatus === 'rejected' && (
                          <span style={{ fontSize: '0.62rem', background: 'rgba(239,68,68,0.12)', color: 'var(--danger)', padding: '1px 6px', borderRadius: 4, fontWeight: 600 }}>❌ Từ chối ghép</span>
                        )}
                      </div>
                      <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                        {format(new Date(order.createdAt), 'dd/MM/yyyy')}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: 4 }}>
                        <span style={{ color: 'var(--success)', fontWeight: 600 }}>●</span>
                        <span className="truncate" style={{ maxWidth: 120 }}>{order.fromWarehouseName}</span>
                      </div>
                      <div style={{ fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: 4 }}>
                        <span style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>●</span>
                        <span className="truncate" style={{ maxWidth: 120 }}>{order.toWarehouseName}</span>
                      </div>
                      {order.distance && (
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{order.distance} km</div>
                      )}
                    </td>
                    <td>
                      <div style={{ fontSize: '0.83rem', color: 'var(--text-primary)', fontWeight: 500 }}>{order.cargoName}</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                        {order.cargoWeight} tấn · {order.cargoVolume} m³ · {order.cargoUnit || 'pallet'}
                      </div>
                    </td>
                    <td>
                      {order.vehiclePlate ? (
                        <>
                          <div style={{ fontSize: '0.83rem', fontWeight: 600, color: 'var(--text-primary)' }}>{order.vehiclePlate}</div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{order.driverName}</div>
                        </>
                      ) : (
                        <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Chưa phân công</span>
                      )}
                    </td>
                    <td>
                      <div style={{ fontSize: '0.8rem' }}>{format(new Date(order.createdAt), 'dd/MM/yyyy')}</div>
                      <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                        {formatDistanceToNow(new Date(order.createdAt), { addSuffix: true, locale: vi })}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                        {order.price?.toLocaleString('vi-VN')}
                      </div>
                    </td>
                    <td onClick={e => e.stopPropagation()}>
                      <span className={`badge ${cfg.badgeClass}`}>
                        <span className="badge-dot" /> {cfg.label}
                      </span>
                    </td>
                    <td onClick={e => e.stopPropagation()}>
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button
                          className="btn btn-ghost btn-icon btn-sm"
                          onClick={() => setSelectedOrder(order)}
                          title="Xem chi tiết"
                        >
                          <Eye size={14} />
                        </button>
                        {/* Bug 2 fix: cannot approve/reject your own order */}
                        {canApproveOrder(order) && order.status === 'pending' && (
                          <>
                            {canAssignDriver && !order.vehiclePlate && (
                              <button
                                className="btn btn-accent btn-icon btn-sm"
                                onClick={() => setAssignOrder(order)}
                                title="Phân công xe & tài xế"
                                id={`assign-${order.id}`}
                                style={{ background: 'rgba(99,102,241,0.12)', color: 'var(--accent-primary)', border: '1px solid rgba(99,102,241,0.2)' }}
                              >
                                <UserCheck size={14} />
                              </button>
                            )}
                            <button
                              className="btn btn-success btn-icon btn-sm"
                              onClick={() => updateOrderStatus(order.id, 'accepted', 'Enterprise nhận đơn')}
                              title="Chấp nhận"
                            >
                              <CheckCircle size={14} />
                            </button>
                            <button
                              className="btn btn-danger btn-icon btn-sm"
                              onClick={() => updateOrderStatus(order.id, 'cancelled', 'Đơn bị từ chối')}
                              title="Từ chối"
                            >
                              <XCircle size={14} />
                            </button>
                          </>
                        )}
                        {/* Allow creator to cancel their own pending order */}
                        {!canApproveOrder(order) && order.status === 'pending' && order.creatorUserId === currentUser?.id && (
                          <button
                            className="btn btn-danger btn-icon btn-sm"
                            onClick={() => updateOrderStatus(order.id, 'cancelled', 'Người tạo hủy đơn')}
                            title="Hủy đơn (chỉ người tạo)">
                            <XCircle size={14} />
                          </button>
                        )}
                        {canManageOrders && order.status === 'accepted' && (
                          <button
                            className="btn btn-ghost btn-sm"
                            style={{ fontSize: '0.72rem' }}
                            onClick={() => updateOrderStatus(order.id, 'in_transit', 'Bắt đầu vận chuyển')}
                          >
                            <Truck size={12} /> Xuất phát
                          </button>
                        )}
                        {/* Tài xế được confirm giao hàng nếu đang vận chuyển */}
                        {(canManageOrders || isDriver) && order.status === 'in_transit' && (
                          <button
                            className="btn btn-success btn-sm"
                            style={{ fontSize: '0.72rem' }}
                            onClick={() => updateOrderStatus(order.id, 'delivered', 'Giao hàng thành công')}
                          >
                            <CheckCircle size={12} /> Đã giao
                          </button>
                        )}
                        {/* Yêu cầu ghép tải — for pending orders without batch */}
                        {canCreateOrder && order.status === 'pending' && !order.transportBatchId && !order.joinStatus && order.enterpriseId === currentUser?.enterpriseId && (
                          <button
                            className="btn btn-ghost btn-icon btn-sm"
                            title="Yêu cầu ghép tải với chuyến xe khác"
                            style={{ color: 'var(--warning)', border: '1px solid rgba(245,158,11,0.3)' }}
                            onClick={e => { e.stopPropagation(); setJoinRequestOrder(order); setShowJoinModal(true); }}
                          >
                            <Layers size={14} />
                          </button>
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
              <div className="empty-state-icon"><ClipboardList size={28} /></div>
              <div className="empty-state-title">Không có đơn hàng nào</div>
              <div className="empty-state-desc">
                {orderStatusFilter === 'all' ? 'Chưa có đơn hàng. Nhấn "Tạo đơn mới" để bắt đầu.' : `Không có đơn ở trạng thái "${getOrderStatusConfig(orderStatusFilter).label}"`}
              </div>
            </div>
          )}
        </div>

        {/* Pagination */}
        {filtered.length > PAGE_SIZE && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 16px', borderTop: '1px solid var(--border)', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            <span>Đang hiển {Math.min((page - 1) * PAGE_SIZE + 1, filtered.length)}–{Math.min(page * PAGE_SIZE, filtered.length)} / {filtered.length} đơn</span>
            <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
              <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>
                <ChevronLeft size={15} />
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter(p => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
                .reduce((acc, p, idx, arr) => {
                  if (idx > 0 && p - arr[idx - 1] > 1) acc.push('...');
                  acc.push(p);
                  return acc;
                }, [])
                .map((p, i) => p === '...' ? (
                  <span key={`dots-${i}`} style={{ padding: '0 4px' }}>…</span>
                ) : (
                  <button key={p} className={`btn btn-sm ${page === p ? 'btn-primary' : 'btn-ghost'}`}
                    style={{ minWidth: 30, padding: '2px 6px' }}
                    onClick={() => setPage(p)}>{p}
                  </button>
                ))
              }
              <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}>
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Order Detail Modal */}
      {selectedOrder && (
        <OrderDetailModal order={selectedOrder} onClose={() => setSelectedOrder(null)} onStatusUpdate={updateOrderStatus} onAssign={(o) => { setSelectedOrder(null); setAssignOrder(o); }} />
      )}

      {/* Create Order Modal */}
      {showCreateModal && (
        <CreateOrderModal
          onClose={() => setShowCreateModal(false)}
          onSave={(data) => { addOrder(data); setShowCreateModal(false); }}
        />
      )}

      {/* Assign Driver Modal */}
      {assignOrder && (
        <AssignDriverModal
          order={assignOrder}
          onClose={() => setAssignOrder(null)}
        />
      )}

      {/* Batch Modal */}
      {showBatchModal && (
        <BatchModal
          orderIds={batchSelection}
          orders={orders}
          onClose={() => setShowBatchModal(false)}
          onDone={() => { setBatchSelection([]); setShowBatchModal(false); }}
        />
      )}

      {/* Available Batches / Join Request Modal */}
      {showJoinModal && joinRequestOrder && (
        <AvailableBatchesModal
          order={joinRequestOrder}
          onClose={() => { setShowJoinModal(false); setJoinRequestOrder(null); }}
          onRequest={joinBatchRequest}
        />
      )}
    </div>
  );
}

// ─── BatchModal ────────────────────────
function BatchModal({ orderIds, orders, onClose, onDone }) {
  const { vehicles } = useAppStore();
  const { currentUser } = useAuth();
  const [selectedVehicleId, setSelectedVehicleId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const selectedOrders = orders.filter(o => orderIds.includes(o.id));
  const totalWeight = selectedOrders.reduce((s, o) => s + parseFloat(o.cargoWeight || 0), 0);
  const totalVolume = selectedOrders.reduce((s, o) => s + parseFloat(o.cargoVolume || 0), 0);
  const availableVehicles = vehicles.filter(v => v.status === 'available');
  const selectedVehicle = vehicles.find(v => v.id === selectedVehicleId);

  const weightOk = selectedVehicle ? totalWeight <= selectedVehicle.capacity : null;
  const volumeOk = selectedVehicle ? totalVolume <= selectedVehicle.maxVolume : null;

  const handleBatch = async () => {
    if (!selectedVehicleId) return setError('Chọn xe');
    setLoading(true); setError('');
    try {
      await createBatchAPI({ orderIds, vehicleId: selectedVehicleId });
      onDone();
    } catch (err) {
      setError(err.response?.data?.error || err.message);
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal animate-slide-up" style={{ maxWidth: 480 }}>
        <div className="modal-header">
          <div className="modal-title"><Layers size={18} color="var(--accent-primary)" /> Gộp đơn hàng</div>
          <button className="btn btn-ghost btn-icon" onClick={onClose}>&times;</button>
        </div>
        <div className="modal-body">
          {error && <div style={{ background: 'var(--danger-light)', color: 'var(--danger)', padding: '8px 12px', borderRadius: 'var(--radius-sm)', fontSize: '0.82rem', marginBottom: 12 }}>{error}</div>}

          <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: 12 }}>
            Đang gộp <strong>{selectedOrders.length}</strong> đơn hàng vào 1 chuyến xe:
          </div>

          {selectedOrders.map(o => (
            <div key={o.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid var(--border)', fontSize: '0.8rem' }}>
              <span style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>{o.code}</span>
              <span style={{ color: 'var(--text-muted)' }}>{o.cargoWeight}T · {o.cargoVolume}m³</span>
            </div>
          ))}

          {/* Capacity summary */}
          <div style={{ background: 'rgba(56,189,248,0.06)', border: '1px solid rgba(56,189,248,0.15)', borderRadius: 'var(--radius-md)', padding: '10px 14px', marginTop: 14 }}>
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--accent-primary)', marginBottom: 6 }}>📦 Tổng tải</div>
            <div style={{ display: 'flex', gap: 20, fontSize: '0.85rem' }}>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>Trọng lượng: </span>
                <strong style={{ color: weightOk === false ? 'var(--danger)' : 'var(--text-primary)' }}>{totalWeight.toFixed(1)}T</strong>
                {selectedVehicle && <span style={{ color: 'var(--text-muted)' }}> / {selectedVehicle.capacity}T</span>}
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>Thể tích: </span>
                <strong style={{ color: volumeOk === false ? 'var(--danger)' : 'var(--text-primary)' }}>{totalVolume.toFixed(1)}m³</strong>
                {selectedVehicle && <span style={{ color: 'var(--text-muted)' }}> / {selectedVehicle.maxVolume}m³</span>}
              </div>
            </div>
            {weightOk === false && <div style={{ color: 'var(--danger)', fontSize: '0.75rem', marginTop: 4 }}>⚠️ Quá tải trọng!</div>}
            {volumeOk === false && <div style={{ color: 'var(--danger)', fontSize: '0.75rem', marginTop: 2 }}>⚠️ Quá thể tích!</div>}
          </div>

          <div className="input-group" style={{ marginTop: 14 }}>
            <label className="input-label">Chọn xe</label>
            <select className="input" value={selectedVehicleId} onChange={e => setSelectedVehicleId(e.target.value)}>
              <option value="">-- Chọn xe --</option>
              {availableVehicles.map(v => (
                <option key={v.id} value={v.id}>
                  {v.plateNumber} · {v.capacity}T / {v.maxVolume}m³
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary" onClick={handleBatch} disabled={loading || weightOk === false || volumeOk === false}>
            {loading ? 'Đang gộp...' : <><Layers size={14} /> Xác nhận gộp</>}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── AvailableBatchesModal ─────────────────────────────────────
function AvailableBatchesModal({ order, onClose, onRequest }) {
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    getAvailableBatchesAPI()
      .then(r => setBatches(r.data))
      .catch(e => setError(e.response?.data?.error || e.message))
      .finally(() => setLoading(false));
  }, []);

  const selectedBatch = batches.find(b => b.batchId === selectedBatchId);
  const remainingWeight = selectedBatch?.vehicleCapacity != null
    ? selectedBatch.vehicleCapacity - selectedBatch.totalWeight : null;
  const overWeight = remainingWeight != null && parseFloat(order.cargoWeight || 0) > remainingWeight;

  const handleSubmit = async () => {
    if (!selectedBatchId) return setError('Vui lòng chọn một chuyến xe');
    setSubmitting(true); setError('');
    try {
      await onRequest(order.id, selectedBatchId);
      onClose();
    } catch (e) {
      setError(e.response?.data?.error || e.message);
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal animate-slide-up" style={{ maxWidth: 500 }}>
        <div className="modal-header">
          <div className="modal-title"><Layers size={18} color="var(--warning)" /> Yêu cầu ghép tải</div>
          <button className="btn btn-ghost btn-icon" onClick={onClose}>&times;</button>
        </div>
        <div className="modal-body">
          <div style={{ background: 'rgba(56,189,248,0.06)', border: '1px solid rgba(56,189,248,0.15)', borderRadius: 'var(--radius-md)', padding: '10px 14px', marginBottom: 14, fontSize: '0.82rem' }}>
            <div style={{ fontWeight: 700, color: 'var(--accent-primary)', marginBottom: 4 }}>📦 Đơn cần ghép: {order.code}</div>
            <div style={{ color: 'var(--text-secondary)' }}>{order.fromWarehouseName} → {order.toWarehouseName}</div>
            <div style={{ color: 'var(--text-muted)' }}>{order.cargoWeight}T · {order.cargoVolume}m³ · {order.cargoName}</div>
          </div>

          {error && <div style={{ background: 'rgba(239,68,68,0.08)', color: 'var(--danger)', padding: '8px 12px', borderRadius: 'var(--radius-sm)', fontSize: '0.82rem', marginBottom: 12 }}>{error}</div>}

          {loading ? (
            <div style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)' }}>Đang tải chuyến xe...</div>
          ) : batches.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)', fontSize: '0.85rem' }}>
              Không có chuyến xe nào từ DN khác đang mở ghép tải.
            </div>
          ) : (
            <div>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: 10 }}>Chọn chuyến xe muốn ghép:</div>
              {batches.map(b => (
                <div key={b.batchId} onClick={() => setSelectedBatchId(b.batchId)}
                  style={{
                    padding: '10px 12px', borderRadius: 'var(--radius-sm)', marginBottom: 8,
                    cursor: 'pointer', transition: 'all 0.15s',
                    border: `1px solid ${selectedBatchId === b.batchId ? 'var(--warning)' : 'var(--border)'}`,
                    background: selectedBatchId === b.batchId ? 'rgba(245,158,11,0.10)' : 'rgba(0,0,0,0.15)',
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-primary)' }}>
                      {b.vehiclePlate ? `🚛 ${b.vehiclePlate}` : '🚛 Chưa có xe'}
                      <span style={{ color: 'var(--text-muted)', fontWeight: 400, marginLeft: 8 }}>{b.operatorEnterpriseName}</span>
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>
                      📍 {b.destinations || 'Không rõ điểm đến'}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      {b.orderCount} đơn · {b.totalWeight.toFixed(1)}T
                      {b.vehicleCapacity != null && ` / ${b.vehicleCapacity}T`}
                      {b.vehicleMaxVolume != null && ` · ${b.totalVolume.toFixed(1)}m³ / ${b.vehicleMaxVolume}m³`}
                    </div>
                  </div>
                  {selectedBatchId === b.batchId && (
                    <span style={{ color: 'var(--warning)', fontWeight: 700, fontSize: '1.1rem' }}>✓</span>
                  )}
                </div>
              ))}
              {overWeight && (
                <div style={{ color: 'var(--warning)', fontSize: '0.78rem', background: 'rgba(245,158,11,0.08)', padding: '7px 10px', borderRadius: 'var(--radius-sm)', marginTop: 6 }}>
                  ⚠️ Đơn này ({order.cargoWeight}T) có thể vượt sức chứa còn lại ({remainingWeight?.toFixed(1)}T). Operator sẽ quyết định cuối cùng.
                </div>
              )}
            </div>
          )}
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary" onClick={handleSubmit}
            disabled={!selectedBatchId || submitting || loading}>
            {submitting ? 'Đang gửi...' : <>📤 Gửi yêu cầu ghép</>}
          </button>
        </div>
      </div>
    </div>
  );
}

function OrderDetailModal({ order, onClose, onStatusUpdate, onAssign }) {
  const cfg = getOrderStatusConfig(order.status);

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal animate-slide-up">
        <div className="modal-header">
          <div className="modal-title">
            <ClipboardList size={18} color="var(--accent-primary)" />
            Chi tiết đơn hàng — {order.code}
          </div>
          <button className="btn btn-ghost btn-icon" onClick={onClose}>×</button>
        </div>

        <div className="modal-body">
          {/* Status */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
            <span className={`badge ${cfg.badgeClass}`} style={{ fontSize: '0.85rem', padding: '5px 14px' }}>
              <span className="badge-dot" /> {cfg.label}
            </span>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              #{order.id}
            </span>
          </div>

          {/* Route */}
          <div className="order-route-card">
            <div className="route-point route-from">
              <div className="route-dot" style={{ background: 'var(--success)' }} />
              <div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: 2 }}>ĐIỂM LẤY HÀNG</div>
                <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{order.fromWarehouseName}</div>
              </div>
            </div>
            <div className="route-line">
              <Truck size={16} color="var(--accent-primary)" />
              {order.distance && <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{order.distance} km</span>}
            </div>
            <div className="route-point route-to">
              <div className="route-dot" style={{ background: 'var(--accent-primary)' }} />
              <div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: 2 }}>ĐIỂM GIAO HÀNG</div>
                <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{order.toWarehouseName}</div>
              </div>
            </div>
          </div>

          {/* Details Grid */}
          <div className="form-grid form-grid-2" style={{ marginTop: 16 }}>
            <div className="order-detail-block">
              <div className="detail-block-title">📦 Hàng hóa</div>
              <div className="detail-row"><span>Tên hàng</span><span>{order.cargoName}</span></div>
              <div className="detail-row"><span>Khối lượng</span><span>{order.cargoWeight} tấn</span></div>
              <div className="detail-row"><span>Thể tích</span><span>{order.cargoVolume} m³</span></div>
              <div className="detail-row"><span>Đơn vị</span><span style={{ fontWeight: 600, color: 'var(--accent-primary)' }}>{order.cargoUnit || 'pallet'}</span></div>
            </div>
            <div className="order-detail-block">
              <div className="detail-block-title">🚚 Phương tiện</div>
              <div className="detail-row"><span>Biển số</span><span style={{ fontWeight: 600 }}>{order.vehiclePlate || 'Chưa phân'}</span></div>
              <div className="detail-row"><span>Tài xế</span><span>{order.driverName || 'Chưa phân'}</span></div>
              <div className="detail-row"><span>Giá trị</span><span style={{ fontWeight: 700, color: 'var(--success)' }}>{order.price?.toLocaleString('vi-VN')} đ</span></div>
            </div>
          </div>

          {order.notes && (
            <div className="order-detail-block" style={{ marginTop: 12 }}>
              <div className="detail-block-title">📝 Ghi chú</div>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>{order.notes}</p>
            </div>
          )}

          {/* Timeline */}
          <div style={{ marginTop: 16 }}>
            <div className="detail-block-title" style={{ marginBottom: 12 }}>🕐 Lịch sử trạng thái</div>
            <div className="order-timeline">
              {order.timeline.map((step, i) => {
                const stepCfg = getOrderStatusConfig(step.status);
                return (
                  <div key={i} className="timeline-item">
                    <div className={`timeline-dot badge-${stepCfg.color}`} />
                    <div className="timeline-body">
                      <div className="timeline-status">{stepCfg.label}</div>
                      <div className="timeline-note">{step.note}</div>
                      <div className="timeline-time">{format(new Date(step.timestamp), 'HH:mm — dd/MM/yyyy')}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Đóng</button>
          {order.status === 'pending' && (
            <>
              {!order.vehiclePlate && (
                <button className="btn btn-secondary" onClick={() => onAssign(order)} style={{ color: 'var(--accent-primary)' }}>
                  <UserCheck size={15} /> Phân công xe
                </button>
              )}
              <button className="btn btn-danger" onClick={() => { onStatusUpdate(order.id, 'cancelled'); onClose(); }}>
                <XCircle size={15} /> Từ chối
              </button>
              <button className="btn btn-success" onClick={() => { onStatusUpdate(order.id, 'accepted', 'Enterprise nhận đơn'); onClose(); }}>
                <CheckCircle size={15} /> Chấp nhận
              </button>
            </>
          )}
          {order.status === 'accepted' && (
            <button className="btn btn-primary" onClick={() => { onStatusUpdate(order.id, 'in_transit', 'Bắt đầu vận chuyển'); onClose(); }}>
              <Truck size={15} /> Bắt đầu vận chuyển
            </button>
          )}
          {order.status === 'in_transit' && (
            <button className="btn btn-success" onClick={() => { onStatusUpdate(order.id, 'delivered', 'Giao hàng thành công'); onClose(); }}>
              <CheckCircle size={15} /> Xác nhận đã giao
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── CreateOrderModal (Bug 1 fixed: warehouses from store) ────
function CreateOrderModal({ onClose, onSave }) {
  const { warehouses, docks } = useAppStore();
  const { currentUser } = useAuth();
  const [form, setForm] = useState({
    fromWarehouseId: '',
    toWarehouseId: '',
    cargoName: '',
    cargoWeight: '',
    cargoVolume: '',
    cargoUnit: 'pallet',
    cargoNotes: '',
    requestedDate: '',
    handoverMode: 'dock',        // 'dock' | 'warehouse' | 'map'
    handoverAddress: '',
    handoverDockId: '',
    handoverWarehouseId: '',
    handoverLat: null,
    handoverLng: null,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const setField = (k, v) => setForm(f => ({ ...f, [k]: v }));

  // Cross-DN detection
  const fromWh = warehouses.find(w => w.id === form.fromWarehouseId);
  const toWh = warehouses.find(w => w.id === form.toWarehouseId);
  const isCrossDN = fromWh && toWh && fromWh.enterpriseId && toWh.enterpriseId
    && fromWh.enterpriseId !== toWh.enterpriseId;

  // Ownership guard: at least one warehouse must belong to the user's enterprise
  const myEntId = currentUser?.enterpriseId;
  const isBlockedBothForeign = !!(fromWh?.enterpriseId && toWh?.enterpriseId
    && myEntId
    && fromWh.enterpriseId !== myEntId
    && toWh.enterpriseId !== myEntId);

  const handleSave = async () => {
    if (!form.fromWarehouseId || !form.toWarehouseId)
      return setError('Vui lòng chọn kho lấy và kho giao hàng');
    if (form.fromWarehouseId === form.toWarehouseId)
      return setError('Kho lấy và kho giao không thể giống nhau');
    if (isBlockedBothForeign)
      return setError('Không thể tạo đơn: cả 2 kho đều không thuộc DN bạn. Ít nhất 1 kho phải của DN bạn.');
    if (!form.cargoName.trim())
      return setError('Vui lòng nhập tên hàng hóa');
    if (isCrossDN) {
      const hasHandover =
        (form.handoverMode === 'dock' && form.handoverDockId) ||
        (form.handoverMode === 'warehouse' && form.handoverWarehouseId) ||
        (form.handoverMode === 'map' && form.handoverLat && form.handoverLng) ||
        form.handoverAddress.trim();
      if (!hasHandover)
        return setError('Vui lòng chọn điểm trung chuyển');
    }

    setSaving(true); setError('');
    try {
      await onSave({
        fromWarehouseId: form.fromWarehouseId,
        fromWarehouseName: fromWh?.name || '',
        toWarehouseId: form.toWarehouseId,
        toWarehouseName: toWh?.name || '',
        cargoName: form.cargoName.trim(),
        cargoWeight: parseFloat(form.cargoWeight) || 0,
        cargoVolume: parseFloat(form.cargoVolume) || 0,
        cargoUnit: form.cargoUnit,
        cargoNotes: form.cargoNotes.trim(),
        enterpriseId: currentUser?.enterpriseId || null,
        requestedDate: form.requestedDate || null,
        handoverAddress: form.handoverAddress.trim() || null,
        handoverDockId: form.handoverMode === 'dock' ? (form.handoverDockId || null) : null,
        handoverWarehouseId: form.handoverMode === 'warehouse' ? (form.handoverWarehouseId || null) : null,
        handoverLat: form.handoverMode === 'map' ? form.handoverLat : null,
        handoverLng: form.handoverMode === 'map' ? form.handoverLng : null,
      });
    } catch (err) {
      setError(err.response?.data?.error || err.message);
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal animate-slide-up">
        <div className="modal-header">
          <div className="modal-title"><Plus size={18} color="var(--accent-primary)" /> Tạo đơn vận chuyển</div>
          <button className="btn btn-ghost btn-icon" onClick={onClose}>×</button>
        </div>
        <div className="modal-body">
          {error && (
            <div style={{ color: 'var(--danger)', fontSize: '0.82rem', background: 'rgba(239,68,68,0.08)', padding: '8px 12px', borderRadius: 'var(--radius-md)', marginBottom: 14 }}>
              ⚠ {error}
            </div>
          )}
          <div className="form-grid" style={{ gap: 14 }}>
            <div className="input-group">
              <label className="input-label">Kho lấy hàng <span className="required">*</span></label>
              <select className="input" value={form.fromWarehouseId} onChange={e => setField('fromWarehouseId', e.target.value)} id="from-warehouse">
                <option value="">-- Chọn kho lấy hàng --</option>
                {warehouses.map(w => <option key={w.id} value={w.id}>{w.name} ({w.district})</option>)}
              </select>
            </div>
            <div className="input-group">
              <label className="input-label">Kho giao hàng <span className="required">*</span></label>
              <select className="input" value={form.toWarehouseId} onChange={e => setField('toWarehouseId', e.target.value)} id="to-warehouse">
                <option value="">-- Chọn kho giao hàng --</option>
                {warehouses.filter(w => w.id !== form.fromWarehouseId).map(w => (
                  <option key={w.id} value={w.id}>{w.name} ({w.district})</option>
                ))}
              </select>
            </div>

            {isBlockedBothForeign && (
              <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.4)', borderRadius: 'var(--radius-md)', padding: '10px 14px', fontSize: '0.82rem' }}>
                <div style={{ color: 'var(--danger)', fontWeight: 700 }}>🚫 Không được phép</div>
                <div style={{ color: 'var(--text-secondary)', marginTop: 4 }}>
                  Cả 2 kho đều không thuộc doanh nghiệp của bạn. Ít nhất 1 kho phải là của DN bạn.
                </div>
              </div>
            )}

            {isCrossDN && !isBlockedBothForeign && (
              <div style={{ background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)', borderRadius: 'var(--radius-md)', padding: '10px 14px', fontSize: '0.82rem' }}>
                <div style={{ color: 'var(--warning)', fontWeight: 700, marginBottom: 6 }}>⚠️ Đơn cross-DN</div>
                <div style={{ color: 'var(--text-secondary)', marginBottom: 10 }}>
                  Kho lấy và kho giao thuộc 2 doanh nghiệp khác nhau. Hệ thống sẽ tự động tạo <strong>2 đơn</strong> qua điểm trung chuyển.
                </div>

                {/* Mode tabs */}
                <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
                  {[
                    { key: 'dock', icon: '🏭', label: 'Bến bãi' },
                    { key: 'warehouse', icon: '🏢', label: 'Kho có sẵn' },
                    { key: 'map', icon: '🗺️', label: 'Chọn trên bản đồ' },
                  ].map(tab => (
                    <button key={tab.key} type="button"
                      onClick={() => setField('handoverMode', tab.key)}
                      style={{
                        flex: 1, padding: '6px 4px', border: '1px solid',
                        borderRadius: 'var(--radius-sm)', fontSize: '0.75rem', fontWeight: 600,
                        cursor: 'pointer', transition: 'all 0.15s',
                        background: form.handoverMode === tab.key ? 'rgba(245,158,11,0.25)' : 'transparent',
                        borderColor: form.handoverMode === tab.key ? 'var(--warning)' : 'rgba(255,255,255,0.12)',
                        color: form.handoverMode === tab.key ? 'var(--warning)' : 'var(--text-secondary)',
                      }}>
                      {tab.icon} {tab.label}
                    </button>
                  ))}
                </div>

                {/* Mode: Dock */}
                {form.handoverMode === 'dock' && (
                  <div className="input-group" style={{ marginBottom: 4 }}>
                    <label className="input-label">Chọn bến bãi <span style={{ fontSize: '0.68rem', color: 'var(--success)', marginLeft: 4 }}>📍 có tọa độ MAP</span></label>
                    {docks.length > 0 ? (
                      <select className="input" value={form.handoverDockId}
                        onChange={e => {
                          const dock = docks.find(d => d.id === e.target.value);
                          setField('handoverDockId', e.target.value);
                          setField('handoverAddress', dock ? (dock.address || dock.name) : '');
                        }} id="handover-dock">
                        <option value="">-- Chọn bến bãi --</option>
                        {docks.map(d => (
                          <option key={d.id} value={d.id}>{d.name}{d.address ? ` — ${d.address}` : ''}</option>
                        ))}
                      </select>
                    ) : (
                      <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem', padding: '8px 0' }}>
                        Chưa có bến bãi nào. Admin cần thêm trước.
                      </div>
                    )}
                  </div>
                )}

                {/* Mode: Warehouse */}
                {form.handoverMode === 'warehouse' && (
                  <div className="input-group" style={{ marginBottom: 4 }}>
                    <label className="input-label">Chọn kho trung chuyển <span style={{ fontSize: '0.68rem', color: 'var(--success)', marginLeft: 4 }}>📍 có tọa độ MAP</span></label>
                    <select className="input" value={form.handoverWarehouseId}
                      onChange={e => {
                        const wh = warehouses.find(w => w.id === e.target.value);
                        setField('handoverWarehouseId', e.target.value);
                        setField('handoverAddress', wh ? (wh.fullAddress || wh.name) : '');
                      }} id="handover-warehouse">
                      <option value="">-- Chọn kho làm điểm trung chuyển --</option>
                      {warehouses
                        .filter(w => w.id !== form.fromWarehouseId && w.id !== form.toWarehouseId && w.lat && w.lng)
                        .map(w => (
                          <option key={w.id} value={w.id}>{w.name} ({w.district || w.province})</option>
                        ))}
                    </select>
                    {warehouses.filter(w => w.id !== form.fromWarehouseId && w.id !== form.toWarehouseId && w.lat && w.lng).length === 0 && (
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Không có kho nào có tọa độ ngoài kho đã chọn</span>
                    )}
                  </div>
                )}

                {/* Mode: Map picker */}
                {form.handoverMode === 'map' && (
                  <HandoverMapPicker
                    warehouses={warehouses}
                    docks={docks}
                    fromWarehouse={fromWh}
                    toWarehouse={toWh}
                    value={{ lat: form.handoverLat, lng: form.handoverLng, address: form.handoverAddress }}
                    onChange={({ lat, lng, address }) => {
                      setField('handoverLat', lat);
                      setField('handoverLng', lng);
                      setField('handoverAddress', address);
                      setField('handoverDockId', '');
                      setField('handoverWarehouseId', '');
                    }}
                  />
                )}

                {/* Selected point preview */}
                {form.handoverAddress && (
                  <div style={{ marginTop: 8, fontSize: '0.75rem', color: 'var(--text-secondary)', background: 'rgba(255,255,255,0.04)', padding: '6px 10px', borderRadius: 'var(--radius-sm)' }}>
                    📍 <strong>Điểm trung chuyển:</strong> {form.handoverAddress}
                    {form.handoverLat && form.handoverLng && (
                      <span style={{ color: 'var(--success)', marginLeft: 6 }}>✓ {parseFloat(form.handoverLat).toFixed(5)}, {parseFloat(form.handoverLng).toFixed(5)}</span>
                    )}
                    {!form.handoverLat && !form.handoverDockId && !form.handoverWarehouseId && (
                      <span style={{ color: 'var(--warning)', marginLeft: 6 }}>⚠️ Không có tọa độ MAP</span>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="form-grid form-grid-2">
              <div className="input-group">
                <label className="input-label">Tên hàng hóa <span className="required">*</span></label>
                <input className="input" value={form.cargoName} onChange={e => setField('cargoName', e.target.value)} placeholder="VD: Thực phẩm đông lạnh" id="cargo-name" />
              </div>
              <div className="input-group">
                <label className="input-label">Đơn vị tính</label>
                <select className="input" value={form.cargoUnit} onChange={e => setField('cargoUnit', e.target.value)}>
                  <option value="pallet">Pallet</option>
                  <option value="thung">Thùng</option>
                  <option value="kg">Kilogram</option>
                  <option value="tan">Tấn</option>
                </select>
              </div>
            </div>

            <div className="form-grid form-grid-2">
              <div className="input-group">
                <label className="input-label">Khối lượng (tấn)</label>
                <input type="number" className="input" value={form.cargoWeight} onChange={e => setField('cargoWeight', e.target.value)} placeholder="0.0" step="0.1" min="0" id="cargo-weight" />
                <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: 2 }}>Trọng lượng thực tế hàng hóa</span>
              </div>
              <div className="input-group">
                <label className="input-label">
                  {form.cargoUnit === 'pallet' ? 'Số lượng pallet' : 'Thể tích (m³)'}
                </label>
                <input type="number" className="input" value={form.cargoVolume} onChange={e => setField('cargoVolume', e.target.value)}
                  placeholder={form.cargoUnit === 'pallet' ? '10' : '0.0'}
                  step={form.cargoUnit === 'pallet' ? '1' : '0.1'} min="0" id="cargo-volume" />
                <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: 2 }}>
                  {form.cargoUnit === 'pallet' ? '1 pallet EU ≈ 1.8m³ (1.2×1.0×1.5m)' : 'Thể tích hàng hóa chiếm chỗ'}
                </span>
              </div>
            </div>

            <div className="input-group">
              <label className="input-label">Ngày yêu cầu lấy hàng</label>
              <input type="date" className="input" value={form.requestedDate} onChange={e => setField('requestedDate', e.target.value)} id="pickup-date" />
            </div>

            <div className="input-group">
              <label className="input-label">Ghi chú hàng hóa</label>
              <textarea className="input" value={form.cargoNotes} onChange={e => setField('cargoNotes', e.target.value)} placeholder="Điều kiện bảo quản, yêu cầu đặc biệt..." rows={3} id="order-notes" />
            </div>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary" onClick={handleSave} disabled={saving} id="submit-order-btn">
            {saving ? 'Đang tạo...' : <><Plus size={15} /> Tạo đơn</>}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── HandoverMapPicker ────────────────────────────────────────────────────────
// Inline Leaflet map for selecting a cross-DN handover point.
// Shows existing warehouses (blue) + docks (yellow) as clickable markers.
// Click anywhere else → drop a red pin + Nominatim reverse-geocode for address.
function HandoverMapPicker({ warehouses, docks, fromWarehouse, toWarehouse, value, onChange }) {
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const pinRef = useRef(null);
  const [geocoding, setGeocoding] = useState(false);
  const [manualAddress, setManualAddress] = useState(value.address || '');

  useEffect(() => {
    let destroyed = false;
    const initMap = async () => {
      if (destroyed || mapRef.current || !mapContainerRef.current) return;
      const L = (await import('leaflet')).default;
      await import('leaflet/dist/leaflet.css');
      if (destroyed) return;

      // Center between from/to warehouses, or default HCM
      const centerLat = fromWarehouse?.lat && toWarehouse?.lat
        ? (parseFloat(fromWarehouse.lat) + parseFloat(toWarehouse.lat)) / 2
        : 10.8231;
      const centerLng = fromWarehouse?.lng && toWarehouse?.lng
        ? (parseFloat(fromWarehouse.lng) + parseFloat(toWarehouse.lng)) / 2
        : 106.6297;

      const map = L.map(mapContainerRef.current, {
        center: [centerLat, centerLng], zoom: 10, zoomControl: true,
      });
      L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '© OpenStreetMap © CARTO', maxZoom: 19,
      }).addTo(map);

      // Draw from/to lines for context
      if (fromWarehouse?.lat && fromWarehouse?.lng && toWarehouse?.lat && toWarehouse?.lng) {
        L.polyline([
          [parseFloat(fromWarehouse.lat), parseFloat(fromWarehouse.lng)],
          [parseFloat(toWarehouse.lat), parseFloat(toWarehouse.lng)],
        ], { color: '#64748b', weight: 1.5, dashArray: '6,6', opacity: 0.5 }).addTo(map);
      }

      // Existing warehouse markers (blue)
      warehouses.forEach(w => {
        if (!w.lat || !w.lng || isNaN(w.lat) || isNaN(w.lng)) return;
        const isEndpoint = w.id === fromWarehouse?.id || w.id === toWarehouse?.id;
        const color = isEndpoint ? '#10B981' : '#38BDF8';
        const icon = L.divIcon({
          className: '',
          html: `<div style="background:${color};width:22px;height:22px;border-radius:50%;border:2px solid rgba(255,255,255,0.4);display:flex;align-items:center;justify-content:center;font-size:11px;color:#fff;box-shadow:0 2px 6px ${color}99;">🏢</div>`,
          iconSize: [22, 22], iconAnchor: [11, 11],
        });
        L.marker([parseFloat(w.lat), parseFloat(w.lng)], { icon })
          .addTo(map)
          .bindPopup(`<b>${w.name}</b><br/>${w.fullAddress || w.district || ''}`)
          .on('click', () => {
            placePin(L, map, parseFloat(w.lat), parseFloat(w.lng), w.fullAddress || w.name);
          });
      });

      // Existing dock markers (yellow)
      docks.forEach(d => {
        if (!d.lat || !d.lng || isNaN(d.lat) || isNaN(d.lng)) return;
        const icon = L.divIcon({
          className: '',
          html: `<div style="background:#F59E0B;width:22px;height:22px;border-radius:50%;border:2px solid rgba(255,255,255,0.4);display:flex;align-items:center;justify-content:center;font-size:11px;color:#fff;box-shadow:0 2px 6px #F59E0B99;">🏭</div>`,
          iconSize: [22, 22], iconAnchor: [11, 11],
        });
        L.marker([parseFloat(d.lat), parseFloat(d.lng)], { icon })
          .addTo(map)
          .bindPopup(`<b>${d.name}</b><br/>${d.address || ''}`)
          .on('click', () => {
            placePin(L, map, parseFloat(d.lat), parseFloat(d.lng), d.address || d.name);
          });
      });

      // Restore existing pin if value already set
      if (value.lat && value.lng) {
        placePin(L, map, value.lat, value.lng, value.address || '', false);
      }

      // Click on map → drop pin + reverse geocode
      map.on('click', async (e) => {
        const { lat, lng } = e.latlng;
        placePin(L, map, lat, lng, '');
        setGeocoding(true);
        try {
          const r = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&accept-language=vi`,
            { headers: { 'Accept-Language': 'vi' } }
          );
          const data = await r.json();
          const addr = data.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
          setManualAddress(addr);
          onChange({ lat, lng, address: addr });
          if (pinRef.current) pinRef.current.setPopupContent(`<b>Điểm trung chuyển</b><br/>${addr}`).openPopup();
        } catch {
          const addr = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
          setManualAddress(addr);
          onChange({ lat, lng, address: addr });
        } finally { setGeocoding(false); }
      });

      function placePin(L, map, lat, lng, address, fireOnChange = true) {
        if (pinRef.current) map.removeLayer(pinRef.current);
        const pinIcon = L.divIcon({
          className: '',
          html: `<div style="background:#EF4444;width:26px;height:26px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);border:2px solid rgba(255,255,255,0.5);box-shadow:0 2px 8px #EF444499;"></div>`,
          iconSize: [26, 26], iconAnchor: [13, 26],
        });
        const marker = L.marker([lat, lng], { icon: pinIcon, draggable: true }).addTo(map);
        marker.bindPopup(`<b>Điểm trung chuyển</b><br/>${address}`).openPopup();
        marker.on('dragend', async (ev) => {
          const { lat: newLat, lng: newLng } = ev.target.getLatLng();
          setGeocoding(true);
          try {
            const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${newLat}&lon=${newLng}&accept-language=vi`);
            const data = await r.json();
            const addr = data.display_name || `${newLat.toFixed(5)}, ${newLng.toFixed(5)}`;
            setManualAddress(addr);
            onChange({ lat: newLat, lng: newLng, address: addr });
            marker.setPopupContent(`<b>Điểm trung chuyển</b><br/>${addr}`).openPopup();
          } catch {
            onChange({ lat: newLat, lng: newLng, address: `${newLat.toFixed(5)}, ${newLng.toFixed(5)}` });
          } finally { setGeocoding(false); }
        });
        pinRef.current = marker;
        if (fireOnChange) onChange({ lat, lng, address });
      }

      mapRef.current = { map, L, placePin };
    };
    initMap();
    return () => { destroyed = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Geocode typed address (forward geocode)
  const handleGeocode = async () => {
    if (!manualAddress.trim() || !mapRef.current) return;
    setGeocoding(true);
    try {
      const r = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(manualAddress)}&countrycodes=vn&limit=1&accept-language=vi`
      );
      const data = await r.json();
      if (data[0]) {
        const lat = parseFloat(data[0].lat), lng = parseFloat(data[0].lon);
        const { map, L, placePin } = mapRef.current;
        placePin(L, map, lat, lng, data[0].display_name);
        setManualAddress(data[0].display_name);
        onChange({ lat, lng, address: data[0].display_name });
        map.setView([lat, lng], 15);
      } else {
        // No coords found — save address-only
        onChange({ lat: null, lng: null, address: manualAddress });
      }
    } catch { onChange({ lat: null, lng: null, address: manualAddress }); }
    finally { setGeocoding(false); }
  };

  return (
    <div>
      {/* Leaflet map */}
      <div ref={mapContainerRef} style={{ width: '100%', height: 280, borderRadius: 'var(--radius-sm)', overflow: 'hidden', border: '1px solid rgba(255,255,255,0.1)', marginBottom: 8 }} />
      <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: 8 }}>
        🟢 Kho điểm đầu/cuối · 🔵 Kho khác · 🟡 Bến bãi · Click trên bản đồ để đặt điểm · Kéo ghim để điều chỉnh
      </div>
      {/* Address search */}
      <div style={{ display: 'flex', gap: 6 }}>
        <input className="input" style={{ flex: 1, fontSize: '0.8rem' }}
          value={manualAddress}
          onChange={e => setManualAddress(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleGeocode()}
          placeholder="Nhập địa chỉ rồi nhấn Tìm kiếm..."
        />
        <button type="button" className="btn btn-secondary btn-sm"
          onClick={handleGeocode} disabled={geocoding}
          style={{ whiteSpace: 'nowrap', fontSize: '0.78rem' }}>
          {geocoding ? '...' : '🔍 Tìm'}
        </button>
      </div>
      {value.lat && value.lng && (
        <div style={{ fontSize: '0.7rem', color: 'var(--success)', marginTop: 4 }}>
          ✓ Tọa độ: {parseFloat(value.lat).toFixed(5)}, {parseFloat(value.lng).toFixed(5)}
        </div>
      )}
    </div>
  );
}