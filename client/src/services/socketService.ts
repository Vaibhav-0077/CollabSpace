import { io, type Socket } from 'socket.io-client';
import { useCanvasStore, type ChatMessage, type ActivePresentationInfo } from '../store/canvasStore';

class SocketService {
  private socket: Socket | null = null;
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

  public connect(
    roomId: string,
    nickname: string,
    color: string,
    authToken?: string | null,
    guestStartedAt?: number
  ) {
    if (this.socket) {
      this.socket.disconnect();
    }

    this.socket = io(this.backendUrl, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    });

    const store = useCanvasStore.getState();

    this.socket.on('connect', () => {
      console.log('⚡ Connected to CollabSpace Socket Server:', this.socket?.id);
      store.setIsConnected(true);
      store.setMySocketId(this.socket?.id || null);

      const latestState = useCanvasStore.getState();
      this.socket?.emit('join_room', {
        roomId,
        nickname,
        color,
        authToken: authToken ?? latestState.authToken ?? undefined,
        guestStartedAt: guestStartedAt ?? latestState.guestSessionStartedAt,
        clientId: latestState.clientId,
      });
    });

    this.socket.on('disconnect', () => {
      console.log('🔌 Disconnected from CollabSpace server');
      store.setIsConnected(false);
      store.setMySocketId(null);
    });

    // Room Initialization: receive current active members, title, permissions, and objects
    this.socket.on(
      'room_init',
      (data: { room: any; yourSocketId: string; canEdit?: boolean; isHost?: boolean }) => {
        store.setCollaborators(data.room.users || {});
        store.setRemoteLocks(data.room.locks || {});
        store.setRoomPermissions(data.canEdit ?? true, data.isHost ?? true);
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
    this.socket.on(
      'collaborator_permission_updated',
      ({ socketId, canEdit }: { socketId: string; canEdit: boolean }) => {
        store.updateCollaboratorPermission(socketId, canEdit);
      }
    );

    // Synced Board Title updates
    this.socket.on('board_renamed', ({ title }: { title: string }) => {
      store.setBoardTitle(title);
      if (this.onBoardRenamed) {
        this.onBoardRenamed(title);
      }
    });

    // User joined
    this.socket.on('user_joined', (user: any) => {
      store.addCollaborator(user);
    });

    // User left
    this.socket.on('user_left', ({ socketId }: { socketId: string }) => {
      store.removeCollaborator(socketId);
    });

    // Remote Cursor update
    this.socket.on('cursor_update', ({ socketId, x, y }: { socketId: string; x: number; y: number }) => {
      store.updateCollaboratorCursor(socketId, x, y);
    });

    // Ephemeral object locked
    this.socket.on('object_locked', (lock: any) => {
      store.setRemoteLock(lock);
    });

    // Object unlocked
    this.socket.on('object_unlocked', ({ objectId }: { objectId: string }) => {
      store.removeRemoteLock(objectId);
    });

    // Remote object transforming during drag
    this.socket.on('object_transforming', (data: any) => {
      if (this.onRemoteObjectTransforming) {
        this.onRemoteObjectTransforming(data);
      }
    });

    // Remote object modified (committed)
    this.socket.on('object_modified', ({ object }: { object: any }) => {
      if (this.onRemoteObjectModified) {
        this.onRemoteObjectModified(object);
      }
    });

    // Remote object added
    this.socket.on('object_added', ({ object }: { object: any }) => {
      if (this.onRemoteObjectAdded) {
        this.onRemoteObjectAdded(object);
      }
    });

    // Remote object removed
    this.socket.on('object_removed', ({ id }: { id: string }) => {
      if (this.onRemoteObjectRemoved) {
        this.onRemoteObjectRemoved(id);
      }
    });

    // Canvas cleared
    this.socket.on('canvas_cleared', () => {
      if (this.onRemoteCanvasCleared) {
        this.onRemoteCanvasCleared();
      }
    });

    // Remote Laser pointer
    this.socket.on('laser_pointer', (data: { socketId: string; x: number; y: number; color: string }) => {
      if (this.onLaserPointer) {
        this.onLaserPointer(data);
      }
    });

    // Remote User Viewport (Follow Me mode)
    this.socket.on('user_viewport', (data: { socketId: string; sceneCenterX: number; sceneCenterY: number; zoom: number }) => {
      if (this.onUserViewport) {
        this.onUserViewport(data);
      }
    });

    // Server enforced 1-hour free meeting timer expiration
    this.socket.on('session_expired', () => {
      const state = useCanvasStore.getState();
      if (!state.authUser) {
        state.forceExpireMeetingTimer();
      }
    });

    // Live Project Chat updates
    this.socket.on('chat_message', (message: ChatMessage) => {
      useCanvasStore.getState().addChatMessage(message);
    });

    this.socket.on('message_edited', ({ id, text, edited }: { id: string; text: string; edited: boolean }) => {
      useCanvasStore.getState().editChatMessage(id, text, edited);
    });

    this.socket.on('message_deleted', ({ id }: { id: string }) => {
      useCanvasStore.getState().deleteChatMessage(id);
    });

    // Live Presentation Sync
    this.socket.on('presentation_updated', (presentation: ActivePresentationInfo | null) => {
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
  }

  public authenticate(authToken: string, nickname?: string) {
    this.socket?.emit('authenticate', { authToken, nickname });
  }

  public emitSetCollaboratorPermission(targetSocketId: string, canEdit: boolean) {
    this.socket?.emit('set_collaborator_permission', { targetSocketId, canEdit });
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

  public disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }
}

export const socketService = new SocketService();
