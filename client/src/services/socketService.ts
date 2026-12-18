import { io, type Socket } from 'socket.io-client';
import {
  useCanvasStore,
  saveOwnedBoardId,
  clearOwnedBoardId,
  type ChatMessage,
  type ActivePresentationInfo,
} from '../store/canvasStore';

class SocketService {
  private socket: Socket | null = null;
  private activeRoomId: string | null = null;
  private lastSocketId: string | null = null;
  private backendUrl = (import.meta as any).env?.VITE_SERVER_URL 
    ? (import.meta as any).env.VITE_SERVER_URL 
    : ((import.meta as any).env?.PROD ? window.location.origin : 'http://localhost:3001');

  // Callbacks for Canvas mutation updates
  public onRemoteObjectAdded?: (object: any) => void;
  public onRemoteObjectModified?: (object: any) => void;
  public onRemoteObjectTransforming?: (data: { id: string; left: number; top: number; scaleX?: number; scaleY?: number; angle?: number }) => void;
  public onRemoteObjectRemoved?: (id: string) => void;
  public onRemoteCanvasCleared?: () => void;
  public onRoomInitialized?: (objects: Record<string, any>) => void;
  public onBoardRenamed?: (title: string) => void;
  public onLaserPointer?: (data: { socketId: string; x: number; y: number; color: string }) => void;
  public onUserViewport?: (data: { socketId: string; sceneCenterX: number; sceneCenterY: number; zoom: number }) => void;

  private resetTransientRoomState() {
    const store = useCanvasStore.getState();
    store.setIsConnected(false);
    store.setMySocketId(null);
    store.setCollaborators({});
    store.setRemoteLocks({});
    store.setFollowingSocketId(null);
    store.setActivePresentation(null);
  }

  public connect(
    roomId: string,
    nickname: string,
    color: string,
    authToken?: string | null,
    guestStartedAt?: number
  ) {
    if (this.socket) {
      const stale = this.socket;
      this.socket = null;
      stale.removeAllListeners();
      stale.disconnect();
    }

    const socket = io(this.backendUrl, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    });
    this.socket = socket;
    this.activeRoomId = roomId;
    this.lastSocketId = null;

    const isStale = () => this.socket !== socket;

    socket.on('connect', () => {
      if (isStale()) return;
      console.log('⚡ Connected to CollabSpace Socket Server:', socket.id);
      this.lastSocketId = socket.id || null;
      const store = useCanvasStore.getState();
      store.setIsConnected(true);
      store.setMySocketId(socket.id || null);

      socket.emit('join_room', {
        roomId,
        nickname,
        color,
        authToken: authToken ?? store.authToken ?? undefined,
        guestStartedAt: guestStartedAt ?? store.guestSessionStartedAt,
        clientId: store.clientId,
      });
    });

    socket.on('disconnect', () => {
      if (isStale()) return;
      console.log('🔌 Disconnected from CollabSpace server');
      this.resetTransientRoomState();
    });

    // Room Initialization: receive current active members, title, permissions, and objects
    socket.on(
      'room_init',
      (data: { room: any; yourSocketId: string; canEdit?: boolean; isHost?: boolean }) => {
        if (isStale()) return;
        const store = useCanvasStore.getState();
        const canEdit = data.canEdit ?? true;
        const isHost = data.isHost ?? true;

        // If user opened root / (not an invited /b/:id URL) and landed on another person's View-Only board,
        // automatically leave that trapped board and open a clean editable workspace for this user.
        if (!store.openedViaDirectRoomUrl && !isHost && !canEdit) {
          clearOwnedBoardId(store.authUser?.id);
          store.createOwnBoard();
          return;
        }

        if (isHost) {
          saveOwnedBoardId(roomId, store.authUser?.id);
        }

        store.setMySocketId(data.yourSocketId || socket.id || null);
        store.setCollaborators(data.room.users || {});
        store.setRemoteLocks(data.room.locks || {});
        store.setRoomPermissions(canEdit, isHost);
        store.setChatMessages(Array.isArray(data.room.messages) ? data.room.messages : []);
        const activePres: ActivePresentationInfo | null = data.room.activePresentation || null;
        store.setActivePresentation(activePres);
        if (activePres && activePres.presenterSocketId !== data.yourSocketId) {
          store.setFollowingSocketId(activePres.presenterSocketId);
        }
        if (typeof data.room.title === 'string' && data.room.title.trim()) {
          store.setBoardTitle(data.room.title);
        }
        if (this.onRoomInitialized && data.room.objects) {
          this.onRoomInitialized(data.room.objects);
        }
      }
    );

