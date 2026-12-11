export const API_BASE_URL = (import.meta as any).env?.VITE_SERVER_URL
  ? (import.meta as any).env.VITE_SERVER_URL
  : (import.meta as any).env?.PROD
  ? window.location.origin
  : 'http://localhost:3001';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role?: 'user' | 'admin';
  isSuspended?: boolean;
  createdAt?: number;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
}

async function parseJsonOrThrow(res: Response) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function loginRequest(email: string, password: string): Promise<AuthResponse> {
  const res = await fetch(`${API_BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  return parseJsonOrThrow(res);
}

export async function registerRequest(
  name: string,
  email: string,
  password: string
): Promise<AuthResponse> {
  const res = await fetch(`${API_BASE_URL}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password }),
  });
  return parseJsonOrThrow(res);
}

export async function fetchMeRequest(token: string): Promise<{ user: AuthUser }> {
  const res = await fetch(`${API_BASE_URL}/api/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJsonOrThrow(res);
}
