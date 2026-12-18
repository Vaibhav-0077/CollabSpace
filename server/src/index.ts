import express, { Request, Response } from 'express';
import { createServer } from 'http';
import { Server, Socket } from 'socket.io';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { z } from 'zod';
import { connectDatabase, getDatabaseStatus } from './db/connection.js';
import { roomManager } from './socket/roomManager.js';
import { authService, PublicUser } from './auth/authService.js';
import { generateDiagramWithGemini, isGeminiConfigured } from './services/aiService.js';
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
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
}));

app.use(express.json({ limit: '5mb' }));
app.use(express.text({ type: 'text/plain', limit: '32kb' }));

// Validation schemas
const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60),
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

const boardTitleSchema = z.object({
  title: z.string().trim().min(1, 'Board title cannot be empty').max(80),
});

const aiDiagramPromptSchema = z.object({
  prompt: z.string().trim().min(3, 'Please describe your diagram in at least 3 characters').max(800),
});

async function requireAuthUser(req: Request, res: Response): Promise<PublicUser | null> {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  const user = await authService.getUserFromToken(token);
  if (!user) {
    res.status(401).json({ error: 'Unauthorized' });
    return null;
  }
  return user;
}

async function requireAdminUser(req: Request, res: Response): Promise<PublicUser | null> {
  const user = await requireAuthUser(req, res);
  if (!user) return null;
  if (user.role !== 'admin') {
    res.status(403).json({ error: 'Forbidden: Admin access required' });
    return null;
  }
  return user;
}

const adminUserUpdateSchema = z.object({
  role: z.enum(['user', 'admin']).optional(),
  isSuspended: z.boolean().optional(),
});

// Authentication REST Endpoints
app.post('/api/auth/register', async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data' });
    return;
  }
  try {
    const { token, user } = await authService.register(
      parsed.data.name,
      parsed.data.email,
      parsed.data.password
    );
    res.status(201).json({ token, user });
  } catch (err: any) {
    res.status(409).json({ error: err?.message || 'Registration failed' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid login data' });
    return;
  }
  try {
    const { token, user } = await authService.login(parsed.data.email, parsed.data.password);
    res.json({ token, user });
  } catch (err: any) {
    res.status(401).json({ error: err?.message || 'Invalid credentials' });
  }
});

app.get('/api/auth/me', async (req, res) => {
  const user = await requireAuthUser(req, res);
  if (!user) return;
  res.json({ user });
});

// Workspace / Boards CRUD REST Endpoints (for authenticated users)
app.get('/api/boards', async (req, res) => {
  const user = await requireAuthUser(req, res);
  if (!user) return;
  try {
    const boards = await roomManager.listBoardsForUser(user.id);
    res.json({ boards });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to load workspaces' });
  }
});

app.post('/api/boards', async (req, res) => {
  const user = await requireAuthUser(req, res);
  if (!user) return;
  const rawTitle = typeof req.body?.title === 'string' ? req.body.title : undefined;
  try {
    const board = await roomManager.createBoardForUser(user.id, rawTitle);
    res.status(201).json({ board });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to create workspace' });
  }
});

app.patch('/api/boards/:roomId', async (req, res) => {
  const user = await requireAuthUser(req, res);
  if (!user) return;
  const parsed = boardTitleSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid title' });
    return;
  }
  try {
    const board = await roomManager.renameBoardById(req.params.roomId, user.id, parsed.data.title);
    if (!board) {
      res.status(403).json({ error: 'Only the workspace owner can rename this board' });
      return;
    }
    io.to(req.params.roomId).emit('board_renamed', { title: board.title });
    res.json({ board });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to rename workspace' });
  }
});

app.delete('/api/boards/:roomId', async (req, res) => {
  const user = await requireAuthUser(req, res);
  if (!user) return;
  try {
    const deleted = await roomManager.deleteBoardForUser(req.params.roomId, user.id);
    if (!deleted) {
      res.status(404).json({ error: 'Workspace not found or access denied' });
      return;
    }
    res.json({ deleted: true, boardId: req.params.roomId });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to delete workspace' });
  }
});

