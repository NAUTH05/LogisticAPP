// src/App.jsx
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { SocketProvider } from './contexts/SocketContext';
import Sidebar from './components/layout/Sidebar';
import Header from './components/layout/Header';
import LoginPage from './pages/LoginPage';
import MapPage from './pages/MapPage';
import WarehousePage from './pages/WarehousePage';
import WarehouseDetailPage from './pages/WarehouseDetailPage';
import OrderPage from './pages/OrderPage';
import TransportPage from './pages/TransportPage';
import AdminPage from './pages/AdminPage';
import EnterpriseStaffPage from './pages/EnterpriseStaffPage';
import DriverRoutePage from './pages/DriverRoutePage';

// Global micro-styles
const globalStyle = document.createElement('style');
globalStyle.textContent = `
  .input-error { border-color: var(--danger) !important; }
  .input-err-msg { font-size: 0.72rem; color: var(--danger); margin-top: 4px; display: block; }
  .badge-sm { font-size: 0.65rem !important; padding: 2px 7px !important; }
  .truncate { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .text-xs { font-size: 0.72rem; }
  .text-muted { color: var(--text-muted); }
  .text-secondary { color: var(--text-secondary); }
  .text-sm { font-size: 0.82rem; }
  .btn-success { background: var(--success-light); color: var(--success); border: 1px solid rgba(16,185,129,0.2); }
  .btn-success:hover { background: rgba(16,185,129,0.2); }
  .user-mini-avatar {
    width: 34px; height: 34px; border-radius: var(--radius-md);
    background: var(--accent-primary-light); color: var(--accent-primary);
    font-weight: 800; font-size: 0.75rem;
    display: flex; align-items: center; justify-content: center;
    flex-shrink: 0; letter-spacing: 0.03em;
  }
  .tab-btn {
    display: inline-flex; align-items: center; gap: 6px;
    padding: 5px 12px; border-radius: var(--radius-md);
    font-size: 0.82rem; font-weight: 600; color: var(--text-muted);
    transition: all 0.15s;
  }
  .tab-btn.active {
    background: var(--accent-primary-light);
    color: var(--accent-primary);
  }
`;
document.head.appendChild(globalStyle);

function ProtectedLayout() {
  const { currentUser, loading } = useAuth();

  if (loading) {
    return (
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        height: '100vh', flexDirection: 'column', gap: 16,
        background: 'var(--bg-primary)',
      }}>
        <div className="loading-spinner" style={{ width: 44, height: 44, borderWidth: 3 }} />
        <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem', letterSpacing: '0.05em' }}>
          Đang tải LumenLog...
        </span>
      </div>
    );
  }

  if (!currentUser) return <Navigate to="/login" replace />;

  return (
    <div className="app-layout">
      <Sidebar />
      <div className="main-content">
        <Header />
        <Routes>
          <Route path="/map" element={<div className="page-content no-padding"><MapPage /></div>} />
          <Route path="/warehouses" element={<div className="page-content"><WarehousePage /></div>} />
          <Route path="/warehouses/:id" element={<div className="page-content"><WarehouseDetailPage /></div>} />
          <Route path="/transport" element={<div className="page-content"><TransportPage /></div>} />
          <Route path="/orders" element={<div className="page-content"><OrderPage /></div>} />
          <Route path="/driver-route" element={<div className="page-content no-padding"><DriverRoutePage /></div>} />
          <Route path="/my-staff" element={<div className="page-content"><EnterpriseStaffPage /></div>} />
          <Route path="/admin/enterprises" element={<div className="page-content"><AdminPage defaultTab="enterprises" /></div>} />
          <Route path="/admin/users" element={<div className="page-content"><AdminPage defaultTab="users" /></div>} />
          <Route path="/admin/docks" element={<div className="page-content"><AdminPage defaultTab="docks" /></div>} />
          <Route path="*" element={<Navigate to="/map" replace />} />
        </Routes>
      </div>
    </div>
  );
}

function AppRoutes() {
  const { currentUser } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={currentUser ? <Navigate to="/map" replace /> : <LoginPage />} />
      <Route path="/*" element={<ProtectedLayout />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <SocketProvider>
          <AppRoutes />
        </SocketProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
