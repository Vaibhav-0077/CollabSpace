import { API_BASE_URL } from './authService';

export interface WorkspaceSummary {
  boardId: string;
  title: string;
  objectCount: number;
  isOwner: boolean;
  createdAt: number;
  updatedAt: number;
}

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as any).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function fetchWorkspacesRequest(token: string): Promise<WorkspaceSummary[]> {
  const res = await fetch(`${API_BASE_URL}/api/boards`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await parseJsonOrThrow<{ boards: WorkspaceSummary[] }>(res);
  return data.boards || [];
}

export async function createWorkspaceRequest(
  token: string,
  title?: string
): Promise<WorkspaceSummary> {
  const res = await fetch(`${API_BASE_URL}/api/boards`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(title ? { title } : {}),
  });
  const data = await parseJsonOrThrow<{ board: WorkspaceSummary }>(res);
  return data.board;
}

export async function renameWorkspaceRequest(
  token: string,
  boardId: string,
  title: string
): Promise<WorkspaceSummary> {
  const res = await fetch(`${API_BASE_URL}/api/boards/${encodeURIComponent(boardId)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ title }),
  });
  const data = await parseJsonOrThrow<{ board: WorkspaceSummary }>(res);
  return data.board;
}

export async function deleteWorkspaceRequest(token: string, boardId: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/api/boards/${encodeURIComponent(boardId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  await parseJsonOrThrow<{ deleted: boolean }>(res);
}
