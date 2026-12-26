import http from 'http';
import { createApp } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env, validateEnv } from './config/env.js';
import { startScheduler } from './jobs/scheduler.js';
import { initSockets } from './sockets/index.js';

async function bootstrap() {
  validateEnv();
  await connectDB();

  const app = createApp();
  const server = http.createServer(app);
  initSockets(server);
  startScheduler();

  server.listen(env.port, () => {
    console.log(`[API] Dharti Agri Rental server listening on http://localhost:${env.port}`);
  });

  const shutdown = async (signal) => {
    console.log(`[API] Received ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

bootstrap().catch((err) => {
  console.error('[FATAL] Failed to start server:', err);
  process.exit(1);
});
