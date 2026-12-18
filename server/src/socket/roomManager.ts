import { nanoid } from 'nanoid';
import {
  RoomState,
  UserPresence,
  EphemeralLock,
  CanvasObjectData,
  ChatMessage,
  ActivePresentation,
  WorkspaceSummary,
  AdminBoardSummary,
} from '../types.js';
import { authService } from '../auth/authService.js';
import { isDatabaseConnected } from '../db/connection.js';
import { BoardModel, BoardObjectModel, BoardMessageModel } from '../db/models.js';

export const FREE_MEETING_LIMIT_MS = 60 * 60 * 1000; // 1 hour (3,600,000 ms)
const DEFAULT_BOARD_TITLE = 'Architecture Ideation';
const MAX_CHAT_HISTORY = 100;
const MAX_CHAT_IMAGE_CHARS = 4_500_000;
const SAFE_DATA_IMAGE_REGEX = /^data:image\/(png|jpe?g|gif|webp|bmp|avif);base64,[A-Za-z0-9+/=]+$/i;

interface SocketSession {
  isAuthenticated: boolean;
  userId?: string;
  clientId?: string;
  guestStartedAt: number;
}

class RoomManager {
  private rooms: Map<string, RoomState> = new Map();
  private pendingLoads: Map<string, Promise<RoomState>> = new Map();
  // Map of socketId -> roomId
  private socketToRoom: Map<string, string> = new Map();
  // Map of socketId -> auth & timer session
  private socketSessions: Map<string, SocketSession> = new Map();

  private createBlankRoom(
    roomId: string,
    ownerId: string | null = null,
    title = DEFAULT_BOARD_TITLE,
    hostClientId: string | null = null
  ): RoomState {
    return {
      roomId,
      title,
      ownerId,
      hostClientId,
      allowedEditors: [],
      users: {},
      locks: {},
      objects: {},
      messages: [],
      activePresentation: null,
      seqId: 0,
    };
  }

  public getOrCreateRoom(roomId: string): RoomState {
    let room = this.rooms.get(roomId);
    if (!room) {
      room = this.createBlankRoom(roomId);
      this.rooms.set(roomId, room);
    }
    return room;
  }

  public async loadOrCreateRoom(
    roomId: string,
    ownerId: string | null = null,
    clientId?: string
  ): Promise<RoomState> {
    const cached = this.rooms.get(roomId);
    if (cached) {
      const canClaimCachedOwner =
        !cached.ownerId &&
        Boolean(ownerId) &&
        (!cached.hostClientId || Boolean(clientId && cached.hostClientId === clientId));
      if (canClaimCachedOwner && ownerId) {
        cached.ownerId = ownerId;
        void this.persistBoardMeta(cached, ownerId);
      }
      return cached;
    }

    const existingPromise = this.pendingLoads.get(roomId);
    if (existingPromise) {
      return existingPromise;
    }

    const loadPromise = (async () => {
      if (isDatabaseConnected()) {
        try {
          const [boardDoc, objectDocs, messageDocs] = await Promise.all([
            BoardModel.findOne({ boardId: roomId }).lean(),
            BoardObjectModel.find({ boardId: roomId }).lean(),
            BoardMessageModel.find({ boardId: roomId })
              .sort({ timestamp: -1 })
              .limit(MAX_CHAT_HISTORY)
              .lean(),
          ]);

          if (boardDoc || objectDocs.length > 0 || messageDocs.length > 0) {
            const objects: Record<string, CanvasObjectData> = {};
            for (const doc of objectDocs) {
              if (doc.data && doc.objectId) {
                objects[doc.objectId] = doc.data as CanvasObjectData;
              }
            }

            const messages: ChatMessage[] = [...messageDocs].reverse().map((doc) => ({
              id: doc.messageId,
              socketId: doc.socketId,
              ...(doc.clientId ? { clientId: doc.clientId } : {}),
              nickname: doc.nickname,
              color: doc.color,
              text: doc.text || '',
              ...(doc.imageUrl ? { imageUrl: doc.imageUrl } : {}),
              edited: Boolean(doc.edited),
              timestamp: doc.timestamp,
            }));

            const canClaimLoadedOwner =
              !boardDoc?.ownerId &&
              Boolean(ownerId) &&
              (!boardDoc?.hostClientId || Boolean(clientId && boardDoc.hostClientId === clientId));

            const hydrated: RoomState = {
              roomId,
              title: boardDoc?.title || DEFAULT_BOARD_TITLE,
              ownerId: boardDoc?.ownerId ?? (canClaimLoadedOwner ? ownerId : null),
              hostClientId: boardDoc?.hostClientId ?? null,
              allowedEditors: Array.isArray(boardDoc?.allowedEditors) ? boardDoc.allowedEditors : [],
              users: {},
              locks: {},
              objects,
              messages,
              activePresentation: null,
              seqId: boardDoc?.seqId || objectDocs.length,
            };

            this.rooms.set(roomId, hydrated);

            // Claim orphan board ONLY if no other guest browser already owns hostClientId
            if (canClaimLoadedOwner && ownerId) {
              void this.persistBoardMeta(hydrated, ownerId);
            } else if (ownerId && boardDoc?.ownerId === ownerId) {
              void BoardModel.updateOne(
                { boardId: roomId },
                { $addToSet: { collaboratorIds: ownerId } }
              ).catch(() => {});
            }

            return hydrated;
          }
        } catch (err) {
          console.error(`[RoomManager] Failed loading room ${roomId} from MongoDB:`, err);
        }
      }

      const fresh = this.createBlankRoom(roomId, ownerId);
      this.rooms.set(roomId, fresh);
      return fresh;
    })();

    this.pendingLoads.set(roomId, loadPromise);
    try {
      return await loadPromise;
    } finally {
      this.pendingLoads.delete(roomId);
    }
  }

