// src/contexts/AuthContext.jsx — JWT-based auth with role helpers
import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { loginAPI, getMeAPI } from '../services/api';
import useAppStore from '../store/useAppStore';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('lumenlog_token');
    if (!token) { setLoading(false); return; }
    getMeAPI()
      .then(res => {
        setCurrentUser(res.data);
        useAppStore.getState().loadAll();
      })
      .catch(() => {
        localStorage.removeItem('lumenlog_token');
        localStorage.removeItem('lumenlog_user');
      })
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email, password) => {
    const res = await loginAPI(email, password);
    const { token, user } = res.data;
    localStorage.setItem('lumenlog_token', token);
    localStorage.setItem('lumenlog_user', JSON.stringify(user));
    setCurrentUser(user);
    await useAppStore.getState().loadAll();
    return user;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('lumenlog_token');
    localStorage.removeItem('lumenlog_user');
    setCurrentUser(null);
    useAppStore.getState().clearAll();
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await getMeAPI();
      setCurrentUser(res.data);
      localStorage.setItem('lumenlog_user', JSON.stringify(res.data));
      return res.data;
    } catch { return null; }
  }, []);

  // ─── Role helpers ──────────────────────────────────────────────
  const isAdmin = currentUser?.globalRole === 'ADMIN';

  const isEnterpriseOwner = isAdmin ||
    currentUser?.enterprisePermissions?.includes('ENTERPRISE_OWNER');

  const isDriver = currentUser?.enterprisePermissions?.includes('DRIVER') &&
    !isEnterpriseOwner;

  const hasPermission = (perm) => {
    if (isAdmin || isEnterpriseOwner) return true;
    return currentUser?.enterprisePermissions?.includes(perm);
  };

  // Can edit warehouse (own enterprise only, or admin)
  const canEditWarehouse = (warehouse) => {
    if (isAdmin) return true;
    if (!warehouse?.enterpriseId) return isAdmin; // no-owner warehouses → admin only
    return isEnterpriseOwner &&
      currentUser?.enterpriseId === warehouse.enterpriseId;
  };

  // Can manage vehicle
  const canManageVehicle = (vehicle) => {
    if (isAdmin) return true;
    if (isEnterpriseOwner && currentUser?.enterpriseId === vehicle?.enterpriseId) return true;
    if (hasPermission('MANAGE_VEHICLE') && currentUser?.enterpriseId === vehicle?.enterpriseId) return true;
    // Driver: only own assigned vehicle
    if (isDriver && vehicle?.driverId === currentUser?.id) return true;
    return false;
  };

  // Can manage enterprise staff
  const canManageStaff = isAdmin || isEnterpriseOwner;

  // Can assign driver/vehicle to orders
  const canAssignDriver = isAdmin || isEnterpriseOwner ||
    currentUser?.enterprisePermissions?.includes('ASSIGN_DRIVER');

  // Can create orders
  const canCreateOrder = isAdmin || isEnterpriseOwner ||
    currentUser?.enterprisePermissions?.includes('CREATE_ORDER');

  const getRoleLabel = () => {
    if (isAdmin) return 'Quản trị viên';
    if (isEnterpriseOwner) return `Chủ DN · ${currentUser?.enterpriseName || ''}`;
    if (isDriver) return 'Tài xế';
    if (hasPermission('ASSIGN_DRIVER')) return 'Điều phối';
    if (hasPermission('CREATE_ORDER')) return 'Quản lý đơn';
    return currentUser?.enterpriseName || 'Thành viên';
  };

  const getRoleBadge = () => {
    if (isAdmin) return { label: 'ADMIN', color: 'warning' };
    if (isEnterpriseOwner) return { label: 'Chủ DN', color: 'accent' };
    if (isDriver) return { label: 'Tài xế', color: 'success' };
    if (hasPermission('ASSIGN_DRIVER')) return { label: 'Điều phối', color: 'info' };
    if (hasPermission('CREATE_ORDER')) return { label: 'Quản lý', color: 'info' };
    return { label: 'Thành viên', color: 'muted' };
  };

  return (
    <AuthContext.Provider value={{
      currentUser, loading,
      login, logout, refreshUser,
      isAdmin, isEnterpriseOwner, isDriver,
      hasPermission, canEditWarehouse, canManageVehicle,
      canManageStaff, canAssignDriver, canCreateOrder,
      getRoleLabel, getRoleBadge,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
