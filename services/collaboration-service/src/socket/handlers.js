const jwt    = require('jsonwebtoken');
const Redis  = require('ioredis');
const yjs    = require('../crdt/yjsProvider');
const db     = require('../db/pool');
const logger = require('../middleware/logger');

const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');
const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret';

// Active cursors: fileId → Map<userId, cursorData>
const cursors = new Map();

function authenticateSocket(socket) {
  const token = socket.handshake.auth?.token
    || socket.handshake.headers?.authorization?.split(' ')[1];

  if (!token) throw new Error('Missing auth token');
  return jwt.verify(token, JWT_SECRET);
}

module.exports = function registerSocketHandlers(io) {
  io.use((socket, next) => {
    try {
      socket.user = authenticateSocket(socket);
      next();
    } catch (err) {
      logger.warn(`Socket auth failed: ${err.message}`);
      next(new Error('Authentication failed'));
    }
  });

  io.on('connection', (socket) => {
    const { sub: userId, username } = socket.user;
    logger.info(`Socket connected: ${username} (${socket.id})`);

    // ── Join a file room ───────────────────────────────────────────────────
    socket.on('file:join', async ({ fileId }) => {
      // Always join the socket room so relay works even if DB load fails
      socket.join(`file:${fileId}`);

      try {
        const stateVector = Buffer.alloc(0);
        const update = await yjs.encodeStateAsUpdate(fileId, stateVector);
        yjs.addClient(fileId, socket.id);

        socket.emit('doc:init', { fileId, update: Array.from(update) });

        socket.to(`file:${fileId}`).emit('user:joined', {
          fileId, userId, username, socketId: socket.id,
        });

        const fileCursors = cursors.get(fileId) || new Map();
        socket.emit('cursors:init', {
          fileId,
          cursors: Object.fromEntries(fileCursors),
        });

        logger.info(`${username} joined file ${fileId}`);
      } catch (err) {
        // Room join already succeeded above — only the doc-load failed
        logger.error(`file:join doc-load error for ${fileId}: ${err.message}`);
        socket.emit('doc:init', { fileId, update: [] }); // empty doc, let client type
      }
    });

    // ── Leave a file room ──────────────────────────────────────────────────
    socket.on('file:leave', ({ fileId }) => {
      socket.leave(`file:${fileId}`);
      yjs.removeClient(fileId, socket.id);

      const fileCursors = cursors.get(fileId);
      if (fileCursors) {
        fileCursors.delete(userId);
        if (fileCursors.size === 0) cursors.delete(fileId);
      }

      socket.to(`file:${fileId}`).emit('user:left', { fileId, userId, socketId: socket.id });
    });

    // ── CRDT document update ───────────────────────────────────────────────
    socket.on('doc:update', async ({ fileId, update }) => {
      // Relay to peers FIRST — low latency, don't block on DB persistence
      socket.to(`file:${fileId}`).emit('doc:update', {
        fileId,
        update,
        senderId: socket.id,
      });

      // Persist asynchronously — failure here does NOT block relay
      try {
        await yjs.applyUpdate(fileId, Buffer.from(update), socket.id);
      } catch (err) {
        logger.error(`doc:update persist error for ${fileId}: ${err.message}`);
      }
    });

    // ── State vector sync (for late joiners) ──────────────────────────────
    socket.on('doc:sync', async ({ fileId, stateVector }) => {
      try {
        const sv = Buffer.from(stateVector);
        const update = await yjs.encodeStateAsUpdate(fileId, sv);
        socket.emit('doc:update', { fileId, update: Array.from(update) });
      } catch (err) {
        logger.error(`doc:sync error: ${err.message}`);
      }
    });

    // ── Cursor tracking ────────────────────────────────────────────────────
    socket.on('cursor:move', ({ fileId, position, selection }) => {
      if (!cursors.has(fileId)) cursors.set(fileId, new Map());
      const cursorData = { userId, username, position, selection, updatedAt: Date.now() };
      cursors.get(fileId).set(userId, cursorData);

      socket.to(`file:${fileId}`).emit('cursor:update', { fileId, ...cursorData });
    });

    // ── File save (snapshot) ───────────────────────────────────────────────
    socket.on('file:save', async ({ fileId, message }) => {
      try {
        // getDocTextAsync loads from Redis/DB if not in memory, never returns null
        const content = await yjs.getDocTextAsync(fileId);
        if (!content && content !== '') return; // truly missing file

        // Atomic: update file + insert version record
        const client = await db.getClient();
        try {
          await client.query('BEGIN');
          const { rows } = await client.query(
            `UPDATE files
             SET content = $1, updated_by = $2, updated_at = NOW(), version = version + 1
             WHERE id = $3
             RETURNING version`,
            [content, userId, fileId]
          );
          const version = rows[0]?.version;
          if (version) {
            await client.query(
              `INSERT INTO file_versions (file_id, version, content, message, author_id)
               VALUES ($1, $2, $3, $4, $5)`,
              [fileId, version, content, message || null, userId]
            );
          }
          await client.query('COMMIT');
          io.to(`file:${fileId}`).emit('file:saved', { fileId, version, savedBy: username });
        } catch (e) {
          await client.query('ROLLBACK');
          throw e;
        } finally {
          client.release();
        }
      } catch (err) {
        logger.error(`file:save error: ${err.message}`);
        socket.emit('error', { message: 'Save failed' });
      }
    });

    // ── Team chat ─────────────────────────────────────────────────────────
    socket.on('chat:message', ({ workspaceId, content, messageType = 'text' }) => {
      const msg = {
        id: `${Date.now()}-${socket.id}`,
        senderId: userId,
        senderName: username,
        content,
        messageType,
        createdAt: new Date().toISOString(),
      };
      io.to(`workspace:${workspaceId}`).emit('chat:message', { workspaceId, ...msg });
    });

    // ── Workspace room ─────────────────────────────────────────────────────
    socket.on('workspace:join', ({ workspaceId }) => {
      socket.join(`workspace:${workspaceId}`);
      socket.to(`workspace:${workspaceId}`).emit('user:online', { userId, username });
    });

    // ── Disconnect ────────────────────────────────────────────────────────
    socket.on('disconnect', () => {
      logger.info(`Socket disconnected: ${username} (${socket.id})`);
      // Clean up cursors for all rooms this socket was in
      cursors.forEach((fileCursors, fileId) => {
        fileCursors.delete(userId);
        yjs.removeClient(fileId, socket.id);
      });
    });
  });

  // ── Redis subscriber for multi-instance doc updates ────────────────────
  const subscriber = redis.duplicate();
  subscriber.subscribe('doc:update', () => logger.info('Redis subscriber ready'));
  subscriber.on('message', (_channel, msg) => {
    try {
      const { fileId, update, senderId } = JSON.parse(msg);
      // Only relay to sockets NOT already served by this instance
      io.to(`file:${fileId}`).except(senderId).emit('doc:update', { fileId, update });
    } catch { /* ignore malformed messages */ }
  });
};