  private async persistBoardMeta(room: RoomState, collaboratorId?: string): Promise<void> {
    if (!isDatabaseConnected()) return;

    const now = Date.now();
    const update: Record<string, any> = {
      $set: {
        title: room.title || DEFAULT_BOARD_TITLE,
        ownerId: room.ownerId ?? null,
        hostClientId: room.hostClientId ?? null,
        allowedEditors: room.allowedEditors ?? [],
        seqId: room.seqId,
        objectCount: Object.keys(room.objects).length,
        updatedAt: now,
      },
      $setOnInsert: {
        boardId: room.roomId,
        createdAt: now,
      },
    };

    if (collaboratorId) {
      update.$addToSet = { collaboratorIds: collaboratorId };
    }

    try {
      await BoardModel.updateOne({ boardId: room.roomId }, update, { upsert: true });
    } catch (err) {
      console.error(`[RoomManager] Failed persisting board metadata (${room.roomId}):`, err);
    }
  }

  private async persistObjectUpsert(
    room: RoomState,
    objectData: CanvasObjectData,
    collaboratorId?: string
  ): Promise<void> {
    if (!isDatabaseConnected()) return;
    try {
      await BoardObjectModel.updateOne(
        { boardId: room.roomId, objectId: objectData.id },
        {
          $set: {
            boardId: room.roomId,
            objectId: objectData.id,
            data: objectData,
            updatedAt: Date.now(),
          },
        },
        { upsert: true }
      );
      await this.persistBoardMeta(room, collaboratorId);
    } catch (err) {
      console.error(`[RoomManager] Failed persisting object ${objectData.id}:`, err);
    }
  }

  private async persistAllObjects(room: RoomState, collaboratorId?: string): Promise<void> {
    if (!isDatabaseConnected()) return;
    const entries = Object.values(room.objects);
    try {
      if (entries.length > 0) {
        const now = Date.now();
        await BoardObjectModel.bulkWrite(
          entries.map((obj) => ({
            updateOne: {
              filter: { boardId: room.roomId, objectId: obj.id },
              update: {
                $set: {
                  boardId: room.roomId,
                  objectId: obj.id,
                  data: obj,
                  updatedAt: now,
                },
              },
              upsert: true,
            },
          }))
        );
      }
      await this.persistBoardMeta(room, collaboratorId);
    } catch (err) {
      console.error(`[RoomManager] Failed syncing board snapshot (${room.roomId}):`, err);
    }
  }

  public async joinUser(
    roomId: string,
    socketId: string,
    nickname: string,
    color: string,
    authToken?: string,
    guestStartedAt?: number,
    clientId?: string
  ): Promise<{ room: RoomState; user: UserPresence; isHost: boolean; canEdit: boolean }> {
    const verifiedUser = authToken ? await authService.getUserFromToken(authToken) : null;
    const verified = verifiedUser
      ? { userId: verifiedUser.id, email: verifiedUser.email, name: verifiedUser.name }
      : null;
    const room = await this.loadOrCreateRoom(roomId, verified?.userId ?? null, clientId);

    const validStart =
      typeof guestStartedAt === 'number' && guestStartedAt > 0 && guestStartedAt <= Date.now()
        ? guestStartedAt
        : Date.now();

    this.socketSessions.set(socketId, {
      isAuthenticated: Boolean(verified),
      userId: verified?.userId,
      clientId,
      guestStartedAt: validStart,
    });

    // Claim host on brand-new rooms (or check ownership for existing rooms)
    const hasExistingHost = Boolean(room.ownerId || room.hostClientId);
    let isHost = false;
    if (!hasExistingHost) {
      room.hostClientId = clientId || socketId;
      if (verified?.userId) {
        room.ownerId = verified.userId;
      }
      isHost = true;
      void this.persistBoardMeta(room, verified?.userId);
    } else if (room.ownerId && verified?.userId === room.ownerId) {
      isHost = true;
    } else if (!room.ownerId && room.hostClientId && clientId && room.hostClientId === clientId) {
      isHost = true;
    }

    const allowedList = room.allowedEditors ?? [];
    const hasExplicitPermission = Boolean(
      (verified?.userId && allowedList.includes(verified.userId)) ||
      (clientId && allowedList.includes(clientId))
    );
    const canEdit = isHost || hasExplicitPermission;

    const user: UserPresence = {
      socketId,
      nickname: verified?.name || nickname,
      color,
      x: 0,
      y: 0,
      lastActive: Date.now(),
      isHost,
      canEdit,
    };

    room.users[socketId] = user;
    this.socketToRoom.set(socketId, roomId);

    return { room, user, isHost, canEdit };
  }

