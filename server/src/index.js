import http from 'node:http';
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { Server } from 'socket.io';
import { connectDB } from './config/db.js';
import { verifyJwtToken } from './middleware/auth.js';
import User from './models/User.js';
import { seedInitialData } from './seed/seedData.js';
import authRoutes from './routes/authRoutes.js';
import marketplaceRoutes from './routes/marketplaceRoutes.js';
import communityRoutes from './routes/communityRoutes.js';
import externalRoutes from './routes/externalRoutes.js';
import uploadRoutes, { UPLOADS_DIR } from './routes/uploadRoutes.js';

const app = express();
const PORT = Number(process.env.PORT || 5000);
const RAW_CLIENT_ORIGINS = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);
const ALLOWED_ORIGINS = [
  ...new Set([...RAW_CLIENT_ORIGINS, 'http://127.0.0.1:5173', 'http://localhost:4173']),
];

app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(
  cors({
    origin: ALLOWED_ORIGINS,
    credentials: true,
  })
);
app.use(express.json({ limit: '6mb' }));
app.use('/uploads', express.static(UPLOADS_DIR));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 80,
  standardHeaders: true,
  legacyHeaders: false,
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'agriconnect-server', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/marketplace', marketplaceRoutes);
app.use('/api/community', communityRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api', externalRoutes);
app.use('/api', communityRoutes);

const httpServer = http.createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: ALLOWED_ORIGINS,
    credentials: true,
  },
});

io.use(async (socket, next) => {
  try {
    const token =
      socket.handshake.auth?.token ||
      String(socket.handshake.headers?.authorization || '').replace(/^Bearer\s+/i, '');
    if (!token) return next(new Error('Unauthorized'));
    const payload = verifyJwtToken(token);
    const user = await User.findById(payload.sub).select('name type');
    if (!user) return next(new Error('User not found'));
    socket.user = {
      id: String(user._id),
      name: user.name,
      type: user.type || 'farmer',
    };
    return next();
  } catch {
    return next(new Error('Invalid token'));
  }
});

io.on('connection', (socket) => {
  if (socket.user?.id) {
    socket.join(`user:${socket.user.id}`);
    socket.join(`role:${socket.user.type}`);
  }
});

app.set('io', io);

async function start() {
  const conn = await connectDB();
  console.log(`Connected to MongoDB: ${conn.name} (${conn.host})`);
  await seedInitialData();
  console.log('Seed check complete.');

  httpServer.listen(PORT, () => {
    console.log(`AgriConnect API + Socket.IO server running on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start AgriConnect server:', err);
  process.exit(1);
});
