// src/components/profile/ProfileModal.jsx — Notion-style self-profile editor
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { X, User, Mail, Phone, Building2, Shield, Key, Check, AlertCircle, Loader, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { updateMyProfileAPI, changeMyPasswordAPI } from '../../services/api';
import './ProfileModal.css';

const PERM_META = {
  ENTERPRISE_OWNER: { label: 'Chủ DN', color: 'accent', icon: '🏢' },
  CREATE_ORDER:     { label: 'Tạo đơn', color: 'info', icon: '📋' },
  MANAGE_VEHICLE:   { label: 'Quản lý xe', color: 'info', icon: '🚛' },
  ASSIGN_DRIVER:    { label: 'Điều phối', color: 'warning', icon: '🗺️' },
  DRIVER:           { label: 'Tài xế', color: 'success', icon: '🚗' },
};

export default function ProfileModal({ onClose }) {
  const { currentUser, refreshUser, isAdmin, isEnterpriseOwner, getRoleBadge } = useAuth();
  const [tab, setTab] = useState('info'); // 'info' | 'password'
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  // Info form state
  const [displayName, setDisplayName] = useState(currentUser?.displayName || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');

  // Password form state
  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [showPw, setShowPw] = useState(false);

  const initials = (currentUser?.displayName || '?')
    .split(' ').map(w => w[0]).slice(-2).join('').toUpperCase();

  const roleBadge = getRoleBadge();

  const handleSaveInfo = async () => {
    if (!displayName.trim()) { setError('Tên hiển thị không được để trống'); return; }
    setSaving(true); setError(''); setSuccess('');
    try {
      await updateMyProfileAPI({ displayName: displayName.trim(), phone: phone.trim() || null });
      await refreshUser();
      setSuccess('Đã cập nhật thông tin thành công!');
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    } finally { setSaving(false); }
  };

  const handleChangePassword = async () => {
    if (!currentPass || !newPass) { setError('Vui lòng điền đầy đủ mật khẩu'); return; }
    if (newPass.length < 6) { setError('Mật khẩu mới tối thiểu 6 ký tự'); return; }
    if (newPass !== confirmPass) { setError('Mật khẩu xác nhận không khớp'); return; }
    setSaving(true); setError(''); setSuccess('');
    try {
      await changeMyPasswordAPI(currentPass, newPass);
      setSuccess('Đổi mật khẩu thành công!');
      setCurrentPass(''); setNewPass(''); setConfirmPass('');
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    } finally { setSaving(false); }
  };

  const clearMessages = () => { setSuccess(''); setError(''); };

  return createPortal(
    <div className="profile-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="profile-panel">
        {/* Banner */}
        <div className="profile-banner">
          <button className="profile-close-btn" onClick={onClose} id="profile-close">
            <X size={14} />
          </button>
        </div>

        {/* Avatar + Name */}
        <div className="profile-avatar-section">
          <div className="profile-avatar-lg">{initials}</div>
          <div className="profile-name-section">
            <div className="profile-display-name">{currentUser?.displayName}</div>
            <div className="profile-email">{currentUser?.email}</div>
          </div>
          <span className={`badge badge-${roleBadge.color}`} style={{ fontSize: '0.7rem', marginBottom: 6 }}>
            {roleBadge.label}
          </span>
        </div>

        {/* Tab bar */}
        <div style={{ padding: '12px 24px 0' }}>
          <div className="profile-tabs">
            <button className={`profile-tab ${tab === 'info' ? 'active' : ''}`} onClick={() => { setTab('info'); clearMessages(); }}>
              👤 Thông tin
            </button>
            <button className={`profile-tab ${tab === 'password' ? 'active' : ''}`} onClick={() => { setTab('password'); clearMessages(); }}>
              🔑 Mật khẩu
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="profile-body">
          {success && (
            <div className="profile-success"><Check size={14} /> {success}</div>
          )}
          {error && (
            <div className="profile-error"><AlertCircle size={14} /> {error}</div>
          )}

          {tab === 'info' && (
            <>
              {/* Read-only info */}
              <div className="profile-section">
                <div className="profile-section-label">Thông tin hệ thống</div>
                <div className="profile-info-grid">
                  <div className="profile-info-item">
                    <Mail size={14} className="profile-info-icon" />
                    <span className="profile-info-label">Email</span>
                    <span className="profile-info-value">{currentUser?.email}</span>
                  </div>
                  {currentUser?.enterpriseName && (
                    <div className="profile-info-item">
                      <Building2 size={14} className="profile-info-icon" />
                      <span className="profile-info-label">Doanh nghiệp</span>
                      <span className="profile-info-value">{currentUser.enterpriseName}</span>
                    </div>
                  )}
                  <div className="profile-info-item">
                    <Shield size={14} className="profile-info-icon" />
                    <span className="profile-info-label">Quyền hạn</span>
                    <div className="profile-perms" style={{ padding: 0, background: 'none', border: 'none', gap: 4 }}>
                      {isAdmin && <span className="badge badge-warning" style={{ fontSize: '0.65rem' }}>ADMIN</span>}
                      {(currentUser?.enterprisePermissions || []).map(perm => {
                        const m = PERM_META[perm];
                        return m ? (
                          <span key={perm} className={`badge badge-${m.color}`} style={{ fontSize: '0.65rem' }}>
                            {m.icon} {m.label}
                          </span>
                        ) : null;
                      })}
                      {!isAdmin && (!currentUser?.enterprisePermissions?.length) && (
                        <span className="text-xs text-muted">Chưa có quyền đặc biệt</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Editable info */}
              <div className="profile-section">
                <div className="profile-section-label">Chỉnh sửa thông tin</div>
                <div className="profile-edit-form">
                  <div className="input-group">
                    <label className="input-label">Tên hiển thị <span className="required">*</span></label>
                    <input
                      className="input"
                      value={displayName}
                      onChange={e => setDisplayName(e.target.value)}
                      placeholder="Nguyễn Văn A"
                      id="profile-name-input"
                    />
                  </div>
                  <div className="input-group">
                    <label className="input-label">Số điện thoại</label>
                    <input
                      className="input"
                      value={phone}
                      onChange={e => setPhone(e.target.value)}
                      placeholder="0901 234 567"
                      id="profile-phone-input"
                    />
                  </div>
                </div>
              </div>
            </>
          )}

          {tab === 'password' && (
            <div className="profile-section">
              <div className="profile-section-label">Đổi mật khẩu</div>
              <div className="profile-edit-form">
                <div className="input-group">
                  <label className="input-label">Mật khẩu hiện tại <span className="required">*</span></label>
                  <div style={{ position: 'relative' }}>
                    <input
                      className="input"
                      type={showPw ? 'text' : 'password'}
                      value={currentPass}
                      onChange={e => setCurrentPass(e.target.value)}
                      placeholder="••••••••"
                      id="current-pass-input"
                      style={{ paddingRight: 40 }}
                    />
                    <button
                      type="button"
                      style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
                      onClick={() => setShowPw(v => !v)}
                    >
                      {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>
                <div className="input-group">
                  <label className="input-label">Mật khẩu mới <span className="required">*</span></label>
                  <input
                    className="input"
                    type={showPw ? 'text' : 'password'}
                    value={newPass}
                    onChange={e => setNewPass(e.target.value)}
                    placeholder="Tối thiểu 6 ký tự"
                    id="new-pass-input"
                  />
                </div>
                <div className="input-group">
                  <label className="input-label">Xác nhận mật khẩu mới <span className="required">*</span></label>
                  <input
                    className="input"
                    type={showPw ? 'text' : 'password'}
                    value={confirmPass}
                    onChange={e => setConfirmPass(e.target.value)}
                    placeholder="Nhập lại mật khẩu mới"
                    id="confirm-pass-input"
                  />
                </div>
                {newPass && confirmPass && (
                  <div style={{ fontSize: '0.78rem', color: newPass === confirmPass ? 'var(--success)' : 'var(--danger)', display: 'flex', alignItems: 'center', gap: 4 }}>
                    {newPass === confirmPass ? <><Check size={13} /> Mật khẩu khớp</> : <><AlertCircle size={13} /> Mật khẩu không khớp</>}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="profile-footer">
          <button className="btn btn-secondary" onClick={onClose}>Đóng</button>
          <button
            className="btn btn-primary"
            disabled={saving}
            onClick={tab === 'info' ? handleSaveInfo : handleChangePassword}
            id="profile-save-btn"
          >
            {saving ? <><Loader size={14} style={{ animation: 'spin 1s linear infinite' }} /> Đang lưu...</> : <><Check size={14} /> Lưu thay đổi</>}
          </button>
        </div>
      </div>
    </div>
  , document.body);
}
