import { create } from 'zustand';
import { nanoid } from 'nanoid';
import type { ToolType, SelectedObjectState } from '../types/canvas';
import type { AuthUser } from '../services/authService';

export const MEETING_FREE_LIMIT_SECONDS = 3600; // 1 hour free meeting limit
export type AuthRoute = 'board' | 'login' | 'register' | 'admin';

const RANDOM_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4'];

const getOwnedBoardStorageKey = (userId?: string | null) =>
  userId ? `collabspace_owned_board_${userId}` : 'collabspace_owned_board_guest';

export const saveOwnedBoardId = (boardId: string, userId?: string | null) => {
  try {
    localStorage.setItem(getOwnedBoardStorageKey(userId), boardId);
  } catch {
    // Ignore storage errors
  }
};

export const clearOwnedBoardId = (userId?: string | null) => {
  try {
    localStorage.removeItem(getOwnedBoardStorageKey(userId));
    localStorage.removeItem('collabspace_last_board_id');
  } catch {
    // Ignore storage errors
  }
};

function resolveRouteFromPath(pathname: string): AuthRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/login') return 'login';
  if (clean === '/register' || clean === '/signup') return 'register';
  if (clean === '/admin') return 'admin';
  return 'board';
}

function computeRemainingSeconds(startedAt: number): number {
  const elapsedSec = Math.floor((Date.now() - startedAt) / 1000);
  return Math.max(0, MEETING_FREE_LIMIT_SECONDS - elapsedSec);
}

export interface CollaboratorInfo {
  socketId: string;
  nickname: string;
  color: string;
  x: number;
  y: number;
  isHost?: boolean;
  canEdit?: boolean;
}

export interface RemoteLockInfo {
  objectId: string;
  socketId: string;
  nickname: string;
  color: string;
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

export interface PendingJsonImport {
  fileName: string;
  objects?: Record<string, any>[];
  error?: string;
}

export interface SlideInfo {
  id: string;
  title: string;
  index: number;
  isFallback?: boolean;
}

export interface ActivePresentationInfo {
  presenterSocketId: string;
  presenterName: string;
  slideIndex: number;
  frameId?: string;
  isPresenting: boolean;
}

interface CanvasStoreState {
  activeTool: ToolType;
  selectedFill: string;
  selectedStroke: string;
  strokeWidth: number;
  zoom: number;
  theme: 'dark' | 'light';
  roughMode: boolean;
  boardTitle: string;
  boardId: string;
  nickname: string;
  userColor: string;
  canUndo: boolean;
  canRedo: boolean;
  showGrid: boolean;
  hasObjects: boolean;
  isShareModalOpen: boolean;
  isExportModalOpen: boolean;
  isAIModalOpen: boolean;
  isTemplatesModalOpen: boolean;
  isWorkspacesModalOpen: boolean;
  isShapesPanelOpen: boolean;
  selectedObject: SelectedObjectState | null;
  pendingJsonImport: PendingJsonImport | null;

  // Auth, Routing, Host Permissions & 1-Hour Meeting Timer Limit
  clientId: string;
  openedViaDirectRoomUrl: boolean;
  authRoute: AuthRoute;
  authToken: string | null;
  authUser: AuthUser | null;
  guestSessionStartedAt: number;
  remainingSeconds: number;
  isTimerLocked: boolean;
  canEditBoard: boolean;
  isRoomHost: boolean;
  isEditLocked: boolean;
  isMeetingLimitModalOpen: boolean;
  roomNotice: string | null;

  // Real-Time Multiplayer State
  isConnected: boolean;
  mySocketId: string | null;
  collaborators: Record<string, CollaboratorInfo>;
  remoteLocks: Record<string, RemoteLockInfo>;
  followingSocketId: string | null;
  chatMessages: ChatMessage[];
  unreadChatCount: number;
  isChatOpen: boolean;

  // Presentation Mode State
  isPresenting: boolean;
  currentSlideIndex: number;
  presentationSlides: SlideInfo[];
  isBroadcastPresenting: boolean;
  activePresentation: ActivePresentationInfo | null;

