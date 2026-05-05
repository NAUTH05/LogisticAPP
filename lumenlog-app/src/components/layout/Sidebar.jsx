// src/components/layout/Sidebar.jsx
import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Map, Package, Truck, ClipboardList,
  Settings, LogOut, ChevronLeft, ChevronRight,
  LayoutDashboard, Building2, Users, Anchor, UserCheck, Navigation
} from 'lucide-react';
import './Sidebar.css';
import { useAuth } from '../../contexts/AuthContext';
import useAppStore from '../../store/useAppStore';
import ProfileModal from '../profile/ProfileModal';

const NAV_ITEMS = [
  { path: '/map', label: 'Bản đồ Kho', icon: Map, tooltip: 'Bản đồ' },
  { path: '/warehouses', label: 'Quản lý Kho', icon: Package, tooltip: 'Kho hàng' },
  { path: '/transport', label: 'Vận tải', icon: Truck, tooltip: 'Vận tải' },
  { path: '/orders', label: 'Đơn hàng', icon: ClipboardList, tooltip: 'Đơn hàng', badge: true },
];

const ADMIN_ITEMS = [
  { path: '/admin/enterprises', label: 'Doanh nghiệp', icon: Building2, tooltip: 'DN' },
  { path: '/admin/users', label: 'Người dùng', icon: Users, tooltip: 'Users' },
  { path: '/admin/docks', label: 'Cảng / Dock', icon: Anchor, tooltip: 'Cảng' },
];

const DRIVER_ITEMS = [
  { path: '/driver-route', label: 'Tuyến đường', icon: Navigation, tooltip: 'Route' },
];

export default function Sidebar() {
  const { currentUser, logout, isAdmin, isEnterpriseOwner, getRoleLabel } = useAuth();
  const { sidebarCollapsed, toggleSidebar, notifications } = useAppStore();
  const navigate = useNavigate();
  const unread = notifications.filter(n => !n.isRead).length;
  const [showProfile, setShowProfile] = useState(false);

  const initials = currentUser?.displayName
    ?.split(' ').map(w => w[0]).slice(-2).join('').toUpperCase() || '?';

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <>
      <aside className={`sidebar ${sidebarCollapsed ? 'collapsed' : ''}`}>
      <button className="sidebar-toggle" onClick={toggleSidebar} title={sidebarCollapsed ? 'Mở rộng' : 'Thu gọn'}>
        {sidebarCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
      </button>

      {/* Brand */}
      <div className="sidebar-brand">
        <div className="brand-logo">
          <Package size={20} color="white" />
        </div>
        <div className="brand-text">
          <div className="brand-name">LumenLog</div>
          <div className="brand-tagline">Logistics System</div>
        </div>
      </div>

      {/* User — click to open profile */}
      <div
        className="sidebar-user"
        onClick={() => setShowProfile(true)}
        title="Xem / chỉnh sửa hồ sơ"
        style={{ cursor: 'pointer', transition: 'background 0.15s' }}
        id="sidebar-user-avatar"
      >
        <div className="user-avatar">{initials}</div>
        <div className="user-info">
          <div className="user-name">{currentUser?.displayName || 'Người dùng'}</div>
          <div className="user-role">{getRoleLabel()}</div>
        </div>
      </div>

      {/* Nav */}
      <nav className="sidebar-nav">
        <div className="nav-section">
          {!sidebarCollapsed && <div className="nav-section-label">Hệ thống</div>}
          {NAV_ITEMS.map(item => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              data-tooltip={sidebarCollapsed ? item.tooltip : undefined}
            >
              <span className="nav-icon"><item.icon size={18} /></span>
              <span className="nav-label">{item.label}</span>
              {item.badge && unread > 0 && (
                <span className="nav-badge">{unread > 9 ? '9+' : unread}</span>
              )}
            </NavLink>
          ))}
        </div>

        {isAdmin && (
          <div className="nav-section">
            {!sidebarCollapsed && <div className="nav-section-label">Quản trị</div>}
            {ADMIN_ITEMS.map(item => (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                data-tooltip={sidebarCollapsed ? item.tooltip : undefined}
              >
                <span className="nav-icon"><item.icon size={18} /></span>
                <span className="nav-label">{item.label}</span>
              </NavLink>
            ))}
          </div>
        )}

        {/* Enterprise Manager: Quản lý nhân viên */}
        {!isAdmin && currentUser?.enterpriseId && (
          <div className="nav-section">
            {!sidebarCollapsed && <div className="nav-section-label">Doanh nghiệp</div>}
            <NavLink
              to="/my-staff"
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              data-tooltip={sidebarCollapsed ? 'Nhân viên' : undefined}
            >
              <span className="nav-icon"><UserCheck size={18} /></span>
              <span className="nav-label">Nhân viên</span>
            </NavLink>
          </div>
        )}

        {/* Driver: Tuyến đường */}
        {currentUser?.enterprisePermissions?.includes('DRIVER') && (
          <div className="nav-section">
            {!sidebarCollapsed && <div className="nav-section-label">Tài xế</div>}
            {DRIVER_ITEMS.map(item => (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                data-tooltip={sidebarCollapsed ? item.tooltip : undefined}
              >
                <span className="nav-icon"><item.icon size={18} /></span>
                <span className="nav-label">{item.label}</span>
              </NavLink>
            ))}
          </div>
        )}
      </nav>

      {/* Footer */}
      <div className="sidebar-footer">
        <button className="logout-btn" onClick={handleLogout}>
          <LogOut size={18} />
          <span className="logout-label">Đăng xuất</span>
        </button>
      </div>
    </aside>

    {showProfile && <ProfileModal onClose={() => setShowProfile(false)} />}
  </>
  );
}
