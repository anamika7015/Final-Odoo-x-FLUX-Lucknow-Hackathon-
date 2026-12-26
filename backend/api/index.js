import { createApp } from '../src/app.js';
import { connectDB } from '../src/config/db.js';
import { validateEnv } from '../src/config/env.js';

const app = createApp();

// Vercel reuses warm function instances, so cache the connection between requests.
let databaseReady;

export default async function handler(req, res) {
  try {
    validateEnv();
    if (!databaseReady) {
      databaseReady = connectDB().catch((error) => {
        databaseReady = undefined;
        throw error;
      });
    }
    await databaseReady;
    return app(req, res);
  } catch (error) {
    console.error('[API] Request initialization failed:', error);
    return res.status(503).json({
      success: false,
      message: 'API service is temporarily unavailable',
    });
  }
}
