import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ROLES } from '../constants/index.js';
import { User } from '../models/index.js';
import { registerSocketIO } from '../services/notification.service.js';

export function initSockets(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: env.corsOrigins,
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  registerSocketIO(io);

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || (
        socket.handshake.headers.authorization?.startsWith('Bearer ')
          ? socket.handshake.headers.authorization.slice(7)
          : null
      );
      if (!token) return next(new Error('Authentication required'));

      const payload = jwt.verify(token, env.jwtAccessSecret);
      const user = await User.findById(payload.sub).select('_id name role accountStatus +authVersion').lean();
      if (
        !user
        || user.accountStatus === 'SUSPENDED'
        || (payload.authVersion || 0) !== (user.authVersion || 0)
      ) return next(new Error('Unauthorized'));

      socket.user = user;
      socket.data.tokenExpiresAt = payload.exp ? payload.exp * 1_000 : 0;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = String(socket.user._id);
    socket.join(`user:${userId}`);
    socket.join('availability:public');
    if (socket.user.role === ROLES.OWNER) socket.join(`owner:${userId}`);
    if (socket.user.role === ROLES.SUPER_ADMIN) socket.join('admin:availability');

    const expiryDelay = socket.data.tokenExpiresAt - Date.now();
    const expiryTimer = expiryDelay > 0
      ? setTimeout(() => socket.disconnect(true), expiryDelay)
      : null;

    socket.on('disconnect', () => {
      if (expiryTimer) clearTimeout(expiryTimer);
    });
  });

  return io;
}