  public async authenticateSocket(
    socketId: string,
    authToken: string,
    nickname?: string
  ): Promise<{ ok: boolean; roomId?: string; isHost?: boolean; canEdit?: boolean }> {
    const verifiedUser = await authService.getUserFromToken(authToken);
    if (!verifiedUser) return { ok: false };
    const verified = { userId: verifiedUser.id, email: verifiedUser.email, name: verifiedUser.name };

    const session = this.socketSessions.get(socketId);
    if (session) {
      session.isAuthenticated = true;
      session.userId = verified.userId;
    } else {
      this.socketSessions.set(socketId, {
        isAuthenticated: true,
        userId: verified.userId,
        guestStartedAt: Date.now(),
      });
    }

    const roomId = this.socketToRoom.get(socketId);
    if (roomId) {
      const room = this.rooms.get(roomId);
      if (room) {
        const currentUser = room.users[socketId];
        if (currentUser) {
          currentUser.nickname = nickname || verified.name;
        }
        const canClaimOwner =
          !room.ownerId &&
          (currentUser?.isHost || (!room.hostClientId || room.hostClientId === session?.clientId));
        if (canClaimOwner) {
          room.ownerId = verified.userId;
          if (currentUser) {
            currentUser.isHost = true;
            currentUser.canEdit = true;
          }
        } else if (room.ownerId === verified.userId && currentUser) {
          currentUser.isHost = true;
          currentUser.canEdit = true;
        }
        if (Object.keys(room.objects).length > 0 && currentUser?.canEdit) {
          void this.persistAllObjects(room, verified.userId);
        }
        return {
          ok: true,
          roomId,
          isHost: Boolean(currentUser?.isHost),
          canEdit: Boolean(currentUser?.canEdit),
        };
      }
    }
    return { ok: true };
  }

  public isRoomHost(socketId: string): boolean {
    const roomId = this.socketToRoom.get(socketId);
    if (!roomId) return false;
    const room = this.rooms.get(roomId);
    return Boolean(room?.users[socketId]?.isHost);
  }

  public setCollaboratorPermission(
    hostSocketId: string,
    targetSocketId: string,
    allowEdit: boolean
  ): { roomId: string; socketId: string; canEdit: boolean; releasedLocks: string[] } | null {
    const roomId = this.socketToRoom.get(hostSocketId);
    if (!roomId) return null;
    const room = this.rooms.get(roomId);
    if (!room) return null;

    const hostUser = room.users[hostSocketId];
    if (!hostUser?.isHost) return null;

    const targetUser = room.users[targetSocketId];
    if (!targetUser || targetUser.isHost) return null;

    targetUser.canEdit = allowEdit;

    const targetSession = this.socketSessions.get(targetSocketId);
    const keys = [targetSession?.userId, targetSession?.clientId].filter(Boolean) as string[];
    const currentSet = new Set(room.allowedEditors ?? []);
    if (allowEdit) {
      keys.forEach((k) => currentSet.add(k));
    } else {
      keys.forEach((k) => currentSet.delete(k));
    }
    room.allowedEditors = Array.from(currentSet);
    void this.persistBoardMeta(room, targetSession?.userId);

    const releasedLocks: string[] = [];
    if (!allowEdit) {
      for (const [objId, lock] of Object.entries(room.locks)) {
        if (lock.socketId === targetSocketId) {
          delete room.locks[objId];
          releasedLocks.push(objId);
        }
      }
    }

    return { roomId, socketId: targetSocketId, canEdit: allowEdit, releasedLocks };
  }

