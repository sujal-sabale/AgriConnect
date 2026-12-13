import { io } from 'socket.io-client';
import { isBackendConfigured } from './apiClient';

let socketInstance = null;
let activeToken = null;

export function connectSocket(token) {
  if (!isBackendConfigured || !token) return null;
  if (socketInstance && activeToken === token) {
    if (!socketInstance.connected) socketInstance.connect();
    return socketInstance;
  }

  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }

  const baseUrl =
    (import.meta.env.VITE_API_BASE_URL || '').trim() || window.location.origin;

  activeToken = token;
  socketInstance = io(baseUrl, {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnectionAttempts: 5,
    autoConnect: true,
  });

  return socketInstance;
}

export function disconnectSocket() {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
    activeToken = null;
  }
}

export function getSocket() {
  return socketInstance;
}
