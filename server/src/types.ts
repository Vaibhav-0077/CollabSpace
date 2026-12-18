export interface UserPresence {
  socketId: string;
  nickname: string;
  color: string;
  x: number;
  y: number;
  lastActive: number;
  isHost?: boolean;
  canEdit?: boolean;
}

export interface EphemeralLock {
  objectId: string;
  socketId: string;
  nickname: string;
  color: string;
  expiresAt: number;
}

export interface CanvasObjectData {
  id: string;
  [key: string]: any;
}

export interface ChatMessage {
  id: string;
  socketId: string;
  clientId?: string;
  nickname: string;
  color: string;
  text: string;
  imageUrl?: string;
  edited?: boolean;
  timestamp: number;
}

export interface ActivePresentation {
  presenterSocketId: string;
  presenterName: string;
  slideIndex: number;
  frameId?: string;
  isPresenting: boolean;
}

export interface RoomState {
  roomId: string;
  title: string;
  ownerId?: string | null;
  hostClientId?: string | null;
  allowedEditors?: string[];
  users: Record<string, UserPresence>;
  locks: Record<string, EphemeralLock>;
  objects: Record<string, CanvasObjectData>;
  messages: ChatMessage[];
  activePresentation?: ActivePresentation | null;
  seqId: number;
}

export interface WorkspaceSummary {
  boardId: string;
  title: string;
  objectCount: number;
  isOwner: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface AdminBoardSummary {
  boardId: string;
  title: string;
  ownerId: string | null;
  ownerName?: string;
  ownerEmail?: string;
  objectCount: number;
  messageCount: number;
  onlineCount: number;
  isPresenting: boolean;
  source: 'database' | 'memory';
  createdAt: number;
  updatedAt: number;
}

export interface ClientToServerEvents {
  join_room: (data: {
    roomId: string;
    nickname: string;
    color: string;
    authToken?: string;
    guestStartedAt?: number;
    clientId?: string;
  }) => void;
  authenticate: (data: { authToken: string; nickname?: string }) => void;
  set_collaborator_permission: (data: { targetSocketId: string; canEdit: boolean }) => void;
  remove_collaborator: (data: { targetSocketId: string }) => void;
  leave_room: () => void;
  board_rename: (data: { title: string }) => void;
  cursor_move: (data: { x: number; y: number }) => void;
  laser_pointer: (data: { x: number; y: number; color: string }) => void;
  viewport_move: (data: { sceneCenterX: number; sceneCenterY: number; zoom: number }) => void;
  object_lock: (data: { objectId: string }) => void;
  object_unlock: (data: { objectId: string }) => void;
  object_transforming: (data: { id: string; left: number; top: number; scaleX?: number; scaleY?: number; angle?: number }) => void;
  object_modified: (data: { object: CanvasObjectData }) => void;
  object_added: (data: { object: CanvasObjectData }) => void;
  object_removed: (data: { id: string }) => void;
  canvas_clear: () => void;
  chat_message: (data: { text?: string; imageUrl?: string }) => void;
  edit_message: (data: { id: string; text: string }) => void;
  delete_message: (data: { id: string }) => void;
  presentation_update: (data: { isPresenting: boolean; slideIndex?: number; frameId?: string }) => void;
}

export interface ServerToClientEvents {
  room_init: (data: {
    room: RoomState;
    yourSocketId: string;
    canEdit: boolean;
    isHost: boolean;
  }) => void;
  collaborator_permission_updated: (data: { socketId: string; canEdit: boolean; isHost?: boolean }) => void;
  board_renamed: (data: { title: string }) => void;
  user_joined: (user: UserPresence) => void;
  user_left: (data: { socketId: string }) => void;
  cursor_update: (data: { socketId: string; x: number; y: number }) => void;
  laser_pointer: (data: { socketId: string; x: number; y: number; color: string }) => void;
  user_viewport: (data: { socketId: string; sceneCenterX: number; sceneCenterY: number; zoom: number }) => void;
  object_locked: (lock: EphemeralLock) => void;
  object_unlocked: (data: { objectId: string }) => void;
  object_transforming: (data: { id: string; left: number; top: number; scaleX?: number; scaleY?: number; angle?: number }) => void;
  object_modified: (data: { object: CanvasObjectData; seqId: number }) => void;
  object_added: (data: { object: CanvasObjectData; seqId: number }) => void;
  object_removed: (data: { id: string; seqId: number }) => void;
  canvas_cleared: () => void;
  chat_message: (message: ChatMessage) => void;
  message_edited: (data: { id: string; text: string; edited: boolean }) => void;
  message_deleted: (data: { id: string }) => void;
  presentation_updated: (presentation: ActivePresentation | null) => void;
  session_expired: (data: { message: string }) => void;
  removed_from_room: (data: { roomId: string; message: string }) => void;
}