    // Collaborator edit permissions updated live by room host
    socket.on(
      'collaborator_permission_updated',
      ({ socketId, canEdit, isHost }: { socketId: string; canEdit: boolean; isHost?: boolean }) => {
        if (isStale()) return;
        useCanvasStore.getState().updateCollaboratorPermission(socketId, canEdit, isHost);
      }
    );

    // Synced Board Title updates
    socket.on('board_renamed', ({ title }: { title: string }) => {
      if (isStale()) return;
      useCanvasStore.getState().setBoardTitle(title);
      if (this.onBoardRenamed) {
        this.onBoardRenamed(title);
      }
    });

    // User joined
    socket.on('user_joined', (user: any) => {
      if (isStale()) return;
      useCanvasStore.getState().addCollaborator(user);
    });

    // User left
    socket.on('user_left', ({ socketId }: { socketId: string }) => {
      if (isStale()) return;
      useCanvasStore.getState().removeCollaborator(socketId);
    });

    // Remote Cursor update
    socket.on('cursor_update', ({ socketId, x, y }: { socketId: string; x: number; y: number }) => {
      if (isStale()) return;
      useCanvasStore.getState().updateCollaboratorCursor(socketId, x, y);
    });

    // Ephemeral object locked
    socket.on('object_locked', (lock: any) => {
      if (isStale()) return;
      useCanvasStore.getState().setRemoteLock(lock);
    });

    // Object unlocked
    socket.on('object_unlocked', ({ objectId }: { objectId: string }) => {
      if (isStale()) return;
      useCanvasStore.getState().removeRemoteLock(objectId);
    });

    // Remote object transforming during drag
    socket.on('object_transforming', (data: any) => {
      if (isStale()) return;
      if (this.onRemoteObjectTransforming) {
        this.onRemoteObjectTransforming(data);
      }
    });

    // Remote object modified (committed)
    socket.on('object_modified', ({ object }: { object: any }) => {
      if (isStale()) return;
      if (this.onRemoteObjectModified) {
        this.onRemoteObjectModified(object);
      }
    });

    // Remote object added
    socket.on('object_added', ({ object }: { object: any }) => {
      if (isStale()) return;
      if (this.onRemoteObjectAdded) {
        this.onRemoteObjectAdded(object);
      }
    });

    // Remote object removed
    socket.on('object_removed', ({ id }: { id: string }) => {
      if (isStale()) return;
      if (this.onRemoteObjectRemoved) {
        this.onRemoteObjectRemoved(id);
      }
    });

    // Canvas cleared
    socket.on('canvas_cleared', () => {
      if (isStale()) return;
      if (this.onRemoteCanvasCleared) {
        this.onRemoteCanvasCleared();
      }
    });

    // Remote Laser pointer
    socket.on('laser_pointer', (data: { socketId: string; x: number; y: number; color: string }) => {
      if (isStale()) return;
      if (this.onLaserPointer) {
        this.onLaserPointer(data);
      }
    });

    // Remote User Viewport (Follow Me mode)
    socket.on('user_viewport', (data: { socketId: string; sceneCenterX: number; sceneCenterY: number; zoom: number }) => {
      if (isStale()) return;
      if (this.onUserViewport) {
        this.onUserViewport(data);
      }
    });

    // Server enforced 1-hour free meeting timer expiration
    socket.on('session_expired', () => {
      if (isStale()) return;
      const state = useCanvasStore.getState();
      if (!state.authUser) {
        state.forceExpireMeetingTimer();
      }
    });

    // Live Project Chat updates
    socket.on('chat_message', (message: ChatMessage) => {
      if (isStale()) return;
      useCanvasStore.getState().addChatMessage(message);
    });

    socket.on('message_edited', ({ id, text, edited }: { id: string; text: string; edited: boolean }) => {
      if (isStale()) return;
      useCanvasStore.getState().editChatMessage(id, text, edited);
    });

    socket.on('message_deleted', ({ id }: { id: string }) => {
      if (isStale()) return;
      useCanvasStore.getState().deleteChatMessage(id);
    });

