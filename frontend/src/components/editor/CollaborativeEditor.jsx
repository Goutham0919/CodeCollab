import React, { useEffect, useRef, useCallback, useState } from 'react';
import Editor from '@monaco-editor/react';
import * as Y from 'yjs';
import { useDispatch, useSelector } from 'react-redux';
import { getCollaborationSocket } from '../../services/socket';
import {
  markDirty, markClean, upsertCollaborator, removeCollaborator,
} from '../../store/slices/editorSlice';
import { aiService } from '../../services/aiService';
import api from '../../services/api';

const USER_COLORS = [
  '#f38ba8','#a6e3a1','#89b4fa','#f9e2af',
  '#cba6f7','#89dceb','#fab387','#94e2d5',
];
function colorForUser(userId) {
  let h = 0;
  for (let i = 0; i < userId.length; i++) h = (h * 31 + userId.charCodeAt(i)) >>> 0;
  return USER_COLORS[h % USER_COLORS.length];
}

export default function CollaborativeEditor({ fileId, language = 'javascript', initialContent = '' }) {
  const dispatch    = useDispatch();
  const { user }   = useSelector(s => s.auth);
  const editorRef  = useRef(null);
  const ydocRef    = useRef(null);
  const isApplying = useRef(false);
  const applyTimer = useRef(null);
  // Track whether we've already received a non-trivial doc:init from the server
  const serverInitDone = useRef(false);

  const [isSaving,    setIsSaving]    = useState(false);
  const [syncStatus,  setSyncStatus]  = useState('connecting'); // connecting | synced | error

  const socket = getCollaborationSocket();

  // Apply Yjs content → Monaco safely, guarding against echo
  const syncEditorContent = useCallback(() => {
    if (!editorRef.current || !ydocRef.current) return;
    const content = ydocRef.current.getText('content').toString();
    const model   = editorRef.current.getModel();
    if (!model) return;
    if (model.getValue() === content) return;

    isApplying.current = true;
    const pos = editorRef.current.getPosition();
    // Use executeEdits for atomic replace without clearing undo stack
    model.pushEditOperations(
      [],
      [{ range: model.getFullModelRange(), text: content }],
      () => null,
    );
    if (pos) editorRef.current.setPosition(pos);
    // Keep guard up for one extra microtask so Monaco's async onChange doesn't re-trigger Yjs
    clearTimeout(applyTimer.current);
    applyTimer.current = setTimeout(() => { isApplying.current = false; }, 0);
  }, []);

  useEffect(() => {
    if (!fileId) return;

    serverInitDone.current = false;
    const doc  = new Y.Doc();
    ydocRef.current = doc;

    // Seed local Yjs with initialContent immediately so the client and server
    // start from the same base. This prevents the diff algorithm from producing
    // a "insert everything from scratch" update that fights the server state.
    if (initialContent) {
      isApplying.current = true;
      doc.getText('content').insert(0, initialContent);
      isApplying.current = false;
    }

    const onLocalUpdate = (update, origin) => {
      if (origin === 'remote') return;
      socket.emit('doc:update', { fileId, update: Array.from(update) });
      dispatch(markDirty(fileId));
    };
    doc.on('update', onLocalUpdate);

    // ── Socket event handlers ─────────────────────────────────────────────
    const onDocInit = ({ update }) => {
      serverInitDone.current = true;
      isApplying.current = true;
      // Server state takes priority — replace local Yjs with the server's version
      const serverDoc = new Y.Doc();
      Y.applyUpdate(serverDoc, new Uint8Array(update));
      const serverText = serverDoc.getText('content').toString();

      if (serverText) {
        // Replace local content with server's authoritative content
        const localText = doc.getText('content');
        doc.transact(() => {
          if (localText.length > 0) localText.delete(0, localText.length);
          localText.insert(0, serverText);
        }, 'remote');
      }
      serverDoc.destroy();

      syncEditorContent();
      clearTimeout(applyTimer.current);
      applyTimer.current = setTimeout(() => { isApplying.current = false; }, 0);
      setSyncStatus('synced');
    };

    const onDocUpdate = ({ update, senderId }) => {
      if (senderId && senderId === socket.id) return;
      isApplying.current = true;
      Y.applyUpdate(doc, new Uint8Array(update), 'remote');
      syncEditorContent();
      clearTimeout(applyTimer.current);
      applyTimer.current = setTimeout(() => { isApplying.current = false; }, 0);
    };

    const onUserJoined = ({ userId: uid, username }) => {
      dispatch(upsertCollaborator({ fileId, user: { userId: uid, username, color: colorForUser(uid) } }));
    };
    const onUserLeft   = ({ userId: uid }) => {
      dispatch(removeCollaborator({ fileId, userId: uid }));
    };
    const onCursorUpdate = (cursor) => {
      dispatch(upsertCollaborator({ fileId, user: { ...cursor, color: colorForUser(cursor.userId) } }));
    };
    const onFileSaved = () => dispatch(markClean(fileId));
    const onError     = ({ message }) => {
      console.warn('[Collab] server error:', message);
    };
    // onConnect handles BOTH initial connect and every reconnect —
    // always re-emits file:join so the socket re-enters the room.
    const onConnect = () => {
      setSyncStatus('synced');
      socket.emit('file:join', { fileId });
    };
    const onDisconnect = () => setSyncStatus('error');

    socket.on('doc:init',      onDocInit);
    socket.on('doc:update',    onDocUpdate);
    socket.on('user:joined',   onUserJoined);
    socket.on('user:left',     onUserLeft);
    socket.on('cursor:update', onCursorUpdate);
    socket.on('file:saved',    onFileSaved);
    socket.on('error',         onError);
    socket.on('connect',       onConnect);
    socket.on('disconnect',    onDisconnect);

    if (socket.connected) {
      onConnect();
    } else {
      socket.connect();
    }

    // Periodic state-vector sync — catches any missed updates (3 s keeps it snappy)
    const syncInterval = setInterval(() => {
      if (!socket.connected || !doc) return;
      const stateVector = Array.from(Y.encodeStateVector(doc));
      socket.emit('doc:sync', { fileId, stateVector });
    }, 3000);

    return () => {
      clearInterval(syncInterval);
      clearTimeout(applyTimer.current);
      socket.emit('file:leave', { fileId });
      socket.off('doc:init',      onDocInit);
      socket.off('doc:update',    onDocUpdate);
      socket.off('user:joined',   onUserJoined);
      socket.off('user:left',     onUserLeft);
      socket.off('cursor:update', onCursorUpdate);
      socket.off('file:saved',    onFileSaved);
      socket.off('error',         onError);
      socket.off('connect',       onConnect);
      socket.off('disconnect',    onDisconnect);
      doc.off('update', onLocalUpdate);
      doc.destroy();
      ydocRef.current = null;
    };
  }, [fileId]);

  // Monaco → Yjs: character-level diff to minimise CRDT churn
  const handleEditorChange = useCallback((value) => {
    if (isApplying.current || !ydocRef.current || value === undefined) return;
    const text    = ydocRef.current.getText('content');
    const current = text.toString();
    if (current === value) return;

    ydocRef.current.transact(() => {
      let start  = 0;
      while (start < current.length && start < value.length && current[start] === value[start]) start++;
      let endOld = current.length;
      let endNew = value.length;
      while (endOld > start && endNew > start && current[endOld - 1] === value[endNew - 1]) {
        endOld--; endNew--;
      }
      if (endOld > start) text.delete(start, endOld - start);
      if (endNew > start) text.insert(start, value.slice(start, endNew));
    });
  }, []);

  const handleCursorChange = useCallback((e) => {
    if (!e?.position || !socket.connected) return;
    socket.emit('cursor:move', {
      fileId,
      position:  { line: e.position.lineNumber, col: e.position.column },
      selection: e.selection,
    });
  }, [fileId]);

  const handleAiComplete = useCallback(async () => {
    if (!editorRef.current) return;
    try {
      const { data } = await aiService.complete({
        code: editorRef.current.getValue(),
        language,
      });
      if (data.completion) {
        editorRef.current.trigger('ai', 'editor.action.insertSnippet', { snippet: data.completion });
      }
    } catch { /* silently skip */ }
  }, [language]);

  function handleEditorMount(editor, monaco) {
    editorRef.current         = editor;
    window._monacoEditorInstance = editor;

    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, async () => {
      setIsSaving(true);
      const content = editor.getValue();

      // REST API save — reliable, doesn't depend on Yjs socket state
      try {
        await api.patch(`/files/file/${fileId}`, { content });
        dispatch(markClean(fileId));
      } catch { /* non-fatal */ }

      // Socket save — updates CRDT version history and notifies peers
      socket.emit('file:save', { fileId, message: 'Manual save' });

      // Push a state-vector sync so peers get our latest Yjs state immediately
      if (ydocRef.current) {
        socket.emit('doc:sync', {
          fileId,
          stateVector: Array.from(Y.encodeStateVector(ydocRef.current)),
        });
      }
      setTimeout(() => setIsSaving(false), 1500);
    });
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Space, handleAiComplete);
    editor.onDidChangeCursorSelection(handleCursorChange);

    // If Yjs already has content (doc:init arrived before mount), sync now
    if (ydocRef.current?.getText('content').length > 0) {
      syncEditorContent();
    }
  }

  const statusColor = syncStatus === 'synced' ? 'bg-green-500' : syncStatus === 'error' ? 'bg-red-500' : 'bg-yellow-500';

  return (
    <div className="relative flex-1 h-full">
      {/* Sync status indicator */}
      <div className="absolute top-2 left-2 z-50 flex items-center gap-1.5 pointer-events-none">
        <span className={`w-2 h-2 rounded-full ${statusColor}`} title={`Sync: ${syncStatus}`} />
      </div>

      {isSaving && (
        <div className="absolute top-2 right-4 z-50 badge bg-brand-600 text-white text-xs">
          Saving…
        </div>
      )}

      <Editor
        height="100%"
        language={language}
        defaultValue={initialContent}
        theme="vs-dark"
        onChange={handleEditorChange}
        onMount={handleEditorMount}
        options={{
          fontSize: 14,
          fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
          fontLigatures: true,
          minimap: { enabled: true },
          wordWrap: 'on',
          scrollBeyondLastLine: false,
          tabSize: 2,
          formatOnPaste: true,
          automaticLayout: true,
          cursorBlinking: 'smooth',
          smoothScrolling: true,
          renderLineHighlight: 'all',
          bracketPairColorization: { enabled: true },
          guides: { indentation: true },
        }}
      />
    </div>
  );
}
