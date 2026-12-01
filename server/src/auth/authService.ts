import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { nanoid } from 'nanoid';

export interface AuthUserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: number;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  createdAt: number;
}

const TOKEN_SECRET =
  process.env.AUTH_SECRET || 'collabspace-dev-secret-change-in-production-2026';
const DATA_DIR = path.resolve(process.cwd(), '.data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function signToken(payload: { userId: string; email: string; name: string; exp: number }): string {
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAuthToken(token?: string | null): { userId: string; email: string; name: string } | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', TOKEN_SECRET).update(encoded).digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!parsed.userId || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return { userId: parsed.userId, email: parsed.email, name: parsed.name };
  } catch {
    return null;
  }
}

class AuthService {
  private usersByEmail: Map<string, AuthUserRecord> = new Map();

  constructor() {
    this.loadFromDisk();
    this.ensureDemoUser();
  }

  private loadFromDisk() {
    try {
      if (fs.existsSync(USERS_FILE)) {
        const raw = fs.readFileSync(USERS_FILE, 'utf8');
        const list: AuthUserRecord[] = JSON.parse(raw);
        for (const u of list) {
          this.usersByEmail.set(u.email.toLowerCase(), u);
        }
      }
    } catch {
      // Fall back safely to in-memory storage if disk is read-only
    }
  }

  private saveToDisk() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(
        USERS_FILE,
        JSON.stringify(Array.from(this.usersByEmail.values()), null, 2),
        'utf8'
      );
    } catch {
      // Ignore write failures in ephemeral/read-only containers
    }
  }

  private ensureDemoUser() {
    const demoEmail = 'demo@collabspace.app';
    if (!this.usersByEmail.has(demoEmail)) {
      this.usersByEmail.set(demoEmail, {
        id: 'user_demo',
        name: 'Demo Collaborator',
        email: demoEmail,
        passwordHash: hashPassword('demo1234'),
        createdAt: Date.now(),
      });
      this.saveToDisk();
    }
  }

  private toPublic(u: AuthUserRecord): PublicUser {
    return { id: u.id, name: u.name, email: u.email, createdAt: u.createdAt };
  }

  public register(name: string, email: string, password: string): { token: string; user: PublicUser } {
    const normalizedEmail = email.trim().toLowerCase();
    if (this.usersByEmail.has(normalizedEmail)) {
      throw new Error('An account with this email already exists.');
    }

    const record: AuthUserRecord = {
      id: nanoid(10),
      name: name.trim(),
      email: normalizedEmail,
      passwordHash: hashPassword(password),
      createdAt: Date.now(),
    };
    this.usersByEmail.set(normalizedEmail, record);
    this.saveToDisk();

    const token = signToken({
      userId: record.id,
      email: record.email,
      name: record.name,
      exp: Date.now() + 30 * 24 * 60 * 60 * 1000, // 30 days
    });

    return { token, user: this.toPublic(record) };
  }

  public login(email: string, password: string): { token: string; user: PublicUser } {
    const normalizedEmail = email.trim().toLowerCase();
    const record = this.usersByEmail.get(normalizedEmail);
    if (!record || !verifyPassword(password, record.passwordHash)) {
      throw new Error('Invalid email or password.');
    }

    const token = signToken({
      userId: record.id,
      email: record.email,
      name: record.name,
      exp: Date.now() + 30 * 24 * 60 * 60 * 1000,
    });

    return { token, user: this.toPublic(record) };
  }

  public getUserFromToken(token?: string | null): PublicUser | null {
    const payload = verifyAuthToken(token);
    if (!payload) return null;
    const existing = this.usersByEmail.get(payload.email.toLowerCase());
    if (existing) return this.toPublic(existing);
    // Token still cryptographically valid even across fresh server instances
    return {
      id: payload.userId,
      name: payload.name,
      email: payload.email,
      createdAt: Date.now(),
    };
  }
}

export const authService = new AuthService();