// Admin Panel REST Endpoints (Role-Protected)
app.get('/api/admin/overview', async (req, res) => {
  const admin = await requireAdminUser(req, res);
  if (!admin) return;
  try {
    const [userSummary, boardSummary] = await Promise.all([
      authService.getUserCountSummary(),
      roomManager.getAdminOverviewStats(),
    ]);
    res.json({
      counts: {
        users: userSummary.total,
        admins: userSummary.admins,
        suspendedUsers: userSummary.suspended,
        boards: boardSummary.boards,
        objects: boardSummary.objects,
        messages: boardSummary.messages,
        liveRooms: boardSummary.liveRooms,
        liveUsers: boardSummary.liveUsers,
      },
      system: {
        status: 'ok',
        database: getDatabaseStatus(),
        ai: { provider: 'gemini', configured: isGeminiConfigured() },
        uptimeSeconds: Math.floor(process.uptime()),
        freeGuestLimitMinutes: 60,
        time: new Date().toISOString(),
      },
    });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to load admin overview' });
  }
});

app.get('/api/admin/users', async (req, res) => {
  const admin = await requireAdminUser(req, res);
  if (!admin) return;
  try {
    const [users, boards] = await Promise.all([
      authService.listAllUsers(),
      roomManager.listAllBoardsForAdmin(),
    ]);
    const boardCounts = new Map<string, number>();
    for (const b of boards) {
      if (b.ownerId) {
        boardCounts.set(b.ownerId, (boardCounts.get(b.ownerId) || 0) + 1);
      }
    }
    res.json({
      users: users.map((u) => ({
        ...u,
        ownedBoardsCount: boardCounts.get(u.id) || 0,
      })),
    });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to list users' });
  }
});

app.patch('/api/admin/users/:userId', async (req, res) => {
  const admin = await requireAdminUser(req, res);
  if (!admin) return;
  const parsed = adminUserUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid user update payload' });
    return;
  }
  try {
    const updated = await authService.updateUserAsAdmin(admin.id, req.params.userId, parsed.data);
    res.json({ user: updated });
  } catch (err: any) {
    const msg = err?.message || 'Failed to update user';
    res.status(msg === 'User not found.' ? 404 : 400).json({ error: msg });
  }
});

app.delete('/api/admin/users/:userId', async (req, res) => {
  const admin = await requireAdminUser(req, res);
  if (!admin) return;
  try {
    const deleted = await authService.deleteUserAsAdmin(admin.id, req.params.userId);
    if (!deleted) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    res.json({ deleted: true, userId: req.params.userId });
  } catch (err: any) {
    res.status(400).json({ error: err?.message || 'Failed to delete user' });
  }
});

app.get('/api/admin/boards', async (req, res) => {
  const admin = await requireAdminUser(req, res);
  if (!admin) return;
  try {
    const boards = await roomManager.listAllBoardsForAdmin();
    res.json({ boards });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to list boards' });
  }
});

app.get('/api/admin/boards/:roomId', async (req, res) => {
  const admin = await requireAdminUser(req, res);
  if (!admin) return;
  try {
    const details = await roomManager.getBoardDetailsForAdmin(req.params.roomId);
    if (!details) {
      res.status(404).json({ error: 'Board not found' });
      return;
    }
    res.json(details);
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to inspect board' });
  }
});

app.delete('/api/admin/boards/:roomId', async (req, res) => {
  const admin = await requireAdminUser(req, res);
  if (!admin) return;
  try {
    const deleted = await roomManager.deleteBoardAsAdmin(req.params.roomId);
    if (!deleted) {
      res.status(404).json({ error: 'Workspace not found' });
      return;
    }
    io.to(req.params.roomId).emit('canvas_cleared');
    io.to(req.params.roomId).emit('presentation_updated', null);
    res.json({ deleted: true, boardId: req.params.roomId });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to delete workspace' });
  }
});

