import { io } from 'socket.io-client';
import { SOCKET_URL } from '@/lib/utils';

let socketInstance = null;

export function connectSocket(accessToken) {
  if (!accessToken) return null;
  if (socketInstance) {
    if (socketInstance.auth?.token !== accessToken) {
      socketInstance.auth = { ...socketInstance.auth, token: accessToken };
      socketInstance.disconnect().connect();
    } else if (!socketInstance.connected) {
      socketInstance.connect();
    }
    return socketInstance;
  }

  socketInstance = io(SOCKET_URL, {
    auth: { token: accessToken },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 5,
  });

  return socketInstance;
}

export function disconnectSocket() {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}

export function getSocket() {
  return socketInstance;
}