  public removeCollaboratorByHost(
    hostSocketId: string,
    targetSocketId: string
  ): {
    roomId: string;
    targetSocketId: string;
    releasedLocks: string[];
    presentationCleared: boolean;
  } | null {
    const roomId = this.socketToRoom.get(hostSocketId);
    if (!roomId || !targetSocketId || targetSocketId === hostSocketId) return null;
    const room = this.rooms.get(roomId);
    if (!room) return null;

    const hostUser = room.users[hostSocketId];
    if (!hostUser?.isHost) return null;

    const targetUser = room.users[targetSocketId];
    if (!targetUser || targetUser.isHost) return null;

    const targetSession = this.socketSessions.get(targetSocketId);
    const revokeKeys = [targetSession?.userId, targetSession?.clientId].filter(Boolean) as string[];
    if (revokeKeys.length > 0 && Array.isArray(room.allowedEditors)) {
      const revokeSet = new Set(revokeKeys);
      room.allowedEditors = room.allowedEditors.filter((k) => !revokeSet.has(k));
    }

    delete room.users[targetSocketId];
    this.socketToRoom.delete(targetSocketId);
    this.socketSessions.delete(targetSocketId);

    const releasedLocks: string[] = [];
    for (const [objId, lock] of Object.entries(room.locks)) {
      if (lock.socketId === targetSocketId) {
        delete room.locks[objId];
        releasedLocks.push(objId);
      }
    }

    let presentationCleared = false;
    if (room.activePresentation?.presenterSocketId === targetSocketId) {
      room.activePresentation = null;
      presentationCleared = true;
    }

    if (isDatabaseConnected()) {
      const pullFilter = targetSession?.userId
        ? { $pull: { collaboratorIds: targetSession.userId } }
        : {};
      void BoardModel.updateOne(
        { boardId: roomId },
        {
          $set: {
            allowedEditors: room.allowedEditors ?? [],
            updatedAt: Date.now(),
          },
          ...pullFilter,
        }
      ).catch(() => {});
    }

    return { roomId, targetSocketId, releasedLocks, presentationCleared };
  }

  public canSocketEdit(socketId: string): boolean {
    const session = this.socketSessions.get(socketId);
    const roomId = this.socketToRoom.get(socketId);
    if (roomId) {
      const room = this.rooms.get(roomId);
      const user = room?.users[socketId];
      if (user && !user.isHost && !user.canEdit) {
        return false;
      }
    }
    if (!session) return true;
    if (session.isAuthenticated) return true;
    return Date.now() - session.guestStartedAt < FREE_MEETING_LIMIT_MS;
  }

  public removeUser(
    socketId: string,
    expectedRoomId?: string
  ): { roomId: string; releasedLocks: string[]; presentationCleared: boolean } | null {
    const roomId = this.socketToRoom.get(socketId);
    if (!roomId) {
      if (!expectedRoomId) {
        this.socketSessions.delete(socketId);
      }
      return null;
    }
    if (expectedRoomId && roomId !== expectedRoomId) {
      return null;
    }

    this.socketSessions.delete(socketId);
    this.socketToRoom.delete(socketId);
    const room = this.rooms.get(roomId);
    if (!room) return null;

    delete room.users[socketId];

    let presentationCleared = false;
    if (room.activePresentation?.presenterSocketId === socketId) {
      room.activePresentation = null;
      presentationCleared = true;
    }

    // Release any locks held by this disconnected user
    const releasedLocks: string[] = [];
    for (const [objId, lock] of Object.entries(room.locks)) {
      if (lock.socketId === socketId) {
        delete room.locks[objId];
        releasedLocks.push(objId);
      }
    }

    if (Object.keys(room.users).length === 0) {
      room.locks = {};
      room.activePresentation = null;
      // Evict persisted empty-user rooms from RAM when DB is available so RAM stays bounded
      if (isDatabaseConnected() && Object.keys(room.objects).length === 0 && room.messages.length === 0) {
        this.rooms.delete(roomId);
      }
    }

    return { roomId, releasedLocks, presentationCleared };
  }

  public updateCursor(socketId: string, x: number, y: number): { roomId: string } | null {
    const roomId = this.socketToRoom.get(socketId);
    if (!roomId) return null;

    const room = this.rooms.get(roomId);
    if (room && room.users[socketId]) {
      room.users[socketId].x = x;
      room.users[socketId].y = y;
      room.users[socketId].lastActive = Date.now();
      return { roomId };
    }
    return null;
  }

  public acquireLock(
    socketId: string,
    objectId: string
  ): { success: boolean; lock?: EphemeralLock; roomId?: string } {
    const roomId = this.socketToRoom.get(socketId);
    if (!roomId) return { success: false };

    const room = this.rooms.get(roomId);
    if (!room) return { success: false };

    const existingLock = room.locks[objectId];
    const now = Date.now();

    if (existingLock && existingLock.expiresAt > now && existingLock.socketId !== socketId) {
      return { success: false };
    }

    const user = room.users[socketId];
    if (!user) return { success: false };

    const lock: EphemeralLock = {
      objectId,
      socketId,
      nickname: user.nickname,
      color: user.color,
      expiresAt: now + 5000, // 5-second TTL
    };

    room.locks[objectId] = lock;
    return { success: true, lock, roomId };
  }