app.delete('/api/admin/boards/:roomId/messages/:messageId', async (req, res) => {
  const admin = await requireAdminUser(req, res);
  if (!admin) return;
  try {
    const deleted = await roomManager.deleteMessageAsAdmin(req.params.roomId, req.params.messageId);
    if (!deleted) {
      res.status(404).json({ error: 'Message not found' });
      return;
    }
    io.to(req.params.roomId).emit('message_deleted', { id: req.params.messageId });
    res.json({ deleted: true, messageId: req.params.messageId });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to delete message' });
  }
});

// AI Diagram Generation Endpoint (Google Gemini)
app.post('/api/ai/diagram', async (req, res) => {
  const parsed = aiDiagramPromptSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid prompt' });
    return;
  }

  try {
    const result = await generateDiagramWithGemini(parsed.data.prompt);
    res.json(result);
  } catch (err: any) {
    if (err?.code === 'AI_NOT_CONFIGURED') {
      res.status(503).json({ error: err.message, code: 'AI_NOT_CONFIGURED' });
      return;
    }
    const status =
      err?.status === 429
        ? 429
        : err?.status === 503 || err?.status === 504
          ? 503
          : 502;
    res.status(status).json({
      error: err?.message || 'Failed to generate AI diagram',
      ...(err?.code ? { code: err.code } : {}),
    });
  }
});

// Health check endpoint (includes MongoDB connection state & AI status)
app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'CollabSpace Real-Time Server',
    database: getDatabaseStatus(),
    ai: { provider: 'gemini', configured: isGeminiConfigured() },
    time: new Date().toISOString(),
  });
});