  // Actions
  setActiveTool: (tool: ToolType) => void;
  setSelectedFill: (fill: string) => void;
  setSelectedStroke: (stroke: string) => void;
  setStrokeWidth: (width: number) => void;
  setZoom: (zoom: number) => void;
  setTheme: (theme: 'dark' | 'light') => void;
  toggleTheme: () => void;
  setRoughMode: (rough: boolean) => void;
  toggleRoughMode: () => void;
  setBoardTitle: (title: string) => void;
  setBoardId: (id: string) => void;
  switchBoard: (id: string, title?: string, opts?: { directUrl?: boolean }) => void;
  createOwnBoard: () => void;
  setNickname: (name: string) => void;
  setUndoRedoState: (canUndo: boolean, canRedo: boolean) => void;
  toggleGrid: () => void;
  setHasObjects: (has: boolean) => void;
  setIsShareModalOpen: (open: boolean) => void;
  setIsExportModalOpen: (open: boolean) => void;
  setIsAIModalOpen: (open: boolean) => void;
  setIsTemplatesModalOpen: (open: boolean) => void;
  setIsWorkspacesModalOpen: (open: boolean) => void;
  setIsShapesPanelOpen: (open: boolean) => void;
  toggleShapesPanel: () => void;
  setSelectedObject: (obj: SelectedObjectState | null) => void;
  setPendingJsonImport: (pending: PendingJsonImport | null) => void;

  // Auth & Meeting Timer Actions
  navigateTo: (route: AuthRoute) => void;
  syncRouteFromLocation: () => void;
  setAuthSession: (token: string, user: AuthUser) => void;
  updateAuthUser: (user: AuthUser) => void;
  logout: () => void;
  setIsMeetingLimitModalOpen: (open: boolean) => void;
  setRoomNotice: (notice: string | null) => void;
  tickMeetingTimer: () => void;
  forceExpireMeetingTimer: () => void;