  public releaseLock(socketId: string, objectId: string): { roomId: string } | null {
    const roomId = this.socketToRoom.get(socketId);
    if (!roomId) return null;

    const room = this.rooms.get(roomId);
    if (!room) return null;

    const lock = room.locks[objectId];
    if (lock && lock.socketId === socketId) {
      delete room.locks[objectId];
      return { roomId };
    }

    return null;
  }

  public saveObject(socketId: string, objectData: CanvasObjectData): { roomId: string; seqId: number } | null {
    const roomId = this.socketToRoom.get(socketId);
    if (!roomId) return null;

    const room = this.rooms.get(roomId);
    if (!room || !objectData.id) return null;

    room.seqId += 1;
    room.objects[objectData.id] = objectData;

    const userId = this.socketSessions.get(socketId)?.userId;
    void this.persistObjectUpsert(room, objectData, userId);

    return { roomId, seqId: room.seqId };
  }

  public deleteObject(socketId: string, objectId: string): { roomId: string; seqId: number } | null {
    const roomId = this.socketToRoom.get(socketId);
    if (!roomId) return null;

    const room = this.rooms.get(roomId);
    if (!room) return null;

    room.seqId += 1;
    delete room.objects[objectId];
    delete room.locks[objectId];

    const userId = this.socketSessions.get(socketId)?.userId;
    if (isDatabaseConnected()) {
      void BoardObjectModel.deleteOne({ boardId: roomId, objectId })
        .then(() => this.persistBoardMeta(room, userId))
        .catch((err) => console.error(`[RoomManager] Failed deleting object ${objectId}:`, err));
    }

    return { roomId, seqId: room.seqId };
  }

  public clearCanvas(socketId: string): { roomId: string } | null {
    const roomId = this.socketToRoom.get(socketId);
    if (!roomId) return null;

    const room = this.rooms.get(roomId);
    if (!room) return null;

    room.seqId += 1;
    room.objects = {};
    room.locks = {};

    const userId = this.socketSessions.get(socketId)?.userId;
    if (isDatabaseConnected()) {
      void BoardObjectModel.deleteMany({ boardId: roomId })
        .then(() => this.persistBoardMeta(room, userId))
        .catch((err) => console.error(`[RoomManager] Failed clearing board ${roomId}:`, err));
    }

    return { roomId };
  }

  public renameBoardBySocket(socketId: string, rawTitle: string): { roomId: string; title: string } | null {
    const roomId = this.socketToRoom.get(socketId);
    if (!roomId) return null;

    const room = this.rooms.get(roomId);
    if (!room) return null;

    const cleanTitle = rawTitle.trim().slice(0, 80) || DEFAULT_BOARD_TITLE;
    room.title = cleanTitle;

    const userId = this.socketSessions.get(socketId)?.userId;
    void this.persistBoardMeta(room, userId);

    return { roomId, title: cleanTitle };
  }

  public async listBoardsForUser(userId: string): Promise<WorkspaceSummary[]> {
    if (isDatabaseConnected()) {
      const docs = await BoardModel.find({
        $or: [{ ownerId: userId }, { collaboratorIds: userId }],
      })
        .sort({ updatedAt: -1 })
        .limit(50)
        .lean();

      return docs.map((d) => ({
        boardId: d.boardId,
        title: d.title || DEFAULT_BOARD_TITLE,
        objectCount: d.objectCount || 0,
        isOwner: d.ownerId === userId,
        createdAt: d.createdAt,
        updatedAt: d.updatedAt,
      }));
    }

    const now = Date.now();
    return Array.from(this.rooms.values())
      .filter((r) => r.ownerId === userId)
      .map((r) => ({
        boardId: r.roomId,
        title: r.title || DEFAULT_BOARD_TITLE,
        objectCount: Object.keys(r.objects).length,
        isOwner: true,
        createdAt: now,
        updatedAt: now,
      }));
  }

  public async createBoardForUser(userId: string, title?: string): Promise<WorkspaceSummary> {
    const boardId = nanoid(12);
    const cleanTitle = title?.trim().slice(0, 80) || 'Untitled Diagram';
    const room = this.createBlankRoom(boardId, userId, cleanTitle);
    this.rooms.set(boardId, room);

    const now = Date.now();
    if (isDatabaseConnected()) {
      await BoardModel.create({
        boardId,
        ownerId: userId,
        collaboratorIds: [userId],
        title: cleanTitle,
        seqId: 0,
        objectCount: 0,
        createdAt: now,
        updatedAt: now,
      });
    }

    return {
      boardId,
      title: cleanTitle,
      objectCount: 0,
      isOwner: true,
      createdAt: now,
      updatedAt: now,
    };
  }