// REST endpoint to get room state snapshot
app.get('/api/rooms/:roomId', async (req, res) => {
  const room = await roomManager.loadOrCreateRoom(req.params.roomId);
  res.json({
    roomId: room.roomId,
    title: room.title,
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
  maxHttpBufferSize: 5 * 1024 * 1024, // 5 MB headroom for diagram objects & images
  pingInterval: 5000,
  pingTimeout: 3000,
});

function emitRoomDeparture(
  roomId: string,
  socketId: string,
  releasedLocks: string[],
  presentationCleared: boolean
) {
  io.to(roomId).emit('user_left', { socketId });
  for (const objectId of releasedLocks) {
    io.to(roomId).emit('object_unlocked', { objectId });
  }
  if (presentationCleared) {
    io.to(roomId).emit('presentation_updated', null);
  }
}

function handleSocketLeave(socketId: string, expectedRoomId?: string): boolean {
  const result = roomManager.removeUser(socketId, expectedRoomId);
  if (!result) return false;

  const targetSocket = io.sockets.sockets.get(socketId);
  if (targetSocket) {
    targetSocket.leave(result.roomId);
  }

  emitRoomDeparture(result.roomId, socketId, result.releasedLocks, result.presentationCleared);
  return true;
}

// Fast tab-close / navigation beacon endpoint so closed collaborator tabs exit rooms immediately
app.post('/api/rooms/:roomId/leave', (req: Request, res: Response) => {
  try {
    const rawBody = req.body;
    const payload =
      typeof rawBody === 'string' && rawBody.trim() ? JSON.parse(rawBody) : rawBody;
    const socketId = typeof payload?.socketId === 'string' ? payload.socketId.trim() : '';
    const roomIdParam = Array.isArray(req.params.roomId) ? req.params.roomId[0] : req.params.roomId;
    if (socketId && roomIdParam) {
      const removed = handleSocketLeave(socketId, roomIdParam);
      if (removed) {
        io.sockets.sockets.get(socketId)?.disconnect(true);
      }
    }
  } catch {
    // Ignore malformed unload beacons
  }
  res.status(204).end();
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

  // Join Room (hydrates from MongoDB if needed)
  socket.on('join_room', async ({ roomId, nickname, color, authToken, guestStartedAt, clientId }) => {
    socket.join(roomId);
    const { room, user, isHost, canEdit } = await roomManager.joinUser(
      roomId,
      socket.id,
      nickname,
      color,
      authToken,
      guestStartedAt,
      clientId
    );

    if (!socket.connected) {
      roomManager.removeUser(socket.id);
      return;
    }

    // Send complete current room state and authoritative permissions to joining client
    socket.emit('room_init', {
      room,
      yourSocketId: socket.id,
      canEdit,
      isHost,
    });

    // Notify other members of room about new user
    socket.to(roomId).emit('user_joined', user);
  });

  // Authenticate existing live socket (unlocks timer; host claim only if host)
  socket.on('authenticate', async ({ authToken, nickname }) => {
    const authRes = await roomManager.authenticateSocket(socket.id, authToken, nickname);
    if (authRes.ok && authRes.roomId && authRes.canEdit !== undefined) {
      io.to(authRes.roomId).emit('collaborator_permission_updated', {
        socketId: socket.id,
        canEdit: authRes.canEdit,
        isHost: authRes.isHost,
      });
    }
  });

  // Host grants or revokes edit permission for a connected collaborator
  socket.on('set_collaborator_permission', ({ targetSocketId, canEdit }) => {
    const result = roomManager.setCollaboratorPermission(socket.id, targetSocketId, Boolean(canEdit));
    if (!result) return;
    io.to(result.roomId).emit('collaborator_permission_updated', {
      socketId: result.socketId,
      canEdit: result.canEdit,
    });
    for (const objectId of result.releasedLocks) {
      io.to(result.roomId).emit('object_unlocked', { objectId });
    }
  });

  // Host deletes / removes an invited collaborator from the live room & revokes saved access
  socket.on('remove_collaborator', ({ targetSocketId }) => {
    const result = roomManager.removeCollaboratorByHost(socket.id, targetSocketId);
    if (!result) return;

    const targetSocket = io.sockets.sockets.get(result.targetSocketId);
    if (targetSocket) {
      targetSocket.leave(result.roomId);
      targetSocket.emit('removed_from_room', {
        roomId: result.roomId,
        message: 'You were removed from this board by the host.',
      });
    }

    emitRoomDeparture(
      result.roomId,
      result.targetSocketId,
      result.releasedLocks,
      result.presentationCleared
    );
  });

  // Rename Board Title (persists to MongoDB + syncs across live collaborators)
  socket.on('board_rename', ({ title }) => {
    if (!guardEditPermission()) return;
    const result = roomManager.renameBoardBySocket(socket.id, title);
    if (result) {
      socket.to(result.roomId).emit('board_renamed', { title: result.title });
    }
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

  // Live Project Chat (Available to all connected room collaborators including view-only guests)
  socket.on('chat_message', ({ text, imageUrl }) => {
    const result = roomManager.addChatMessage(socket.id, text, imageUrl);
    if (result) {
      io.to(result.roomId).emit('chat_message', result.message);
    }
  });

  socket.on('edit_message', ({ id, text }) => {
    const result = roomManager.editChatMessage(socket.id, id, text);
    if (result) {
      io.to(result.roomId).emit('message_edited', {
        id: result.id,
        text: result.text,
        edited: result.edited,
      });
    }
  });

  socket.on('delete_message', ({ id }) => {
    const result = roomManager.deleteChatMessage(socket.id, id);
    if (result) {
      io.to(result.roomId).emit('message_deleted', { id: result.id });
    }
  });

  // Presentation Mode Sync (Live broadcast presenter state across collaborators)
  socket.on('presentation_update', ({ isPresenting, slideIndex, frameId }) => {
    const result = roomManager.setPresentationState(
      socket.id,
      Boolean(isPresenting),
      slideIndex ?? 0,
      frameId
    );
    if (result) {
      io.to(result.roomId).emit('presentation_updated', result.presentation);
    }
  });

  // Explicit room departure (switching projects, closing tab, or navigating away)
  socket.on('leave_room', () => {
    handleSocketLeave(socket.id);
  });

  // Disconnection cleanup
  socket.on('disconnect', () => {
    handleSocketLeave(socket.id);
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

async function startServer() {
  await connectDatabase();
  await authService.init();

  httpServer.listen(PORT, () => {
    console.log(`🚀 CollabSpace Real-Time Server running on port ${PORT}`);
    console.log(`📡 WebSocket endpoint ready for rooms`);
  });
}

void startServer();