    // Live Presentation Sync
    socket.on('presentation_updated', (presentation: ActivePresentationInfo | null) => {
      if (isStale()) return;
      const state = useCanvasStore.getState();
      const prevPresenterId = state.activePresentation?.presenterSocketId || null;
      state.setActivePresentation(presentation);

      if (presentation && presentation.presenterSocketId !== state.mySocketId) {
        // Automatically tune in when presenter begins presenting
        if (prevPresenterId !== presentation.presenterSocketId) {
          state.setFollowingSocketId(presentation.presenterSocketId);
        }
      } else if (!presentation && state.followingSocketId && state.followingSocketId === prevPresenterId) {
        state.setFollowingSocketId(null);
      }
    });

    // Host deleted/removed this collaborator from the room
    socket.on('removed_from_room', ({ roomId: kickedRoomId, message }: { roomId: string; message: string }) => {
      if (isStale()) return;
      const store = useCanvasStore.getState();
      this.disconnect();
      try {
        localStorage.removeItem(`collabspace_board_${kickedRoomId}`);
      } catch {
        // Ignore storage errors
      }
      store.createOwnBoard();
      store.setRoomNotice(message || 'You were removed from this board by the host.');
    });
  }

  public authenticate(authToken: string, nickname?: string) {
    this.socket?.emit('authenticate', { authToken, nickname });
  }

  public emitSetCollaboratorPermission(targetSocketId: string, canEdit: boolean) {
    this.socket?.emit('set_collaborator_permission', { targetSocketId, canEdit });
  }

  public emitRemoveCollaborator(targetSocketId: string) {
    this.socket?.emit('remove_collaborator', { targetSocketId });
  }

  public emitBoardRename(title: string) {
    this.socket?.emit('board_rename', { title });
  }

  public emitCursorMove(x: number, y: number) {
    this.socket?.emit('cursor_move', { x, y });
  }

  public emitLaserPointer(x: number, y: number, color: string) {
    this.socket?.emit('laser_pointer', { x, y, color });
  }

  public emitViewportMove(sceneCenterX: number, sceneCenterY: number, zoom: number) {
    this.socket?.emit('viewport_move', { sceneCenterX, sceneCenterY, zoom });
  }

  public emitObjectLock(objectId: string) {
    this.socket?.emit('object_lock', { objectId });
  }

  public emitObjectUnlock(objectId: string) {
    this.socket?.emit('object_unlock', { objectId });
  }

  public emitObjectTransforming(data: { id: string; left: number; top: number; scaleX?: number; scaleY?: number; angle?: number }) {
    this.socket?.emit('object_transforming', data);
  }

  public emitObjectModified(object: any) {
    this.socket?.emit('object_modified', { object });
  }

  public emitObjectAdded(object: any) {
    this.socket?.emit('object_added', { object });
  }

  public emitObjectRemoved(id: string) {
    this.socket?.emit('object_removed', { id });
  }

  public emitCanvasClear() {
    this.socket?.emit('canvas_clear');
  }

  public emitChatMessage(text: string, imageUrl?: string) {
    this.socket?.emit('chat_message', { text, imageUrl });
  }

  public emitEditMessage(id: string, text: string) {
    this.socket?.emit('edit_message', { id, text });
  }

  public emitDeleteMessage(id: string) {
    this.socket?.emit('delete_message', { id });
  }

  public emitPresentationUpdate(data: { isPresenting: boolean; slideIndex?: number; frameId?: string }) {
    this.socket?.emit('presentation_update', data);
  }

  public isConnectedTo(roomId: string): boolean {
    return Boolean(this.socket?.connected && this.activeRoomId === roomId);
  }

  public leaveActiveRoomImmediately(useBeacon = false) {
    const roomId = this.activeRoomId;
    const socket = this.socket;
    const socketId = socket?.id || this.lastSocketId;

    if (
      useBeacon &&
      roomId &&
      socketId &&
      typeof navigator !== 'undefined' &&
      typeof navigator.sendBeacon === 'function'
    ) {
      try {
        const leaveUrl = `${this.backendUrl}/api/rooms/${encodeURIComponent(roomId)}/leave`;
        const payload = new Blob([JSON.stringify({ socketId })], {
          type: 'text/plain;charset=UTF-8',
        });
        navigator.sendBeacon(leaveUrl, payload);
      } catch {
        // Ignore beacon send errors on unload
      }
    }

    this.disconnect();
  }

  public disconnect() {
    this.activeRoomId = null;
    this.lastSocketId = null;
    if (this.socket) {
      const stale = this.socket;
      this.socket = null;
      stale.removeAllListeners();
      if (stale.connected) {
        stale.emit('leave_room');
      }
      stale.disconnect();
    }
    this.resetTransientRoomState();
  }
}

export const socketService = new SocketService();