  public async renameBoardById(
    boardId: string,
    userId: string,
    title: string
  ): Promise<WorkspaceSummary | null> {
    const cleanTitle = title.trim().slice(0, 80) || DEFAULT_BOARD_TITLE;
    const cached = this.rooms.get(boardId);
    if (cached) {
      if (cached.ownerId && cached.ownerId !== userId) {
        return null;
      }
      cached.title = cleanTitle;
      if (!cached.ownerId) cached.ownerId = userId;
    }

    if (isDatabaseConnected()) {
      const existing = await BoardModel.findOne({ boardId }).lean();
      if (existing && existing.ownerId && existing.ownerId !== userId) {
        return null;
      }
      const now = Date.now();
      const updated = await BoardModel.findOneAndUpdate(
        { boardId },
        {
          $set: {
            title: cleanTitle,
            ownerId: existing?.ownerId || userId,
            updatedAt: now,
          },
          $setOnInsert: {
            boardId,
            seqId: 0,
            objectCount: 0,
            createdAt: now,
          },
          $addToSet: { collaboratorIds: userId },
        },
        { upsert: true, new: true }
      ).lean();

      return {
        boardId,
        title: updated.title,
        objectCount: updated.objectCount || 0,
        isOwner: updated.ownerId === userId,
        createdAt: updated.createdAt,
        updatedAt: updated.updatedAt,
      };
    }

    if (!cached) return null;
    const now = Date.now();
    return {
      boardId,
      title: cached.title,
      objectCount: Object.keys(cached.objects).length,
      isOwner: true,
      createdAt: now,
      updatedAt: now,
    };
  }

  public async deleteBoardForUser(boardId: string, userId: string): Promise<boolean> {
    if (isDatabaseConnected()) {
      const existing = await BoardModel.findOne({ boardId }).lean();
      if (!existing) {
        // Not stored yet, clean RAM if owned
        const cached = this.rooms.get(boardId);
        if (cached && (!cached.ownerId || cached.ownerId === userId)) {
          this.rooms.delete(boardId);
          return true;
        }
        return false;
      }
      if (existing.ownerId && existing.ownerId !== userId) {
        return false;
      }
      await Promise.all([
        BoardModel.deleteOne({ boardId }),
        BoardObjectModel.deleteMany({ boardId }),
        BoardMessageModel.deleteMany({ boardId }),
      ]);
      this.rooms.delete(boardId);
      return true;
    }

    const cached = this.rooms.get(boardId);
    if (!cached || (cached.ownerId && cached.ownerId !== userId)) {
      return false;
    }
    this.rooms.delete(boardId);
    return true;
  }

  private canManageMessage(socketId: string, target: ChatMessage): boolean {
    if (target.socketId === socketId) return true;
    const callerClientId = this.socketSessions.get(socketId)?.clientId;
    return Boolean(callerClientId && target.clientId && target.clientId === callerClientId);
  }

  public addChatMessage(
    socketId: string,
    text?: string,
    imageUrl?: string
  ): { roomId: string; message: ChatMessage } | null {
    const roomId = this.socketToRoom.get(socketId);
    if (!roomId) return null;

    const room = this.rooms.get(roomId);
    const user = room?.users[socketId];
    if (!room || !user) return null;

    const cleanText = typeof text === 'string' ? text.trim().slice(0, 500) : '';
    const cleanImage =
      typeof imageUrl === 'string' &&
      imageUrl.length <= MAX_CHAT_IMAGE_CHARS &&
      SAFE_DATA_IMAGE_REGEX.test(imageUrl)
        ? imageUrl
        : undefined;

    if (!cleanText && !cleanImage) return null;

    const session = this.socketSessions.get(socketId);
    const message: ChatMessage = {
      id: nanoid(10),
      socketId,
      ...(session?.clientId ? { clientId: session.clientId } : {}),
      nickname: user.nickname,
      color: user.color,
      text: cleanText,
      ...(cleanImage ? { imageUrl: cleanImage } : {}),
      edited: false,
      timestamp: Date.now(),
    };

    room.messages.push(message);
    if (room.messages.length > MAX_CHAT_HISTORY) {
      room.messages = room.messages.slice(-MAX_CHAT_HISTORY);
    }

    if (isDatabaseConnected()) {
      void BoardMessageModel.create({
        boardId: roomId,
        messageId: message.id,
        socketId: message.socketId,
        clientId: message.clientId,
        nickname: message.nickname,
        color: message.color,
        text: message.text,
        imageUrl: message.imageUrl,
        edited: false,
        timestamp: message.timestamp,
      }).catch((err) => {
        console.error(`[RoomManager] Failed persisting chat message (${roomId}):`, err);
      });
    }

    return { roomId, message };
  }

