import express from 'express';
import { createServer } from 'http';
import { Server, Socket } from 'socket.io';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { z } from 'zod';
import { roomManager } from './socket/roomManager.js';
import { authService } from './auth/authService.js';
import { ClientToServerEvents, ServerToClientEvents } from './types.js';

const app = express();
const httpServer = createServer(app);

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3001;

// Flexible CORS setup supporting Localhost, Render, and custom client URLs
const allowedOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  process.env.CLIENT_URL,
].filter(Boolean) as string[];

const corsOriginHandler = (origin: string | undefined, callback: (err: Error | null, origin?: any) => void) => {
  if (!origin) return callback(null, true);
  if (
    allowedOrigins.includes(origin) || 
    origin.endsWith('.onrender.com') || 
    process.env.NODE_ENV !== 'production'
  ) {
    return callback(null, true);
  }
  return callback(null, true);
};

// Enable CORS for frontend clients
app.use(cors({
  origin: corsOriginHandler,
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
}));

app.use(express.json());

// Auth validation schemas
const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60),
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

// Authentication REST Endpoints
app.post('/api/auth/register', (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data' });
    return;
  }
  try {
    const { token, user } = authService.register(
      parsed.data.name,
      parsed.data.email,
      parsed.data.password
    );
    res.status(201).json({ token, user });
  } catch (err: any) {
    res.status(409).json({ error: err?.message || 'Registration failed' });
  }
});

app.post('/api/auth/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid login data' });
    return;
  }
  try {
    const { token, user } = authService.login(parsed.data.email, parsed.data.password);
    res.json({ token, user });
  } catch (err: any) {
    res.status(401).json({ error: err?.message || 'Invalid credentials' });
  }
});

app.get('/api/auth/me', (req, res) => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  const user = authService.getUserFromToken(token);
  if (!user) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  res.json({ user });
});

// Health check endpoint (Render uses this to verify deployment)
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'CollabSpace Real-Time Server', time: new Date().toISOString() });
});

// REST endpoint to get room state snapshot
app.get('/api/rooms/:roomId', (req, res) => {
  const room = roomManager.getOrCreateRoom(req.params.roomId);
  res.json({
    roomId: room.roomId,
    activeUserCount: Object.keys(room.users).length,
    objectCount: Object.keys(room.objects).length,
    seqId: room.seqId,
  });
});

// Initialize Socket.IO with CORS
const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: {
    origin: corsOriginHandler,
    methods: ['GET', 'POST'],
    credentials: true,
  },
  pingInterval: 10000,
  pingTimeout: 5000,
});

