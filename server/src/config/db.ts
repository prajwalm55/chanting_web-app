import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { env } from './env.js';

let memoryServer: MongoMemoryServer | null = null;

export async function connectDb(): Promise<void> {
  mongoose.set('strictQuery', true);

  let uri = env.mongoUri;

  if (env.useMemoryDb || uri === 'memory') {
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri('ramakoti');
    console.log('[db] Using in-memory MongoDB (dev fallback)');
  }

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 15_000,
  });
  console.log('[db] Connected to MongoDB');
  if (uri.includes('mongodb+srv://')) {
    console.log('[db] Using MongoDB Atlas cluster');
  }}

export async function disconnectDb(): Promise<void> {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
