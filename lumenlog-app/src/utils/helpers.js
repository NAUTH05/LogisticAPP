// src/utils/helpers.js — Utility functions (no mock data)

export const getWarehouseStatus = (warehouse) => {
  const pct = (warehouse.usedCapacity / warehouse.totalCapacity) * 100;
  if (pct >= 100) return { label: 'Hết chỗ', color: 'danger', key: 'full' };
  if (pct >= 80) return { label: 'Gần hết', color: 'warning', key: 'almost' };
  return { label: 'Còn trống', color: 'success', key: 'available' };
};

export const getFillPercent = (warehouse) =>
  Math.round((warehouse.usedCapacity / warehouse.totalCapacity) * 100);

export const getOrderStatusConfig = (status) => {
  const map = {
    pending:    { label: 'Chờ xác nhận', color: 'warning', badgeClass: 'badge-warning' },
    approved:   { label: 'Đã duyệt', color: 'info', badgeClass: 'badge-info' },
    accepted:   { label: 'Đã ghép xe', color: 'accent', badgeClass: 'badge-accent' },
    in_transit: { label: 'Đang vận chuyển', color: 'warning', badgeClass: 'badge-warning' },
    delivered:  { label: 'Đã giao', color: 'success', badgeClass: 'badge-success' },
    cancelled:  { label: 'Đã hủy', color: 'danger', badgeClass: 'badge-danger' },
  };
  return map[status] || { label: status, color: 'muted', badgeClass: 'badge-muted' };
};

export const formatFileSize = (bytes) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export const formatDate = (dateStr) => {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

export const formatDateTime = (dateStr) => {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};
