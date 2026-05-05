// src/contexts/SocketContext.jsx — realtime socket.io bridge
import { createContext, useContext, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import useAppStore from '../store/useAppStore';

const SocketContext = createContext(null);

const SOCKET_URL = import.meta.env.VITE_API_BASE_URL || 'https://logistic-api.fit.pro.vn';

export function SocketProvider({ children }) {
  const { currentUser } = useAuth();
  const socketRef = useRef(null);
  const store = useAppStore.getState;

  useEffect(() => {
    if (!currentUser) {
      // Disconnect if user logs out
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      return;
    }

    // Connect to socket
    const socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      auth: { token: localStorage.getItem('lumenlog_token') },
    });

    socketRef.current = socket;

    socket.on('connect', () => console.log('🔌 Socket connected'));
    socket.on('disconnect', () => console.log('❌ Socket disconnected'));

    // ─── Realtime event handlers ───────────────────────────────
    socket.on('order:created', (order) => {
      const s = useAppStore.getState();
      // Add if not already in list
      s.setOrders([order, ...s.orders.filter(o => o.id !== order.id)]);
      s.addNotification({
        type: 'order_new',
        title: 'Đơn hàng mới',
        message: `${order.code}: ${order.fromWarehouseName} → ${order.toWarehouseName}`,
      });
    });

    socket.on('order:updated', (order) => {
      useAppStore.getState().setOrders(
        useAppStore.getState().orders.map(o => o.id === order.id ? order : o)
      );
      if (order.status === 'delivered') {
        useAppStore.getState().addNotification({
          type: 'order_delivered',
          title: 'Đơn hàng đã giao',
          message: `${order.code} đã giao thành công ✅`,
        });
      }
    });

    socket.on('order:delivery_request', ({ orderId, driverName }) => {
      useAppStore.getState().addNotification({
        type: 'delivery_request',
        title: '⏳ Chờ duyệt giao hàng',
        message: `Tài xế ${driverName} xác nhận đã giao — cần phê duyệt`,
      });
    });

    // Realtime warehouse capacity update (sau khi đơn hoàn thành)
    socket.on('warehouses:updated', (rows) => {
      useAppStore.getState().applyWarehouseUpdate(rows);
    });

    // Realtime vehicle status update (sau khi xe được giải phóng)
    socket.on('vehicles:updated', (rows) => {
      useAppStore.getState().applyVehicleUpdate(rows);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [currentUser?.id]); // Reconnect if user changes

  return (
    <SocketContext.Provider value={socketRef}>
      {children}
    </SocketContext.Provider>
  );
}

export const useSocket = () => useContext(SocketContext);
