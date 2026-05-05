// src/index.js — LumenLog Backend Entry Point
import 'dotenv/config';
import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import helmet from 'helmet';

import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import warehouseRoutes from './routes/warehouses.js';
import warehouseInventoryRoutes from './routes/warehouseInventory.js';
import warehouseReservationRoutes from './routes/warehouseReservations.js';
import orderRoutes from './routes/orders.js';
import vehicleRoutes from './routes/vehicles.js';
import dockRoutes from './routes/docks.js';
import enterpriseRoutes from './routes/enterprises.js';

const app = express();
const httpServer = createServer(app);

// Allowed CORS origins
const ALLOWED_ORIGINS = [
  'https://logistic.fit.pro.vn',
  'http://logistic.fit.pro.vn',
  'http://logistic.fit.pro.vn:7100',
  process.env.FRONTEND_URL,
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:5175',
  'http://localhost:5176',
].filter(Boolean);

// Socket.io
const io = new Server(httpServer, {
  cors: { origin: ALLOWED_ORIGINS, credentials: true },
});

// Inject io into every request
app.use((req, _, next) => { req.io = io; next(); });

// Middlewares
app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, curl, Postman)
    if (!origin) return callback(null, true);
    if (ALLOWED_ORIGINS.includes(origin)) return callback(null, true);
    callback(new Error(`CORS: origin ${origin} not allowed`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json());

// Health check
app.get('/api/health', (_, res) => res.json({ status: 'ok', service: 'LumenLog API', time: new Date().toISOString() }));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/warehouses', warehouseRoutes);
app.use('/api/warehouses', warehouseInventoryRoutes);
app.use('/api/warehouses', warehouseReservationRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/vehicles', vehicleRoutes);
app.use('/api/docks', dockRoutes);
app.use('/api/enterprises', enterpriseRoutes);

// 404
app.use((req, res) => res.status(404).json({ error: `Route ${req.path} không tồn tại` }));

// Socket.io events
io.on('connection', (socket) => {
  console.log(`🔌 Client connected: ${socket.id}`);
  socket.on('disconnect', () => console.log(`❌ Client disconnected: ${socket.id}`));
});

// Start server
const PORT = parseInt(process.env.PORT) || 7101;
httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`\n🚀 LumenLog API running on port ${PORT}`);
  console.log(`   Health: http://localhost:${PORT}/api/health`);
  console.log(`   CORS: ${ALLOWED_ORIGINS.join(', ')}`);
});
