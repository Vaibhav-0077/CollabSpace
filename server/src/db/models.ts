import mongoose, { Schema } from 'mongoose';

export type UserRole = 'user' | 'admin';

export interface UserDoc {
  userId: string;
  name: string;
  email: string;
  passwordHash: string;
  role?: UserRole;
  isSuspended?: boolean;
  createdAt: number;
}

export interface BoardDoc {
  boardId: string;
  ownerId: string | null;
  hostClientId?: string | null;
  allowedEditors?: string[];
  collaboratorIds: string[];
  title: string;
  seqId: number;
  objectCount: number;
  createdAt: number;
  updatedAt: number;
}

export interface BoardObjectDoc {
  boardId: string;
  objectId: string;
  data: Record<string, any>;
  updatedAt: number;
}

export interface BoardMessageDoc {
  boardId: string;
  messageId: string;
  socketId: string;
  clientId?: string;
  nickname: string;
  color: string;
  text: string;
  imageUrl?: string;
  edited?: boolean;
  timestamp: number;
}

const userSchema = new Schema<UserDoc>(
  {
    userId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['user', 'admin'], default: 'user', index: true },
    isSuspended: { type: Boolean, default: false },
    createdAt: { type: Number, default: () => Date.now() },
  },
  { versionKey: false }
);

const boardSchema = new Schema<BoardDoc>(
  {
    boardId: { type: String, required: true, unique: true, index: true },
    ownerId: { type: String, default: null, index: true },
    hostClientId: { type: String, default: null },
    allowedEditors: { type: [String], default: [] },
    collaboratorIds: { type: [String], default: [], index: true },
    title: { type: String, default: 'Architecture Ideation', trim: true },
    seqId: { type: Number, default: 0 },
    objectCount: { type: Number, default: 0 },
    createdAt: { type: Number, default: () => Date.now() },
    updatedAt: { type: Number, default: () => Date.now(), index: true },
  },
  { versionKey: false }
);

const boardObjectSchema = new Schema<BoardObjectDoc>(
  {
    boardId: { type: String, required: true, index: true },
    objectId: { type: String, required: true },
    data: { type: Schema.Types.Mixed, required: true },
    updatedAt: { type: Number, default: () => Date.now() },
  },
  { versionKey: false }
);

boardObjectSchema.index({ boardId: 1, objectId: 1 }, { unique: true });

const boardMessageSchema = new Schema<BoardMessageDoc>(
  {
    boardId: { type: String, required: true, index: true },
    messageId: { type: String, required: true },
    socketId: { type: String, required: true },
    clientId: { type: String },
    nickname: { type: String, required: true },
    color: { type: String, required: true },
    text: { type: String, default: '' },
    imageUrl: { type: String },
    edited: { type: Boolean, default: false },
    timestamp: { type: Number, required: true, index: true },
  },
  { versionKey: false }
);

boardMessageSchema.index({ boardId: 1, messageId: 1 }, { unique: true });
boardMessageSchema.index({ boardId: 1, timestamp: -1 });

export const UserModel =
  mongoose.models.User || mongoose.model<UserDoc>('User', userSchema, 'users');

export const BoardModel =
  mongoose.models.Board || mongoose.model<BoardDoc>('Board', boardSchema, 'boards');

export const BoardObjectModel =
  mongoose.models.BoardObject ||
  mongoose.model<BoardObjectDoc>('BoardObject', boardObjectSchema, 'board_objects');

export const BoardMessageModel =
  mongoose.models.BoardMessage ||
  mongoose.model<BoardMessageDoc>('BoardMessage', boardMessageSchema, 'board_messages');
