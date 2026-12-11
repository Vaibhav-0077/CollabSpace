import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { nanoid } from 'nanoid';
import { isDatabaseConnected } from '../db/connection.js';
import { UserModel, type UserDoc, type UserRole } from '../db/models.js';

export interface AuthUserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role?: UserRole;
  isSuspended?: boolean;
  createdAt: number;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isSuspended?: boolean;
  createdAt: number;
}

function getConfiguredAdminEmails(): Set<string> {
  const combined = [process.env.ADMIN_EMAILS, process.env.ADMIN_EMAIL]
    .filter(Boolean)
    .join(',');
  const set = new Set(
    combined
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
  set.add('admin@collabspace.app');
  return set;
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

export function verifyAuthToken(
  token?: string | null
): { userId: string; email: string; name: string } | null {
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
    this.ensureDemoUserInMemory();
  }

  private loadFromDisk() {
    const candidates = [
      USERS_FILE,
      path.resolve(process.cwd(), 'server/.data/users.json'),
      path.resolve(process.cwd(), '../.data/users.json'),
    ];
    for (const filePath of candidates) {
      try {
        if (fs.existsSync(filePath)) {
          const raw = fs.readFileSync(filePath, 'utf8');
          const list: AuthUserRecord[] = JSON.parse(raw);
          for (const u of list) {
            this.usersByEmail.set(u.email.toLowerCase(), u);
          }
        }
      } catch {
        // Fall back safely if disk is unreadable
      }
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
      // Ignore write failures in read-only containers
    }
  }

  private ensureDemoUserInMemory() {
    const demoEmail = 'demo@collabspace.app';
    if (!this.usersByEmail.has(demoEmail)) {
      this.usersByEmail.set(demoEmail, {
        id: 'user_demo',
        name: 'Demo Collaborator',
        email: demoEmail,
        passwordHash: hashPassword('demo1234'),
        role: 'user',
        isSuspended: false,
        createdAt: Date.now(),
      });
      this.saveToDisk();
    }

    const adminEmail = 'admin@collabspace.app';
    const adminPassword = process.env.ADMIN_DEFAULT_PASSWORD?.trim() || 'admin1234';
    if (!this.usersByEmail.has(adminEmail)) {
      this.usersByEmail.set(adminEmail, {
        id: 'user_admin_default',
        name: 'CollabSpace Admin',
        email: adminEmail,
        passwordHash: hashPassword(adminPassword),
        role: 'admin',
        isSuspended: false,
        createdAt: Date.now(),
      });
      this.saveToDisk();
    }
  }

  /**
   * Syncs local/demo/admin users into MongoDB when database connection is ready.
   */
  public async init(): Promise<void> {
    if (!isDatabaseConnected()) return;

    const adminEmails = getConfiguredAdminEmails();
    try {
      for (const localUser of this.usersByEmail.values()) {
        const lowerEmail = localUser.email.toLowerCase();
        const defaultRole: UserRole =
          localUser.role === 'admin' || adminEmails.has(lowerEmail) ? 'admin' : 'user';
        await UserModel.updateOne(
          { email: lowerEmail },
          {
            $setOnInsert: {
              userId: localUser.id,
              name: localUser.name,
              email: lowerEmail,
              passwordHash: localUser.passwordHash,
              role: defaultRole,
              isSuspended: Boolean(localUser.isSuspended),
              createdAt: localUser.createdAt,
            },
          },
          { upsert: true }
        );
      }

      if (adminEmails.size > 0) {
        await UserModel.updateMany(
          { email: { $in: Array.from(adminEmails) }, role: { $ne: 'admin' } },
          { $set: { role: 'admin' } }
        );
      }
    } catch (err) {
      console.error('[Auth] Failed seeding users to MongoDB:', err);
    }
  }

  private resolveRole(email: string, storedRole?: string): UserRole {
    if (storedRole === 'admin') return 'admin';
    if (getConfiguredAdminEmails().has(email.trim().toLowerCase())) return 'admin';
    return 'user';
  }

  private toPublic(u: {
    id?: string;
    userId?: string;
    name: string;
    email: string;
    role?: UserRole;
    isSuspended?: boolean;
    createdAt: number;
  }): PublicUser {
    return {
      id: u.userId || u.id || '',
      name: u.name,
      email: u.email,
      role: this.resolveRole(u.email, u.role),
      isSuspended: Boolean(u.isSuspended),
      createdAt: u.createdAt,
    };
  }

  private issueToken(id: string, email: string, name: string): string {
    return signToken({
      userId: id,
      email,
      name,
      exp: Date.now() + 30 * 24 * 60 * 60 * 1000, // 30 days
    });
  }

  public async register(
    name: string,
    email: string,
    password: string
  ): Promise<{ token: string; user: PublicUser }> {
    const normalizedEmail = email.trim().toLowerCase();
    const trimmedName = name.trim();
    const createdAt = Date.now();
    const passwordHash = hashPassword(password);
    const userId = nanoid(10);
    const assignedRole = this.resolveRole(normalizedEmail);

    if (isDatabaseConnected()) {
      const existing = await UserModel.findOne({ email: normalizedEmail }).lean();
      if (existing) {
        throw new Error('An account with this email already exists.');
      }

      try {
        await UserModel.create({
          userId,
          name: trimmedName,
          email: normalizedEmail,
          passwordHash,
          role: assignedRole,
          isSuspended: false,
          createdAt,
        });
      } catch (err: any) {
        if (err?.code === 11000) {
          throw new Error('An account with this email already exists.');
        }
        throw err;
      }

      const publicUser: PublicUser = {
        id: userId,
        name: trimmedName,
        email: normalizedEmail,
        role: assignedRole,
        isSuspended: false,
        createdAt,
      };
      return {
        token: this.issueToken(userId, normalizedEmail, trimmedName),
        user: publicUser,
      };
    }

    // Fallback in-memory + JSON persistence when DB is not connected
    if (this.usersByEmail.has(normalizedEmail)) {
      throw new Error('An account with this email already exists.');
    }

    const record: AuthUserRecord = {
      id: userId,
      name: trimmedName,
      email: normalizedEmail,
      passwordHash,
      role: assignedRole,
      isSuspended: false,
      createdAt,
    };
    this.usersByEmail.set(normalizedEmail, record);
    this.saveToDisk();

    return {
      token: this.issueToken(record.id, record.email, record.name),
      user: this.toPublic(record),
    };
  }

  public async login(email: string, password: string): Promise<{ token: string; user: PublicUser }> {
    const normalizedEmail = email.trim().toLowerCase();

    if (isDatabaseConnected()) {
      const doc = await UserModel.findOne({ email: normalizedEmail }).lean();
      if (!doc || !verifyPassword(password, doc.passwordHash)) {
        throw new Error('Invalid email or password.');
      }
      if (doc.isSuspended) {
        throw new Error('This account has been suspended by an administrator.');
      }
      const user = this.toPublic(doc);
      return {
        token: this.issueToken(user.id, user.email, user.name),
        user,
      };
    }

    const record = this.usersByEmail.get(normalizedEmail);
    if (!record || !verifyPassword(password, record.passwordHash)) {
      throw new Error('Invalid email or password.');
    }
    if (record.isSuspended) {
      throw new Error('This account has been suspended by an administrator.');
    }

    return {
      token: this.issueToken(record.id, record.email, record.name),
      user: this.toPublic(record),
    };
  }

  public async getUserFromToken(token?: string | null): Promise<PublicUser | null> {
    const payload = verifyAuthToken(token);
    if (!payload) return null;

    if (isDatabaseConnected()) {
      try {
        const doc = await UserModel.findOne({ email: payload.email.toLowerCase() }).lean();
        if (doc) {
          if (doc.isSuspended) return null;
          return this.toPublic(doc);
        }
      } catch {
        // Fall through to verified token claims
      }
    }

    const existing = this.usersByEmail.get(payload.email.toLowerCase());
    if (existing) {
      if (existing.isSuspended) return null;
      return this.toPublic(existing);
    }

    return {
      id: payload.userId,
      name: payload.name,
      email: payload.email,
      role: this.resolveRole(payload.email),
      isSuspended: false,
      createdAt: Date.now(),
    };
  }

  public async listAllUsers(): Promise<PublicUser[]> {
    if (isDatabaseConnected()) {
      const docs = await UserModel.find({}).sort({ createdAt: -1 }).lean();
      return docs.map((d) => this.toPublic(d));
    }

    return Array.from(this.usersByEmail.values())
      .map((u) => this.toPublic(u))
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  public async getUserCountSummary(): Promise<{ total: number; admins: number; suspended: number }> {
    const users = await this.listAllUsers();
    return {
      total: users.length,
      admins: users.filter((u) => u.role === 'admin').length,
      suspended: users.filter((u) => u.isSuspended).length,
    };
  }

  public async updateUserAsAdmin(
    actorUserId: string,
    targetUserId: string,
    patch: { role?: UserRole; isSuspended?: boolean }
  ): Promise<PublicUser> {
    if (actorUserId === targetUserId) {
      if (patch.role === 'user') {
        throw new Error('You cannot remove your own admin role.');
      }
      if (patch.isSuspended === true) {
        throw new Error('You cannot suspend your own active account.');
      }
    }

    if (isDatabaseConnected()) {
      const targetDoc = await UserModel.findOne({ userId: targetUserId }).lean();
      if (!targetDoc) {
        throw new Error('User not found.');
      }

      const updateFields: Partial<UserDoc> = {};
      if (patch.role) updateFields.role = patch.role;
      if (typeof patch.isSuspended === 'boolean') updateFields.isSuspended = patch.isSuspended;

      const updated = await UserModel.findOneAndUpdate(
        { userId: targetUserId },
        { $set: updateFields },
        { new: true }
      ).lean();

      if (!updated) throw new Error('User not found.');

      const mem = this.usersByEmail.get(updated.email.toLowerCase());
      if (mem) {
        if (patch.role) mem.role = patch.role;
        if (typeof patch.isSuspended === 'boolean') mem.isSuspended = patch.isSuspended;
        this.saveToDisk();
      }
      return this.toPublic(updated);
    }

    const record = Array.from(this.usersByEmail.values()).find((u) => u.id === targetUserId);
    if (!record) {
      throw new Error('User not found.');
    }
    if (patch.role) record.role = patch.role;
    if (typeof patch.isSuspended === 'boolean') record.isSuspended = patch.isSuspended;
    this.saveToDisk();
    return this.toPublic(record);
  }

  public async deleteUserAsAdmin(actorUserId: string, targetUserId: string): Promise<boolean> {
    if (actorUserId === targetUserId) {
      throw new Error('You cannot delete your own active admin account.');
    }

    if (isDatabaseConnected()) {
      const deleted = await UserModel.findOneAndDelete({ userId: targetUserId }).lean();
      if (!deleted) return false;
      this.usersByEmail.delete(deleted.email.toLowerCase());
      this.saveToDisk();
      return true;
    }

    const record = Array.from(this.usersByEmail.values()).find((u) => u.id === targetUserId);
    if (!record) return false;
    this.usersByEmail.delete(record.email.toLowerCase());
    this.saveToDisk();
    return true;
  }
}

export const authService = new AuthService();