  public editChatMessage(
    socketId: string,
    messageId: string,
    text: string
  ): { roomId: string; id: string; text: string; edited: boolean } | null {
    const roomId = this.socketToRoom.get(socketId);
    if (!roomId || typeof text !== 'string') return null;

    const room = this.rooms.get(roomId);
    if (!room) return null;

    const cleanText = text.trim().slice(0, 500);
    if (!cleanText) return null;

    const target = room.messages.find((m) => m.id === messageId);
    if (!target || !this.canManageMessage(socketId, target)) return null;

    target.text = cleanText;
    target.edited = true;

    if (isDatabaseConnected()) {
      void BoardMessageModel.updateOne(
        { boardId: roomId, messageId: target.id },
        { $set: { text: target.text, edited: true } }
      ).catch((err) => {
        console.error(`[RoomManager] Failed updating chat message (${roomId}):`, err);
      });
    }

    return { roomId, id: target.id, text: target.text, edited: true };
  }

  public deleteChatMessage(
    socketId: string,
    messageId: string
  ): { roomId: string; id: string } | null {
    const roomId = this.socketToRoom.get(socketId);
    if (!roomId) return null;

    const room = this.rooms.get(roomId);
    if (!room) return null;

    const target = room.messages.find((m) => m.id === messageId);
    if (!target || !this.canManageMessage(socketId, target)) return null;

    room.messages = room.messages.filter((m) => m.id !== messageId);

    if (isDatabaseConnected()) {
      void BoardMessageModel.deleteOne({ boardId: roomId, messageId }).catch((err) => {
        console.error(`[RoomManager] Failed deleting chat message (${roomId}):`, err);
      });
    }

    return { roomId, id: messageId };
  }

  public setPresentationState(
    socketId: string,
    isPresenting: boolean,
    slideIndex = 0,
    frameId?: string
  ): { roomId: string; presentation: ActivePresentation | null } | null {
    const roomId = this.socketToRoom.get(socketId);
    if (!roomId) return null;
    const room = this.rooms.get(roomId);
    const user = room?.users[socketId];
    if (!room || !user) return null;

    if (!isPresenting) {
      if (room.activePresentation && room.activePresentation.presenterSocketId !== socketId) {
        return null;
      }
      room.activePresentation = null;
      return { roomId, presentation: null };
    }

    const nextPresentation: ActivePresentation = {
      presenterSocketId: socketId,
      presenterName: user.nickname,
      slideIndex: Math.max(0, Math.floor(slideIndex)),
      ...(frameId ? { frameId } : {}),
      isPresenting: true,
    };
    room.activePresentation = nextPresentation;
    return { roomId, presentation: nextPresentation };
  }

  public getRoomIdForSocket(socketId: string): string | undefined {
    return this.socketToRoom.get(socketId);
  }

  public async getAdminOverviewStats(): Promise<{
    boards: number;
    objects: number;
    messages: number;
    liveRooms: number;
    liveUsers: number;
  }> {
    let liveUsers = 0;
    let liveRooms = 0;
    for (const room of this.rooms.values()) {
      const userCount = Object.keys(room.users).length;
      if (userCount > 0) {
        liveRooms += 1;
        liveUsers += userCount;
      }
    }

    if (isDatabaseConnected()) {
      const [dbBoards, dbObjects, dbMessages] = await Promise.all([
        BoardModel.countDocuments({}),
        BoardObjectModel.countDocuments({}),
        BoardMessageModel.countDocuments({}),
      ]);
      const dbOnlyBoardIds = await BoardModel.distinct('boardId');
      const dbIdSet = new Set(dbOnlyBoardIds);
      let extraRamBoards = 0;
      let extraRamObjects = 0;
      let extraRamMessages = 0;
      for (const room of this.rooms.values()) {
        if (!dbIdSet.has(room.roomId) && (Object.keys(room.users).length > 0 || Object.keys(room.objects).length > 0)) {
          extraRamBoards += 1;
          extraRamObjects += Object.keys(room.objects).length;
          extraRamMessages += room.messages.length;
        }
      }
      return {
        boards: dbBoards + extraRamBoards,
        objects: dbObjects + extraRamObjects,
        messages: dbMessages + extraRamMessages,
        liveRooms,
        liveUsers,
      };
    }

    let objects = 0;
    let messages = 0;
    for (const room of this.rooms.values()) {
      objects += Object.keys(room.objects).length;
      messages += room.messages.length;
    }

    return {
      boards: this.rooms.size,
      objects,
      messages,
      liveRooms,
      liveUsers,
    };
  }

