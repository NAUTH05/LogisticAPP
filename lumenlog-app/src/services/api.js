// src/services/api.js
// Axios API client — thay thế hoàn toàn Firebase
import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:7101';

const api = axios.create({
  baseURL: API_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

// Tự động attach JWT token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('lumenlog_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Tự động redirect khi hết hạn
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('lumenlog_token');
      localStorage.removeItem('lumenlog_user');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export default api;

// ===== AUTH =====
export const loginAPI = (email, password) => api.post('/api/auth/login', { email, password });
export const getMeAPI = () => api.get('/api/auth/me');
export const registerAPI = (data) => api.post('/api/auth/register', data);

// ===== PROFILE (self) =====
export const getMyProfileAPI = () => api.get('/api/users/me');
export const updateMyProfileAPI = (data) => api.patch('/api/users/me', data);
export const changeMyPasswordAPI = (currentPassword, newPassword) =>
  api.patch('/api/users/me/password', { currentPassword, newPassword });

// ===== USERS =====
export const getUsersAPI = () => api.get('/api/users');
export const createUserAPI = (data) => api.post('/api/users', data);
export const updateUserAPI = (id, data) => api.put(`/api/users/${id}`, data);
export const deleteUserAPI = (id) => api.delete(`/api/users/${id}`);
export const getEnterpriseUsersAPI = (entId) => api.get(`/api/users/enterprise/${entId}`);
export const resetUserPasswordAPI = (id, newPassword) => api.patch(`/api/users/${id}/password`, { newPassword });

// ===== WAREHOUSES =====
export const getWarehousesAPI = () => api.get('/api/warehouses');
export const getWarehouseAPI = (id) => api.get(`/api/warehouses/${id}`);
export const createWarehouseAPI = (data) => api.post('/api/warehouses', data);
export const updateWarehouseAPI = (id, data) => api.put(`/api/warehouses/${id}`, data);
export const deleteWarehouseAPI = (id) => api.delete(`/api/warehouses/${id}`);

// ===== ORDERS =====
export const getOrdersAPI = () => api.get('/api/orders');
export const createOrderAPI = (data) => api.post('/api/orders', data);
export const updateOrderStatusAPI = (id, status, note) => api.patch(`/api/orders/${id}/status`, { status, note });
export const assignDriverAPI = (id, data) => api.patch(`/api/orders/${id}/assign`, data);
export const deleteOrderAPI = (id) => api.delete(`/api/orders/${id}`);
export const getDriverRouteAPI = () => api.get('/api/orders/driver-route');
export const createBatchAPI = (data) => api.post('/api/orders/batch', data);
export const getAvailableBatchesAPI = () => api.get('/api/orders/available-batches');
export const joinBatchRequestAPI = (orderId, data) => api.post(`/api/orders/${orderId}/join-request`, data);
export const joinBatchDecisionAPI = (orderId, data) => api.post(`/api/orders/${orderId}/join-decision`, data);

// ===== VEHICLES =====
export const getVehiclesAPI = () => api.get('/api/vehicles');
export const createVehicleAPI = (data) => api.post('/api/vehicles', data);
export const updateVehicleAPI = (id, data) => api.put(`/api/vehicles/${id}`, data);
export const updateVehicleStatusAPI = (id, status) => api.patch(`/api/vehicles/${id}/status`, { status });
export const deleteVehicleAPI = (id) => api.delete(`/api/vehicles/${id}`);

// ===== DOCKS =====
export const getDocksAPI = () => api.get('/api/docks');
export const createDockAPI = (data) => api.post('/api/docks', data);
export const deleteDockAPI = (id) => api.delete(`/api/docks/${id}`);

// ===== ENTERPRISES =====
export const getEnterprisesAPI = () => api.get('/api/enterprises');
export const createEnterpriseAPI = (data) => api.post('/api/enterprises', data);
export const updateEnterpriseAPI = (id, data) => api.put(`/api/enterprises/${id}`, data);
export const deleteEnterpriseAPI = (id) => api.delete(`/api/enterprises/${id}`);

// ===== WAREHOUSE INVENTORY =====
export const getWarehouseInventoryAPI = (whId) => api.get(`/api/warehouses/${whId}/inventory`);
export const addWarehouseInventoryAPI = (whId, data) => api.post(`/api/warehouses/${whId}/inventory`, data);
export const deleteWarehouseInventoryAPI = (whId, itemId) => api.delete(`/api/warehouses/${whId}/inventory/${itemId}`);

// ===== WAREHOUSE RESERVATIONS =====
export const getWarehouseReservationsAPI = (whId) => api.get(`/api/warehouses/${whId}/reservations`);
export const createWarehouseReservationAPI = (whId, data) => api.post(`/api/warehouses/${whId}/reservations`, data);
export const updateReservationStatusAPI = (whId, resId, status) => api.patch(`/api/warehouses/${whId}/reservations/${resId}`, { status });
