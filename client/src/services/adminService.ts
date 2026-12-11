import { API_BASE_URL, type AuthUser } from './authService';

export interface AdminOverviewResponse {
  counts: {
    users: number;
    admins: number;
    suspendedUsers: number;
    boards: number;
    objects: number;
    messages: number;
    liveRooms: number;
    liveUsers: number;
  };
  system: {
    status: string;
    database: {
      connected: boolean;
      dbName: string;
      mode: 'mongodb' | 'fallback';
      message: string;
    };
    ai: {
      provider: string;
      configured: boolean;
    };
    uptimeSeconds: number;
    freeGuestLimitMinutes: number;
    time: string;
  };
}

export interface AdminUserItem extends AuthUser {
  role: 'user' | 'admin';
  isSuspended: boolean;
  createdAt: number;
  ownedBoardsCount: number;
}

export interface AdminBoardItem {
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

export interface AdminBoardDetails {
  boardId: string;
  title: string;
  objectCount: number;
  onlineUsers: Array<{
    socketId: string;
    nickname: string;
    color: string;
    isHost?: boolean;
    canEdit?: boolean;
  }>;
  messages: Array<{
    id: string;
    nickname: string;
    color: string;
    text: string;
    imageUrl?: string;
    edited?: boolean;
    timestamp: number;
  }>;
}

async function parseAdminJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as any).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function fetchAdminOverviewRequest(token: string): Promise<AdminOverviewResponse> {
  const res = await fetch(`${API_BASE_URL}/api/admin/overview`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseAdminJson<AdminOverviewResponse>(res);
}

export async function fetchAdminUsersRequest(token: string): Promise<AdminUserItem[]> {
  const res = await fetch(`${API_BASE_URL}/api/admin/users`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await parseAdminJson<{ users: AdminUserItem[] }>(res);
  return data.users || [];
}

export async function updateAdminUserRequest(
  token: string,
  userId: string,
  patch: { role?: 'user' | 'admin'; isSuspended?: boolean }
): Promise<AuthUser> {
  const res = await fetch(`${API_BASE_URL}/api/admin/users/${encodeURIComponent(userId)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(patch),
  });
  const data = await parseAdminJson<{ user: AuthUser }>(res);
  return data.user;
}

export async function deleteAdminUserRequest(token: string, userId: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/api/admin/users/${encodeURIComponent(userId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  await parseAdminJson<{ deleted: boolean }>(res);
}

export async function fetchAdminBoardsRequest(token: string): Promise<AdminBoardItem[]> {
  const res = await fetch(`${API_BASE_URL}/api/admin/boards`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await parseAdminJson<{ boards: AdminBoardItem[] }>(res);
  return data.boards || [];
}

export async function fetchAdminBoardDetailsRequest(
  token: string,
  roomId: string
): Promise<AdminBoardDetails> {
  const res = await fetch(`${API_BASE_URL}/api/admin/boards/${encodeURIComponent(roomId)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseAdminJson<AdminBoardDetails>(res);
}

export async function deleteAdminBoardRequest(token: string, roomId: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/api/admin/boards/${encodeURIComponent(roomId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  await parseAdminJson<{ deleted: boolean }>(res);
}

export async function deleteAdminMessageRequest(
  token: string,
  roomId: string,
  messageId: string
): Promise<void> {
  const res = await fetch(
    `${API_BASE_URL}/api/admin/boards/${encodeURIComponent(roomId)}/messages/${encodeURIComponent(messageId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  await parseAdminJson<{ deleted: boolean }>(res);
}
