// src/store/useAppStore.js — No Firebase, uses REST API
import { create } from 'zustand';
import {
  assignDriverAPI,
  createDockAPI,
  createOrderAPI,
  createVehicleAPI,
  createWarehouseAPI,
  deleteDockAPI,
  deleteVehicleAPI,
  deleteWarehouseAPI,
  getDocksAPI,
  getOrdersAPI,
  getVehiclesAPI,
  getWarehousesAPI,
  joinBatchDecisionAPI,
  joinBatchRequestAPI,
  updateOrderStatusAPI,
  updateVehicleAPI, updateVehicleStatusAPI,
  updateWarehouseAPI,
} from '../services/api';

const useAppStore = create((set, get) => ({
  // ===== Data =====
  warehouses: [],
  orders: [],
  vehicles: [],
  docks: [],
  notifications: [],

  // ===== Load All (called after login) =====
  loadAll: async () => {
    try {
      const [wh, ord, veh, dk] = await Promise.all([
        getWarehousesAPI(), getOrdersAPI(), getVehiclesAPI(), getDocksAPI(),
      ]);
      set({
        warehouses: wh.data,
        orders: ord.data,
        vehicles: veh.data,
        docks: dk.data,
      });
    } catch (err) {
      console.error('loadAll error:', err.message);
    }
  },

  clearAll: () => set({ warehouses: [], orders: [], vehicles: [], docks: [], notifications: [] }),

  // ===== Bulk setters (Socket.io realtime updates) =====
  setWarehouses: (arr) => set({ warehouses: arr }),
  setOrders: (arr) => set({ orders: arr }),
  setVehicles: (arr) => set({ vehicles: arr }),
  setDocks: (arr) => set({ docks: arr }),

  // Called from SocketProvider when server emits warehouses:updated or vehicles:updated
  // Backend sends raw DB rows, need to map to camelCase
  applyWarehouseUpdate: (rows) => set({
    warehouses: rows.map(w => ({
      id: w.id, name: w.name, type: w.type, typeLabel: w.type_label,
      address: w.district, district: w.district, province: w.province,
      fullAddress: w.full_address, lat: parseFloat(w.lat), lng: parseFloat(w.lng),
      capacityUnit: w.capacity_unit, totalCapacity: w.total_capacity, usedCapacity: w.used_capacity,
      floors: w.floors, area: parseFloat(w.area), manager: w.manager, hotline: w.hotline,
      enterpriseId: w.enterprise_id, createdAt: w.created_at,
    }))
  }),

  applyVehicleUpdate: (rows) => set({
    vehicles: rows.map(v => ({
      id: v.id, plateNumber: v.plate_number, type: v.type, typeLabel: v.type_label,
      vehicleClass: v.vehicle_class || 'truck_medium',
      bodyType: v.body_type || null,
      isReefer: !!v.is_reefer,
      capacity: parseFloat(v.capacity), maxVolume: parseFloat(v.max_volume),
      manufactureYear: v.manufacture_year || null,
      fuelConsumption: v.fuel_consumption ? parseFloat(v.fuel_consumption) : null,
      operatingCost: v.operating_cost ? parseFloat(v.operating_cost) : null,
      enterpriseId: v.enterprise_id, status: v.status,
      routes: typeof v.routes === 'string' ? JSON.parse(v.routes) : (v.routes || []),
      currentLat: v.current_lat ? parseFloat(v.current_lat) : null,
      currentLng: v.current_lng ? parseFloat(v.current_lng) : null,
      driverId: v.driver_id, driverName: v.driver_name,
    }))
  }),

  // ===== Warehouse Filters =====
  warehouseFilter: 'all',
  warehouseSearch: '',
  warehouseView: 'grid',
  setWarehouseFilter: (f) => set({ warehouseFilter: f }),
  setWarehouseSearch: (s) => set({ warehouseSearch: s }),
  setWarehouseView: (v) => set({ warehouseView: v }),

  getFilteredWarehouses: () => {
    const { warehouses, warehouseFilter, warehouseSearch } = get();
    let result = warehouses;
    if (warehouseSearch) {
      const q = warehouseSearch.toLowerCase();
      result = result.filter(w =>
        w.name?.toLowerCase().includes(q) ||
        w.district?.toLowerCase().includes(q) ||
        w.province?.toLowerCase().includes(q)
      );
    }
    if (warehouseFilter !== 'all') {
      result = result.filter(w => {
        const pct = (w.usedCapacity / w.totalCapacity) * 100;
        if (warehouseFilter === 'available') return pct < 80;
        if (warehouseFilter === 'almost') return pct >= 80 && pct < 100;
        if (warehouseFilter === 'full') return pct >= 100;
        return true;
      });
    }
    return result;
  },

  // ===== Warehouse CRUD =====
  addWarehouse: async (wh) => {
    const res = await createWarehouseAPI(wh);
    set(s => ({ warehouses: [...s.warehouses, res.data] }));
    return res.data;
  },
  updateWarehouse: async (id, data) => {
    const res = await updateWarehouseAPI(id, data);
    set(s => ({ warehouses: s.warehouses.map(w => w.id === id ? res.data : w) }));
  },
  deleteWarehouse: async (id) => {
    await deleteWarehouseAPI(id);
    set(s => ({ warehouses: s.warehouses.filter(w => w.id !== id) }));
  },

  // ===== Docks =====
  addDock: async (d) => {
    const res = await createDockAPI(d);
    set(s => ({ docks: [...s.docks, res.data] }));
  },
  deleteDock: async (id) => {
    await deleteDockAPI(id);
    set(s => ({ docks: s.docks.filter(d => d.id !== id) }));
  },

  // ===== Vehicles =====
  addVehicle: async (v) => {
    const res = await createVehicleAPI(v);
    set(s => ({ vehicles: [...s.vehicles, res.data] }));
  },
  editVehicle: async (id, data) => {
    const res = await updateVehicleAPI(id, data);
    set(s => ({ vehicles: s.vehicles.map(v => v.id === id ? res.data : v) }));
    return res.data;
  },
  updateVehicle: async (id, data) => {
    if (data.status) {
      const res = await updateVehicleStatusAPI(id, data.status);
      set(s => ({ vehicles: s.vehicles.map(v => v.id === id ? res.data : v) }));
    } else {
      set(s => ({ vehicles: s.vehicles.map(v => v.id === id ? { ...v, ...data } : v) }));
    }
  },
  deleteVehicle: async (id) => {
    await deleteVehicleAPI(id);
    set(s => ({ vehicles: s.vehicles.filter(v => v.id !== id) }));
  },

  // ===== Orders =====
  orderStatusFilter: 'all',
  setOrderStatusFilter: (f) => set({ orderStatusFilter: f }),

  addOrder: async (order) => {
    const res = await createOrderAPI(order);
    const data = res.data;
    // Handle split response (cross-DN)
    if (data.split && Array.isArray(data.orders)) {
      set(s => ({
        orders: [...data.orders.filter(o => !s.orders.find(x => x.id === o.id)), ...s.orders]
      }));
      get().addNotification({
        type: 'order_new', title: 'Đơn cross-DN',
        message: `Đã tạo ${data.orders.length} đơn: ${data.orders.map(o => o.code).join(' + ')}`
      });
      return data;
    }
    // Normal single order
    set(s => ({ orders: [data, ...s.orders.filter(o => o.id !== data.id)] }));
    get().addNotification({ type: 'order_new', title: 'Đơn hàng mới', message: `${data.code}: ${data.fromWarehouseName} → ${data.toWarehouseName}` });
    return data;
  },

  updateOrderStatus: async (id, status, note = '') => {
    const res = await updateOrderStatusAPI(id, status, note);
    set(s => ({ orders: s.orders.map(o => o.id === id ? res.data : o) }));
  },

  assignDriver: async (orderId, vehicleId, vehiclePlate, driverId, driverName) => {
    const res = await assignDriverAPI(orderId, { vehicleId, vehiclePlate, driverId, driverName });
    set(s => ({
      orders: s.orders.map(o => o.id === orderId ? res.data : o),
      vehicles: s.vehicles.map(v => v.id === vehicleId ? { ...v, status: 'busy' } : v),
    }));
    get().addNotification({ type: 'order_status', title: 'Đơn hàng được phân công', message: `Xe ${vehiclePlate} — Tài xế: ${driverName}` });
  },

  joinBatchRequest: async (orderId, batchId) => {
    const res = await joinBatchRequestAPI(orderId, { batchId });
    set(s => ({ orders: s.orders.map(o => o.id === orderId ? res.data : o) }));
    return res.data;
  },

  joinBatchDecision: async (orderId, decision) => {
    const res = await joinBatchDecisionAPI(orderId, { decision });
    set(s => ({ orders: s.orders.map(o => o.id === orderId ? res.data : o) }));
    return res.data;
  },

  // ===== Notifications (local only) =====
  addNotification: (notif) => set(s => ({
    notifications: [{ ...notif, id: `notif-${Date.now()}`, isRead: false, createdAt: new Date().toISOString() }, ...s.notifications],
  })),
  markNotificationRead: (id) => set(s => ({ notifications: s.notifications.map(n => n.id === id ? { ...n, isRead: true } : n) })),
  markAllRead: () => set(s => ({ notifications: s.notifications.map(n => ({ ...n, isRead: true })) })),
  getUnreadCount: () => get().notifications.filter(n => !n.isRead).length,

  // ===== UI State =====
  sidebarCollapsed: false,
  toggleSidebar: () => set(s => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  mapSelectedWarehouse: null,
  setMapSelectedWarehouse: (wh) => set({ mapSelectedWarehouse: wh }),
  modalState: { type: null, data: null },
  openModal: (type, data = null) => set({ modalState: { type, data } }),
  closeModal: () => set({ modalState: { type: null, data: null } }),
}));

export default useAppStore;