  // Real-time Actions
  setIsConnected: (connected: boolean) => void;
  setMySocketId: (id: string | null) => void;
  setCollaborators: (users: Record<string, CollaboratorInfo>) => void;
  addCollaborator: (user: CollaboratorInfo) => void;
  removeCollaborator: (socketId: string) => void;
  updateCollaboratorCursor: (socketId: string, x: number, y: number) => void;
  setRemoteLock: (lock: RemoteLockInfo) => void;
  setRemoteLocks: (locks: Record<string, RemoteLockInfo>) => void;
  removeRemoteLock: (objectId: string) => void;
  setFollowingSocketId: (id: string | null) => void;
  setRoomPermissions: (canEdit: boolean, isHost: boolean) => void;
  updateCollaboratorPermission: (socketId: string, canEdit: boolean, isHost?: boolean) => void;
  setIsChatOpen: (open: boolean) => void;
  setChatMessages: (messages: ChatMessage[]) => void;
  addChatMessage: (message: ChatMessage) => void;
  editChatMessage: (id: string, text: string, edited: boolean) => void;
  deleteChatMessage: (id: string) => void;
  setIsPresenting: (presenting: boolean) => void;
  setCurrentSlideIndex: (index: number) => void;
  setPresentationSlides: (slides: SlideInfo[]) => void;
  setIsBroadcastPresenting: (broadcast: boolean) => void;
  setActivePresentation: (presentation: ActivePresentationInfo | null) => void;
}

export const useCanvasStore = create<CanvasStoreState>((set, get) => {
  let savedToken: string | null = null;
  let savedAuthUser: AuthUser | null = null;
  try {
    savedToken = localStorage.getItem('collabspace_auth_token');
    const rawUser = localStorage.getItem('collabspace_auth_user');
    if (savedToken && rawUser) {
      savedAuthUser = JSON.parse(rawUser);
    }
  } catch {
    savedToken = null;
    savedAuthUser = null;
  }

  // Only open a specific room directly if the URL explicitly targets /b/:boardId.
  // Otherwise open the signed-in user's (or guest's) own board—never someone else's old View-Only room.
  const pathParts = window.location.pathname.split('/');
  const hasExplicitRoomInUrl = pathParts[1] === 'b' && Boolean(pathParts[2]);
  let ownedBoardFromStorage: string | null = null;
  try {
    ownedBoardFromStorage = localStorage.getItem(getOwnedBoardStorageKey(savedAuthUser?.id));
  } catch {
    ownedBoardFromStorage = null;
  }
  const existingBoardId = hasExplicitRoomInUrl
    ? pathParts[2]
    : ownedBoardFromStorage || nanoid(12);

  const initialRoute = resolveRouteFromPath(window.location.pathname);

  let guestSessionStartedAt = Date.now();
  try {
    const rawStart = localStorage.getItem('collabspace_guest_meeting_start');
    if (rawStart) {
      const parsed = Number(rawStart);
      if (Number.isFinite(parsed) && parsed > 0 && parsed <= Date.now()) {
        guestSessionStartedAt = parsed;
      } else {
        localStorage.setItem('collabspace_guest_meeting_start', String(guestSessionStartedAt));
      }
    } else {
      localStorage.setItem('collabspace_guest_meeting_start', String(guestSessionStartedAt));
    }
  } catch {
    // Ignore storage access errors
  }

  const initialRemaining = computeRemainingSeconds(guestSessionStartedAt);
  const initialLocked = !savedAuthUser && initialRemaining <= 0;

  const savedName =
    savedAuthUser?.name ||
    localStorage.getItem('collabspace_nickname') ||
    `Guest ${Math.floor(100 + Math.random() * 900)}`;

  let clientId = '';
  try {
    clientId = localStorage.getItem('collabspace_client_id') || '';
    if (!clientId) {
      clientId = nanoid(16);
      localStorage.setItem('collabspace_client_id', clientId);
    }
  } catch {
    clientId = nanoid(16);
  }
  const savedColor =
    localStorage.getItem('collabspace_color') ||
    RANDOM_COLORS[Math.floor(Math.random() * RANDOM_COLORS.length)];
  const rawTheme = localStorage.getItem('collabspace_theme');
  const savedTheme: 'dark' | 'light' = rawTheme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', savedTheme);
  const savedRoughMode = localStorage.getItem('collabspace_rough_mode') === 'true';

  return {
    activeTool: 'select',
    selectedFill: 'transparent',
    selectedStroke: savedTheme === 'dark' ? '#6366f1' : '#1e293b',
    strokeWidth: 2,
    zoom: 1.0,
    theme: savedTheme,
    roughMode: savedRoughMode,
    boardTitle: 'Architecture Ideation',
    boardId: existingBoardId,
    nickname: savedName,
    userColor: savedColor,
    canUndo: false,
    canRedo: false,
    showGrid: true,
    hasObjects: false,
    isShareModalOpen: false,
    isExportModalOpen: false,
    isAIModalOpen: false,
    isTemplatesModalOpen: false,
    isWorkspacesModalOpen: false,
    isShapesPanelOpen: false,
    selectedObject: null,
    pendingJsonImport: null,

    clientId,
    openedViaDirectRoomUrl: hasExplicitRoomInUrl,
    authRoute: initialRoute,
    authToken: savedToken,
    authUser: savedAuthUser,
    guestSessionStartedAt,
    remainingSeconds: initialRemaining,
    isTimerLocked: initialLocked,
    canEditBoard: true,
    isRoomHost: true,
    isEditLocked: initialLocked,
    isMeetingLimitModalOpen: initialLocked && initialRoute === 'board',
    roomNotice: null,

    // Real-time state
    isConnected: false,
    mySocketId: null,
    collaborators: {},
    remoteLocks: {},
    followingSocketId: null,
    chatMessages: [],
    unreadChatCount: 0,
    isChatOpen: false,
    isPresenting: false,
    currentSlideIndex: 0,
    presentationSlides: [],
    isBroadcastPresenting: true,
    activePresentation: null,

    setActiveTool: (activeTool) => set({ activeTool }),
    setSelectedFill: (selectedFill) => set({ selectedFill }),
    setSelectedStroke: (selectedStroke) => set({ selectedStroke }),
    setStrokeWidth: (strokeWidth) => set({ strokeWidth }),
    setZoom: (zoom) => set({ zoom }),
    setTheme: (theme) => {
      const normalized: 'dark' | 'light' = theme === 'dark' ? 'dark' : 'light';
      localStorage.setItem('collabspace_theme', normalized);
      document.documentElement.setAttribute('data-theme', normalized);
      set({ theme: normalized });
    },
    toggleTheme: () => set((state) => {
      const nextTheme = state.theme === 'dark' ? 'light' : 'dark';
      localStorage.setItem('collabspace_theme', nextTheme);
      document.documentElement.setAttribute('data-theme', nextTheme);
      return { theme: nextTheme };
    }),
    setRoughMode: (roughMode) => {
      localStorage.setItem('collabspace_rough_mode', String(roughMode));
      set({ roughMode });
    },
    toggleRoughMode: () => set((state) => {
      const nextRough = !state.roughMode;
      localStorage.setItem('collabspace_rough_mode', String(nextRough));
      return { roughMode: nextRough };
    }),
    setBoardTitle: (boardTitle) => set({ boardTitle }),
    setBoardId: (boardId) => set({ boardId }),
    switchBoard: (boardId, title, opts) => {
      const targetPath = `/b/${boardId}`;
      if (window.location.pathname !== targetPath) {
        window.history.pushState({}, '', targetPath);
      }
      set({
        boardId,
        boardTitle: title || 'Architecture Ideation',
        openedViaDirectRoomUrl: opts?.directUrl ?? false,
        authRoute: 'board',
        isConnected: false,
        mySocketId: null,
        collaborators: {},
        remoteLocks: {},
        followingSocketId: null,
        chatMessages: [],
        unreadChatCount: 0,
        isPresenting: false,
        currentSlideIndex: 0,
        presentationSlides: [],
        activePresentation: null,
        selectedObject: null,
        pendingJsonImport: null,
        canEditBoard: true,
        isRoomHost: true,
        isEditLocked: get().isTimerLocked,
        isWorkspacesModalOpen: false,
        roomNotice: null,
      });
    },
    createOwnBoard: () => {
      const newBoardId = nanoid(12);
      saveOwnedBoardId(newBoardId, get().authUser?.id);
      get().switchBoard(newBoardId, 'Architecture Ideation', { directUrl: false });
    },
    setNickname: (nickname) => {
      localStorage.setItem('collabspace_nickname', nickname);
      set({ nickname });
    },
    setUndoRedoState: (canUndo, canRedo) => set({ canUndo, canRedo }),
    toggleGrid: () => set((state) => ({ showGrid: !state.showGrid })),
    setHasObjects: (hasObjects) => set({ hasObjects }),
    setIsShareModalOpen: (isShareModalOpen) => set({ isShareModalOpen }),
    setIsExportModalOpen: (isExportModalOpen) => set({ isExportModalOpen }),
    setIsAIModalOpen: (isAIModalOpen) => set({ isAIModalOpen }),
    setIsTemplatesModalOpen: (isTemplatesModalOpen) => set({ isTemplatesModalOpen }),
    setIsWorkspacesModalOpen: (isWorkspacesModalOpen) => set({ isWorkspacesModalOpen }),
    setIsShapesPanelOpen: (isShapesPanelOpen) => set({ isShapesPanelOpen }),
    toggleShapesPanel: () => set((state) => ({ isShapesPanelOpen: !state.isShapesPanelOpen })),
    setSelectedObject: (selectedObject) => set({ selectedObject }),
    setPendingJsonImport: (pendingJsonImport) => set({ pendingJsonImport }),

    // Auth & Meeting Timer Actions
    navigateTo: (authRoute) => {
      const targetPath =
        authRoute === 'login'
          ? '/login'
          : authRoute === 'register'
          ? '/register'
          : authRoute === 'admin'
          ? '/admin'
          : `/b/${get().boardId}`;
      if (window.location.pathname !== targetPath) {
        window.history.pushState({}, '', targetPath);
      }
      set({ authRoute });
    },
    syncRouteFromLocation: () => {
      const route = resolveRouteFromPath(window.location.pathname);
      const pathParts = window.location.pathname.split('/');
      if (pathParts[1] === 'b' && pathParts[2]) {
        set({ authRoute: route, boardId: pathParts[2], openedViaDirectRoomUrl: true });
      } else {
        set({ authRoute: route });
      }
    },
    setAuthSession: (authToken, authUser) => {
      const state = get();
      try {
        localStorage.setItem('collabspace_auth_token', authToken);
        localStorage.setItem('collabspace_auth_user', JSON.stringify(authUser));
        localStorage.setItem('collabspace_nickname', authUser.name);
      } catch {
        // Ignore storage errors
      }

      // If signing into an account while not explicitly invited to someone else's board (or sitting idle/locked),
      // land on this account's own board rather than keeping a previous View-Only/guest board.
      let targetBoardId = state.boardId;
      let switchedBoard = false;
      const shouldSwitchToAccountBoard =
        !state.openedViaDirectRoomUrl && (!state.isRoomHost || !state.hasObjects);

      if (shouldSwitchToAccountBoard) {
        try {
          targetBoardId =
            localStorage.getItem(getOwnedBoardStorageKey(authUser.id)) || nanoid(12);
        } catch {
          targetBoardId = nanoid(12);
        }
        switchedBoard = targetBoardId !== state.boardId;
      }

      const targetBoardPath = `/b/${targetBoardId}`;
      if (window.location.pathname !== targetBoardPath) {
        window.history.pushState({}, '', targetBoardPath);
      }

      set({
        authToken,
        authUser,
        nickname: authUser.name,
        boardId: targetBoardId,
        ...(switchedBoard
          ? {
              boardTitle: 'Architecture Ideation',
              openedViaDirectRoomUrl: false,
              isConnected: false,
              mySocketId: null,
              collaborators: {},
              remoteLocks: {},
              followingSocketId: null,
              chatMessages: [],
              unreadChatCount: 0,
              activePresentation: null,
              selectedObject: null,
              canEditBoard: true,
              isRoomHost: true,
            }
          : {}),
        isTimerLocked: false,
        isEditLocked: switchedBoard ? false : !state.canEditBoard,
        isMeetingLimitModalOpen: false,
        authRoute: 'board',
      });
    },
    updateAuthUser: (authUser) => {
      try {
        localStorage.setItem('collabspace_auth_user', JSON.stringify(authUser));
        localStorage.setItem('collabspace_nickname', authUser.name);
      } catch {
        // Ignore storage errors
      }
      set({
        authUser,
        nickname: authUser.name,
      });
    },
    logout: () => {
      const state = get();
      try {
        localStorage.removeItem('collabspace_auth_token');
        localStorage.removeItem('collabspace_auth_user');
      } catch {
        // Ignore storage errors
      }
      let guestBoardId = state.boardId;
      const shouldSwitchToGuestBoard = !state.openedViaDirectRoomUrl || state.isRoomHost;
      if (shouldSwitchToGuestBoard) {
        try {
          guestBoardId = localStorage.getItem(getOwnedBoardStorageKey(null)) || nanoid(12);
        } catch {
          guestBoardId = nanoid(12);
        }
      }
      const switched = guestBoardId !== state.boardId;
      if (switched) {
        const targetPath = `/b/${guestBoardId}`;
        if (window.location.pathname !== targetPath) {
          window.history.pushState({}, '', targetPath);
        }
      }
      const rem = computeRemainingSeconds(state.guestSessionStartedAt);
      const timerLocked = rem <= 0;
      const nextCanEdit = switched ? true : state.canEditBoard;
      const locked = timerLocked || !nextCanEdit;
      set({
        authToken: null,
        authUser: null,
        boardId: guestBoardId,
        ...(switched
          ? {
              boardTitle: 'Architecture Ideation',
              openedViaDirectRoomUrl: false,
              isConnected: false,
              mySocketId: null,
              collaborators: {},
              remoteLocks: {},
              followingSocketId: null,
              chatMessages: [],
              unreadChatCount: 0,
              activePresentation: null,
              selectedObject: null,
              canEditBoard: true,
              isRoomHost: true,
            }
          : {}),
        isWorkspacesModalOpen: false,
        remainingSeconds: rem,
        isTimerLocked: timerLocked,
        isEditLocked: locked,
        isMeetingLimitModalOpen: timerLocked && state.authRoute === 'board',
      });
    },
    setIsMeetingLimitModalOpen: (isMeetingLimitModalOpen) => set({ isMeetingLimitModalOpen }),
    setRoomNotice: (roomNotice) => set({ roomNotice }),
    tickMeetingTimer: () => {
      const state = get();
      if (state.authUser) {
        const expectedLock = !state.canEditBoard;
        if (state.isTimerLocked || state.isEditLocked !== expectedLock) {
          set({
            isTimerLocked: false,
            isEditLocked: expectedLock,
            isMeetingLimitModalOpen: false,
          });
        }
        return;
      }
      const nextRemaining = computeRemainingSeconds(state.guestSessionStartedAt);
      const justExpired = state.remainingSeconds > 0 && nextRemaining === 0;
      const timerLocked = nextRemaining <= 0;
      const shouldLock = timerLocked || !state.canEditBoard;

      if (
        nextRemaining !== state.remainingSeconds ||
        timerLocked !== state.isTimerLocked ||
        shouldLock !== state.isEditLocked ||
        justExpired
      ) {
        set({
          remainingSeconds: nextRemaining,
          isTimerLocked: timerLocked,
          isEditLocked: shouldLock,
          isMeetingLimitModalOpen: justExpired ? true : state.isMeetingLimitModalOpen,
        });
      }
    },
    forceExpireMeetingTimer: () => {
      const state = get();
      if (state.authUser) return;
      const expiredStart = Date.now() - MEETING_FREE_LIMIT_SECONDS * 1000;
      try {
        localStorage.setItem('collabspace_guest_meeting_start', String(expiredStart));
      } catch {
        // Ignore storage errors
      }
      set({
        guestSessionStartedAt: expiredStart,
        remainingSeconds: 0,
        isTimerLocked: true,
        isEditLocked: true,
        isMeetingLimitModalOpen: true,
      });
    },

    // Real-time actions
    setIsConnected: (isConnected) => set({ isConnected }),
    setMySocketId: (mySocketId) => set({ mySocketId }),
    setCollaborators: (collaborators) => set({ collaborators }),
    addCollaborator: (user) => set((state) => ({
      collaborators: { ...state.collaborators, [user.socketId]: user },
    })),
    removeCollaborator: (socketId) => set((state) => {
      const updated = { ...state.collaborators };
      delete updated[socketId];
      return { 
        collaborators: updated,
        followingSocketId: state.followingSocketId === socketId ? null : state.followingSocketId,
      };
    }),
    updateCollaboratorCursor: (socketId, x, y) => set((state) => {
      const user = state.collaborators[socketId];
      if (!user) return state;
      return {
        collaborators: {
          ...state.collaborators,
          [socketId]: { ...user, x, y },
        },
      };
    }),
    setRemoteLock: (lock) => set((state) => ({
      remoteLocks: { ...state.remoteLocks, [lock.objectId]: lock },
    })),
    setRemoteLocks: (remoteLocks) => set({ remoteLocks }),
    removeRemoteLock: (objectId) => set((state) => {
      const updated = { ...state.remoteLocks };
      delete updated[objectId];
      return { remoteLocks: updated };
    }),
    setFollowingSocketId: (followingSocketId) => set({ followingSocketId }),
    setRoomPermissions: (canEditBoard, isRoomHost) =>
      set((state) => ({
        canEditBoard,
        isRoomHost,
        isEditLocked: state.isTimerLocked || !canEditBoard,
      })),
    updateCollaboratorPermission: (socketId, canEdit, isHost) =>
      set((state) => {
        const updated = { ...state.collaborators };
        if (updated[socketId]) {
          updated[socketId] = {
            ...updated[socketId],
            canEdit,
            ...(isHost !== undefined ? { isHost } : {}),
          };
        }
        const isSelf = socketId === state.mySocketId;
        const nextCanEditBoard = isSelf ? canEdit : state.canEditBoard;
        const nextIsRoomHost = isSelf && isHost !== undefined ? isHost : state.isRoomHost;
        return {
          collaborators: updated,
          canEditBoard: nextCanEditBoard,
          isRoomHost: nextIsRoomHost,
          isEditLocked: state.isTimerLocked || !nextCanEditBoard,
        };
      }),
    setIsChatOpen: (isChatOpen) =>
      set((state) => ({
        isChatOpen,
        unreadChatCount: isChatOpen ? 0 : state.unreadChatCount,
      })),
    setChatMessages: (chatMessages) =>
      set({
        chatMessages: chatMessages.slice(-100),
        unreadChatCount: 0,
      }),
    addChatMessage: (message) =>
      set((state) => {
        if (state.chatMessages.some((m) => m.id === message.id)) {
          return state;
        }
        const shouldCountUnread = !state.isChatOpen && message.socketId !== state.mySocketId;
        return {
          chatMessages: [...state.chatMessages.slice(-99), message],
          unreadChatCount: shouldCountUnread ? state.unreadChatCount + 1 : state.unreadChatCount,
        };
      }),
    editChatMessage: (id, text, edited) =>
      set((state) => ({
        chatMessages: state.chatMessages.map((m) => (m.id === id ? { ...m, text, edited } : m)),
      })),
    deleteChatMessage: (id) =>
      set((state) => ({
        chatMessages: state.chatMessages.filter((m) => m.id !== id),
      })),
    setIsPresenting: (isPresenting) => set({ isPresenting }),
    setCurrentSlideIndex: (currentSlideIndex) => set({ currentSlideIndex }),
    setPresentationSlides: (presentationSlides) => set({ presentationSlides }),
    setIsBroadcastPresenting: (isBroadcastPresenting) => set({ isBroadcastPresenting }),
    setActivePresentation: (activePresentation) => set({ activePresentation }),
  };
});
