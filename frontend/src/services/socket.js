import { io } from 'socket.io-client';

const WS_URL    = import.meta.env.VITE_WS_URL    || 'http://localhost:3002';
const NOTIF_URL = import.meta.env.VITE_NOTIF_WS_URL || 'http://localhost:3005';

let collaborationSocket = null;
let notificationSocket  = null;

export function getCollaborationSocket() {
  if (!collaborationSocket) {
    collaborationSocket = io(WS_URL, {
      auth: { token: localStorage.getItem('accessToken') },
      transports: ['websocket', 'polling'],  // polling fallback
      autoConnect: false,
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    // Re-send fresh token on every reconnect attempt
    collaborationSocket.on('reconnect_attempt', () => {
      collaborationSocket.auth = { token: localStorage.getItem('accessToken') };
    });
  }
  return collaborationSocket;
}

export function getNotificationSocket() {
  if (!notificationSocket) {
    notificationSocket = io(NOTIF_URL, {
      auth: { token: localStorage.getItem('accessToken') },
      transports: ['websocket', 'polling'],
      autoConnect: false,
      reconnection: true,
      reconnectionAttempts: 10,
    });

    notificationSocket.on('reconnect_attempt', () => {
      notificationSocket.auth = { token: localStorage.getItem('accessToken') };
    });
  }
  return notificationSocket;
}

export function disconnectAll() {
  collaborationSocket?.disconnect();
  notificationSocket?.disconnect();
  collaborationSocket = null;
  notificationSocket  = null;
}