  public async listAllBoardsForAdmin(): Promise<AdminBoardSummary[]> {
    const users = await authService.listAllUsers();
    const userMap = new Map(users.map((u) => [u.id, u]));
    const summaryMap = new Map<string, AdminBoardSummary>();

    if (isDatabaseConnected()) {
      const [boardDocs, msgCounts] = await Promise.all([
        BoardModel.find({}).sort({ updatedAt: -1 }).limit(150).lean(),
        BoardMessageModel.aggregate<{ _id: string; count: number }>([
          { $group: { _id: '$boardId', count: { $sum: 1 } } },
        ]),
      ]);
      const msgCountMap = new Map(msgCounts.map((m) => [m._id, m.count]));

      for (const d of boardDocs) {
        const owner = d.ownerId ? userMap.get(d.ownerId) : undefined;
        const cached = this.rooms.get(d.boardId);
        summaryMap.set(d.boardId, {
          boardId: d.boardId,
          title: d.title || DEFAULT_BOARD_TITLE,
          ownerId: d.ownerId ?? null,
          ownerName: owner?.name,
          ownerEmail: owner?.email,
          objectCount: cached ? Object.keys(cached.objects).length : d.objectCount || 0,
          messageCount: msgCountMap.get(d.boardId) || (cached ? cached.messages.length : 0),
          onlineCount: cached ? Object.keys(cached.users).length : 0,
          isPresenting: Boolean(cached?.activePresentation?.isPresenting),
          source: 'database',
          createdAt: d.createdAt,
          updatedAt: d.updatedAt,
        });
      }
    }

    const now = Date.now();
    for (const room of this.rooms.values()) {
      if (summaryMap.has(room.roomId)) continue;
      const owner = room.ownerId ? userMap.get(room.ownerId) : undefined;
      summaryMap.set(room.roomId, {
        boardId: room.roomId,
        title: room.title || DEFAULT_BOARD_TITLE,
        ownerId: room.ownerId ?? null,
        ownerName: owner?.name,
        ownerEmail: owner?.email,
        objectCount: Object.keys(room.objects).length,
        messageCount: room.messages.length,
        onlineCount: Object.keys(room.users).length,
        isPresenting: Boolean(room.activePresentation?.isPresenting),
        source: 'memory',
        createdAt: now,
        updatedAt: now,
      });
    }

    return Array.from(summaryMap.values()).sort((a, b) => {
      if (b.onlineCount !== a.onlineCount) return b.onlineCount - a.onlineCount;
      return b.updatedAt - a.updatedAt;
    });
  }

  public async getBoardDetailsForAdmin(boardId: string): Promise<{
    boardId: string;
    title: string;
    objectCount: number;
    onlineUsers: UserPresence[];
    messages: ChatMessage[];
  } | null> {
    const cachedBefore = this.rooms.has(boardId);
    const hasPersisted = isDatabaseConnected()
      ? Boolean(
          (await BoardModel.exists({ boardId })) ||
            (await BoardObjectModel.exists({ boardId })) ||
            (await BoardMessageModel.exists({ boardId }))
        )
      : false;

    if (!cachedBefore && !hasPersisted) return null;

    const room = await this.loadOrCreateRoom(boardId);

    return {
      boardId: room.roomId,
      title: room.title || DEFAULT_BOARD_TITLE,
      objectCount: Object.keys(room.objects).length,
      onlineUsers: Object.values(room.users),
      messages: [...room.messages],
    };
  }

  public async deleteBoardAsAdmin(boardId: string): Promise<boolean> {
    let existed = this.rooms.has(boardId);
    if (isDatabaseConnected()) {
      const existing = await BoardModel.exists({ boardId });
      const objExists = await BoardObjectModel.exists({ boardId });
      const msgExists = await BoardMessageModel.exists({ boardId });
      if (existing || objExists || msgExists) existed = true;

      await Promise.all([
        BoardModel.deleteOne({ boardId }),
        BoardObjectModel.deleteMany({ boardId }),
        BoardMessageModel.deleteMany({ boardId }),
      ]);
    }

    const cached = this.rooms.get(boardId);
    if (cached) {
      cached.objects = {};
      cached.locks = {};
      cached.messages = [];
      cached.activePresentation = null;
      if (Object.keys(cached.users).length === 0) {
        this.rooms.delete(boardId);
      }
    }
    return existed;
  }

  public async deleteMessageAsAdmin(boardId: string, messageId: string): Promise<boolean> {
    let deleted = false;
    const room = this.rooms.get(boardId);
    if (room) {
      const before = room.messages.length;
      room.messages = room.messages.filter((m) => m.id !== messageId);
      if (room.messages.length < before) deleted = true;
    }

    if (isDatabaseConnected()) {
      const res = await BoardMessageModel.deleteOne({ boardId, messageId });
      if ((res.deletedCount || 0) > 0) deleted = true;
    }

    return deleted;
  }
}

export const roomManager = new RoomManager();
