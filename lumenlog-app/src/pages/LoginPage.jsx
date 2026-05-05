// src/pages/LoginPage.jsx
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Package, Eye, EyeOff, ArrowRight, ShieldCheck, Truck, Building2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import './LoginPage.css';

const DEMO_ROLE_ICONS = {
  ADMIN: ShieldCheck,
  USER_MANAGER: Building2,
  USER_DRIVER: Truck,
};

const DEMO_ROLE_COLORS = {
  ADMIN: 'gold',
  USER_MANAGER: 'blue',
  USER_DRIVER: 'green',
};

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate('/map');
    } catch (err) {
      setError(err.message || 'Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin.');
    } finally {
      setLoading(false);
    }
  };

  const quickFill = (email, pass) => { setEmail(email); setPassword(pass); };

  return (
    <div className="login-page">
      {/* Animated Background */}
      <div className="login-bg">
        <div className="login-orb orb-1" />
        <div className="login-orb orb-2" />
        <div className="login-orb orb-3" />
        <div className="login-grid" />
      </div>

      <div className="login-container">
        {/* Left Panel — Brand */}
        <div className="login-brand-panel">
          <div className="brand-logo-lg">
            <Package size={40} color="white" />
          </div>
          <h1 className="brand-name-lg">LumenLog</h1>
          <p className="brand-desc">
            Hệ thống quản lý logistics và vận chuyển hàng hóa thông minh — Kết nối kho, đơn hàng và vận tải theo thời gian thực.
          </p>
          <div className="brand-features">
            {['Bản đồ kho thời gian thực', 'Quản lý đơn vận chuyển', 'Thông báo tức thì', 'Phân quyền Enterprise'].map(f => (
              <div key={f} className="brand-feature">
                <span className="feature-check">✓</span>
                <span>{f}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right Panel — Login Form */}
        <div className="login-form-panel">
          <div className="login-card">
            <div className="login-card-header">
              <h2 className="login-heading">Đăng nhập hệ thống</h2>
              <p className="login-subheading">Chào mừng trở lại LumenLog</p>
            </div>

            {/* Quick Fill Accounts */}
            <div className="demo-section">
              <div className="demo-label">Tài khoản mẫu:</div>
              <div className="demo-accounts">
                <button className="demo-btn demo-gold" onClick={() => quickFill('admin@lumenlog.vn', 'lumenlog.vn123')} id="quick-admin">
                  <ShieldCheck size={14} /><span>Admin</span>
                </button>
                <button className="demo-btn demo-blue" onClick={() => quickFill('manager1@lumenlog.vn', 'Manager@123')} id="quick-manager1">
                  <Building2 size={14} /><span>Chủ DN 1</span>
                </button>
                <button className="demo-btn demo-blue" onClick={() => quickFill('owner2@lumenlog.vn', 'Owner@123')} id="quick-owner2">
                  <Building2 size={14} /><span>Chủ DN 2</span>
                </button>
                <button className="demo-btn demo-cyan" onClick={() => quickFill('manager2@lumenlog.vn', 'Manager@123')} id="quick-manager2">
                  <Package size={14} /><span>Điều phối</span>
                </button>
                <button className="demo-btn demo-green" onClick={() => quickFill('driver1@lumenlog.vn', 'Driver@123')} id="quick-driver1">
                  <Truck size={14} /><span>Tài xế 1</span>
                </button>
                <button className="demo-btn demo-green" onClick={() => quickFill('driver2@lumenlog.vn', 'Driver@123')} id="quick-driver2">
                  <Truck size={14} /><span>Tài xế 2</span>
                </button>
                <button className="demo-btn demo-green" onClick={() => quickFill('driver3@lumenlog.vn', 'Driver@123')} id="quick-driver3">
                  <Truck size={14} /><span>Tài xế 3</span>
                </button>
              </div>
            </div>

            <div className="login-divider">
              <span>hoặc đăng nhập bằng tài khoản</span>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="login-form">
              {error && (
                <div className="login-error">
                  <span>⚠️</span> {error}
                </div>
              )}

              <div className="input-group">
                <label className="input-label" htmlFor="email">Email</label>
                <input
                  id="email"
                  type="email"
                  className="input"
                  placeholder="example@lumenlog.vn"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                />
              </div>

              <div className="input-group">
                <label className="input-label" htmlFor="password">Mật khẩu</label>
                <div className="pw-wrapper">
                  <input
                    id="password"
                    type={showPw ? 'text' : 'password'}
                    className="input"
                    placeholder="Nhập mật khẩu"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    className="pw-toggle"
                    onClick={() => setShowPw(v => !v)}
                    tabIndex={-1}
                  >
                    {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="btn btn-primary btn-full btn-lg login-submit"
                disabled={loading}
                id="login-submit-btn"
              >
                {loading ? (
                  <span className="loading-spinner" />
                ) : (
                  <>
                    <ArrowRight size={18} />
                    Đăng nhập
                  </>
                )}
              </button>
            </form>

            <p className="login-footer">
              © 2025 LumenLog Vietnam · Hệ thống bảo mật
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