io.on('connection', (socket: Socket<ClientToServerEvents, ServerToClientEvents>) => {
  const guardEditPermission = (): boolean => {
    if (!roomManager.canSocketEdit(socket.id)) {
      socket.emit('session_expired', {
        message: '1-hour free meeting limit reached. Please log in to continue editing.',
      });
      return false;
    }
    return true;
  };

  // Join Room
  socket.on('join_room', ({ roomId, nickname, color, authToken, guestStartedAt }) => {
    socket.join(roomId);
    const { room, user } = roomManager.joinUser(
      roomId,
      socket.id,
      nickname,
      color,
      authToken,
      guestStartedAt
    );

    // Send complete current room state to joining client
    socket.emit('room_init', {
      room,
      yourSocketId: socket.id,
    });

    // Notify other members of room about new user
    socket.to(roomId).emit('user_joined', user);
  });

  // Authenticate existing live socket (unlocks after login)
  socket.on('authenticate', ({ authToken, nickname }) => {
    roomManager.authenticateSocket(socket.id, authToken, nickname);
  });

  // Cursor Move (High-frequency, broadcasted in world coordinates)
  socket.on('cursor_move', ({ x, y }) => {
    const result = roomManager.updateCursor(socket.id, x, y);
    if (result) {
      socket.to(result.roomId).emit('cursor_update', {
        socketId: socket.id,
        x,
        y,
      });
    }
  });

  // Laser Pointer Stream (Transient glowing presentation trail)
  socket.on('laser_pointer', ({ x, y, color }) => {
    const roomId = roomManager.getRoomIdForSocket(socket.id);
    if (roomId) {
      socket.to(roomId).emit('laser_pointer', {
        socketId: socket.id,
        x,
        y,
        color,
      });
    }
  });

  // "Follow Me" Viewport Position Synchronization
  socket.on('viewport_move', ({ sceneCenterX, sceneCenterY, zoom }) => {
    const roomId = roomManager.getRoomIdForSocket(socket.id);
    if (roomId) {
      socket.to(roomId).emit('user_viewport', {
        socketId: socket.id,
        sceneCenterX,
        sceneCenterY,
        zoom,
      });
    }
  });

  // Ephemeral Object Lock (Prevents dual-user drag conflicts)
  socket.on('object_lock', ({ objectId }) => {
    if (!guardEditPermission()) return;
    const result = roomManager.acquireLock(socket.id, objectId);
    if (result.success && result.lock && result.roomId) {
      io.to(result.roomId).emit('object_locked', result.lock);
    }
  });

  // Release Object Lock
  socket.on('object_unlock', ({ objectId }) => {
    const result = roomManager.releaseLock(socket.id, objectId);
    if (result) {
      io.to(result.roomId).emit('object_unlocked', { objectId });
    }
  });

  // Object Transforming (Streamed during active drag)
  socket.on('object_transforming', (data) => {
    if (!guardEditPermission()) return;
    const roomId = roomManager.getRoomIdForSocket(socket.id);
    if (roomId) {
      socket.to(roomId).emit('object_transforming', data);
    }
  });

  // Object Modified (Committed on mouseup)
  socket.on('object_modified', ({ object }) => {
    if (!guardEditPermission()) return;
    const result = roomManager.saveObject(socket.id, object);
    if (result) {
      socket.to(result.roomId).emit('object_modified', {
        object,
        seqId: result.seqId,
      });
    }
  });

  // Object Added
  socket.on('object_added', ({ object }) => {
    if (!guardEditPermission()) return;
    const result = roomManager.saveObject(socket.id, object);
    if (result) {
      socket.to(result.roomId).emit('object_added', {
        object,
        seqId: result.seqId,
      });
    }
  });

  // Object Removed
  socket.on('object_removed', ({ id }) => {
    if (!guardEditPermission()) return;
    const result = roomManager.deleteObject(socket.id, id);
    if (result) {
      socket.to(result.roomId).emit('object_removed', {
        id,
        seqId: result.seqId,
      });
    }
  });

  // Clear Canvas
  socket.on('canvas_clear', () => {
    if (!guardEditPermission()) return;
    const result = roomManager.clearCanvas(socket.id);
    if (result) {
      socket.to(result.roomId).emit('canvas_cleared');
    }
  });

  // Disconnection cleanup
  socket.on('disconnect', () => {
    const result = roomManager.removeUser(socket.id);
    if (result) {
      // Notify room about user leaving
      socket.to(result.roomId).emit('user_left', { socketId: socket.id });

      // Unlock any objects left locked by this user
      for (const objectId of result.releasedLocks) {
        socket.to(result.roomId).emit('object_unlocked', { objectId });
      }
    }
  });
});

// Serve built static frontend bundle if present (Single unified Render deployment)
const localClientDist = path.resolve(process.cwd(), 'client/dist');
const parentClientDist = path.resolve(process.cwd(), '../client/dist');
const staticPath = fs.existsSync(localClientDist) ? localClientDist : (fs.existsSync(parentClientDist) ? parentClientDist : null);

if (staticPath) {
  console.log(`📦 Serving static client bundle from: ${staticPath}`);
  app.use(express.static(staticPath));

  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/health') || req.path.startsWith('/socket.io')) {
      return next();
    }
    res.sendFile(path.join(staticPath, 'index.html'));
  });
}

httpServer.listen(PORT, () => {
  console.log(`🚀 CollabSpace Real-Time Server running on port ${PORT}`);
  console.log(`📡 WebSocket endpoint ready for rooms`);
});
