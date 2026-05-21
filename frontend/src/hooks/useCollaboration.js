import { useEffect, useRef, useCallback } from 'react';
import * as Y from 'yjs';
import { useDispatch } from 'react-redux';
import { getCollaborationSocket } from '../services/socket';
import { upsertCollaborator, removeCollaborator } from '../store/slices/editorSlice';

export function useCollaboration(fileId) {
  const dispatch   = useDispatch();
  const ydocRef    = useRef(null);
  const socketRef  = useRef(null);

  useEffect(() => {
    if (!fileId) return;

    const doc    = new Y.Doc();
    const socket = getCollaborationSocket();

    ydocRef.current   = doc;
    socketRef.current = socket;

    socket.connect();
    socket.emit('file:join', { fileId });

    socket.on('doc:init', ({ update }) => {
      Y.applyUpdate(doc, new Uint8Array(update), 'remote');
    });

    socket.on('doc:update', ({ update, senderId }) => {
      if (senderId === socket.id) return;
      Y.applyUpdate(doc, new Uint8Array(update), 'remote');
    });

    socket.on('user:joined', ({ userId, username }) => {
      dispatch(upsertCollaborator({ fileId, user: { userId, username } }));
    });

    socket.on('user:left', ({ userId }) => {
      dispatch(removeCollaborator({ fileId, userId }));
    });

    socket.on('cursor:update', (cursor) => {
      dispatch(upsertCollaborator({ fileId, user: cursor }));
    });

    return () => {
      socket.emit('file:leave', { fileId });
      ['doc:init', 'doc:update', 'user:joined', 'user:left', 'cursor:update'].forEach(ev => socket.off(ev));
      doc.destroy();
    };
  }, [fileId, dispatch]);

  const sendUpdate = useCallback((update) => {
    socketRef.current?.emit('doc:update', { fileId, update: Array.from(update) });
  }, [fileId]);

  const sendCursor = useCallback((position, selection) => {
    socketRef.current?.emit('cursor:move', { fileId, position, selection });
  }, [fileId]);

  const saveFile = useCallback((message) => {
    socketRef.current?.emit('file:save', { fileId, message });
  }, [fileId]);

  return { ydoc: ydocRef.current, sendUpdate, sendCursor, saveFile };
}
