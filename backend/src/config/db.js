import mongoose from 'mongoose';
import { env } from './env.js';

let retries = 0;
const MAX_RETRIES = 5;

export async function connectDB() {
  mongoose.set('strictQuery', true);
  while (retries < MAX_RETRIES) {
    try {
      await mongoose.connect(env.mongodbUri, {
        autoIndex: !env.isProd,
        serverSelectionTimeoutMS: 5000,
      });
      console.log(`[DB] Connected to MongoDB: ${mongoose.connection.name}`);
      return mongoose.connection;
    } catch (err) {
      retries += 1;
      console.error(`[DB] Connection attempt ${retries} failed:`, err.message);
      if (retries >= MAX_RETRIES) {
        throw err;
      }
      await new Promise((res) => setTimeout(res, 2000 * retries));
    }
  }
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    console.log('[DB] Disconnected from MongoDB');
  }
}
