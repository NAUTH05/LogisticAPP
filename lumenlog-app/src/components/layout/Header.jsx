// src/components/layout/Header.jsx
import { useState, useRef, useEffect } from 'react';
import { Bell, Check, Package } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import useAppStore from '../../store/useAppStore';
import './Header.css';
import { formatDistanceToNow } from 'date-fns';
import { vi } from 'date-fns/locale';

const PAGE_TITLES = {
  '/map': { title: 'Bản đồ Kho', subtitle: 'Xem toàn bộ kho và cảng trên bản đồ' },
  '/warehouses': { title: 'Quản lý Kho hàng', subtitle: 'Quản lý danh sách và trạng thái kho' },
  '/transport': { title: 'Quản lý Vận tải', subtitle: 'Kết nối nhu cầu vận chuyển với năng lực vận tải' },
  '/orders': { title: 'Quản lý Đơn hàng', subtitle: 'Theo dõi và quản lý toàn bộ đơn vận chuyển' },
  '/admin/enterprises': { title: 'Quản lý Doanh nghiệp', subtitle: 'Danh sách và phân quyền doanh nghiệp' },
  '/admin/users': { title: 'Quản lý Người dùng', subtitle: 'Danh sách tài khoản và phân quyền' },
  '/admin/docks': { title: 'Quản lý Cảng / Dock', subtitle: 'Các điểm trung chuyển trên bản đồ' },
  '/driver-route': { title: 'Tuyến đường giao hàng', subtitle: 'Xem tuyến đường và điểm dừng trên bản đồ' },
};

export default function Header() {
  const location = useLocation();
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const { notifications, markNotificationRead, markAllRead, getUnreadCount } = useAppStore();
  const [showNotif, setShowNotif] = useState(false);
  const notifRef = useRef(null);
  const unread = getUnreadCount();

  const pageInfo = PAGE_TITLES[location.pathname] ||
    { title: 'LumenLog', subtitle: 'Hệ thống logistics thông minh' };

  useEffect(() => {
    const handler = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setShowNotif(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const notifTypeIcon = (type) => {
    if (type === 'order_new') return '📦';
    if (type === 'order_delivered') return '✅';
    if (type === 'delivery_request') return '⏳';
    if (type === 'warehouse_update') return '🏭';
    if (type === 'order_status') return '🚚';
    return '🔔';
  };

  // Fix 5: click notification → navigate to the relevant page
  const handleNotifClick = (n) => {
    markNotificationRead(n.id);
    // Order-related notifications → go to /orders
    if (['order_new', 'order_delivered', 'order_status', 'delivery_request'].includes(n.type)) {
      navigate('/orders');
    }
    setShowNotif(false);
  };

  return (
    <header className="app-header">
      <div className="header-left">
        <div className="header-page-info">
          <h1 className="header-title">{pageInfo.title}</h1>
          <p className="header-subtitle">{pageInfo.subtitle}</p>
        </div>
      </div>

      <div className="header-right">
        {/* Notification Bell */}
        <div className="notif-wrapper" ref={notifRef}>
          <button
            className={`notif-btn ${unread > 0 ? 'has-unread' : ''}`}
            onClick={() => setShowNotif(v => !v)}
            title="Thông báo"
            id="notification-bell"
          >
            <Bell size={18} />
            {unread > 0 && (
              <span className="notif-badge">{unread > 9 ? '9+' : unread}</span>
            )}
          </button>

          {showNotif && (
            <div className="notif-dropdown animate-slide-up">
              <div className="notif-header">
                <span className="notif-title">Thông báo</span>
                {unread > 0 && (
                  <button className="notif-mark-all" onClick={markAllRead}>
                    <Check size={13} /> Đọc tất cả
                  </button>
                )}
              </div>
              <div className="notif-list">
                {notifications.length === 0 ? (
                  <div className="notif-empty">Không có thông báo mới</div>
                ) : (
                  notifications.map(n => (
                    <div
                      key={n.id}
                      className={`notif-item ${!n.isRead ? 'unread' : ''} ${['order_new','order_delivered','order_status','delivery_request'].includes(n.type) ? 'clickable' : ''}`}
                      onClick={() => handleNotifClick(n)}
                      style={{ cursor: 'pointer' }}
                    >
                      <div className="notif-item-icon">{notifTypeIcon(n.type)}</div>
                      <div className="notif-item-body">
                        <div className="notif-item-title">{n.title}</div>
                        <div className="notif-item-msg">{n.message}</div>
                        <div className="notif-item-time">
                          {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true, locale: vi })}
                        </div>
                        {['order_new','order_delivered','order_status','delivery_request'].includes(n.type) && (
                          <div style={{ fontSize: '0.68rem', color: 'var(--accent-primary)', marginTop: 2 }}>
                            → Xem đơn hàng
                          </div>
                        )}
                      </div>
                      {!n.isRead && <div className="notif-dot" />}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

