import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';

const envCandidates = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), '../.env'),
  path.resolve(process.cwd(), 'server/.env'),
];

for (const candidate of envCandidates) {
  if (fs.existsSync(candidate)) {
    dotenv.config({ path: candidate });
    break;
  }
}

export const DB_NAME = process.env.MONGODB_DB_NAME?.trim() || 'collabspaceDB';

let lastConnectionMessage = 'Initializing database connection...';

function redactMongoUri(uri: string): string {
  return uri.replace(/:\/\/([^:]+):([^@]+)@/, '://$1:***@');
}

export function isDatabaseConnected(): boolean {
  return mongoose.connection.readyState === 1;
}

export function getDatabaseStatus(): {
  connected: boolean;
  dbName: string;
  mode: 'mongodb' | 'fallback';
  message: string;
} {
  const connected = isDatabaseConnected();
  return {
    connected,
    dbName: DB_NAME,
    mode: connected ? 'mongodb' : 'fallback',
    message: connected ? `Connected to MongoDB (${DB_NAME})` : lastConnectionMessage,
  };
}

export async function connectDatabase(): Promise<boolean> {
  const rawUri = process.env.MONGODB_URI?.trim() || '';

  if (!rawUri) {
    lastConnectionMessage =
      'MONGODB_URI is not set in .env; running in temporary fallback mode.';
    console.warn(`[DB] ${lastConnectionMessage}`);
    return false;
  }

  if (rawUri.includes('<db_password>')) {
    lastConnectionMessage =
      'Replace <db_password> in .env with your MongoDB Atlas password to enable persistent collabspaceDB storage.';
    console.warn(`[DB] ${lastConnectionMessage}`);
    return false;
  }

  try {
    mongoose.connection.on('disconnected', () => {
      lastConnectionMessage = 'MongoDB disconnected';
      console.warn('[DB] MongoDB connection lost');
    });

    mongoose.connection.on('reconnected', () => {
      lastConnectionMessage = `Connected to MongoDB (${DB_NAME})`;
      console.log(`[DB] Reconnected to MongoDB database "${DB_NAME}"`);
    });

    await mongoose.connect(rawUri, {
      dbName: DB_NAME,
      serverSelectionTimeoutMS: 8000,
    });

    lastConnectionMessage = `Connected to MongoDB (${DB_NAME})`;
    console.log(
      `🗄️  Connected to MongoDB "${DB_NAME}" (${redactMongoUri(rawUri)})`
    );
    return true;
  } catch (err: any) {
    const reason = err?.message || 'Unknown MongoDB connection error';
    lastConnectionMessage = `MongoDB connection failed (${reason}); using fallback storage.`;
    console.error(`[DB] ${lastConnectionMessage}`);
    return false;
  }
}
