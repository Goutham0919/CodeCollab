require('dotenv').config({ path: require('path').join(__dirname, '../../../.env') });
const http    = require('http');
const express = require('express');
const { Server } = require('socket.io');
const jwt     = require('jsonwebtoken');
const Redis   = require('ioredis');
const helmet  = require('helmet');
const cors    = require('cors');
const morgan  = require('morgan');

const logger    = require('./middleware/logger');
const errorHandler = require('./middleware/errorHandler');
const db        = require('./db/pool');

const app    = express();
const server = http.createServer(app);
const PORT   = process.env.PORT || 3005;
const redis  = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');
const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret';

app.use(helmet());
app.use(cors({ origin: true, credentials: true }));
app.use(morgan('combined', { stream: { write: m => logger.info(m.trim()) } }));
app.use(express.json());

// ─── Socket.IO ────────────────────────────────────────────────────────────────
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
});

// userId → Set<socketId>
const userSockets = new Map();

io.use((socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    const payload = jwt.verify(token, JWT_SECRET);
    socket.userId   = payload.sub;
    socket.username = payload.username;
    next();
  } catch { next(new Error('Auth failed')); }
});

io.on('connection', (socket) => {
  const { userId, username } = socket;
  if (!userSockets.has(userId)) userSockets.set(userId, new Set());
  userSockets.get(userId).add(socket.id);

  logger.info(`Notification socket: ${username} connected`);

  // Join personal room for push notifications
  socket.join(`user:${userId}`);

  socket.on('disconnect', () => {
    const sockets = userSockets.get(userId);
    if (sockets) {
      sockets.delete(socket.id);
      if (sockets.size === 0) userSockets.delete(userId);
    }
  });
});

// ─── Internal notification push (called by other services via Redis) ──────────
const sub = redis.duplicate();
sub.subscribe('notification:push', () => logger.info('Notification subscriber ready'));
sub.on('message', (_ch, msg) => {
  try {
    const { userId, notification } = JSON.parse(msg);
    io.to(`user:${userId}`).emit('notification', notification);
  } catch { /* ignore */ }
});

// ─── REST API ─────────────────────────────────────────────────────────────────
const authMw = (req, res, next) => {
  if (req.headers['x-user-id']) return next();
  const token = req.headers['authorization']?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const p = jwt.verify(token, JWT_SECRET);
    req.headers['x-user-id'] = p.sub;
    next();
  } catch { res.status(401).json({ error: 'Invalid token' }); }
};

app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'notification' }));

// GET /api/notifications
app.get('/api/notifications', authMw, async (req, res, next) => {
  try {
    const userId = req.headers['x-user-id'];
    const { rows } = await db.query(
      'SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC',
      [userId]
    );
    res.json({ notifications: rows });
  } catch (err) { next(err); }
});

// PATCH /api/notifications/:id/read
app.patch('/api/notifications/:id/read', authMw, async (req, res, next) => {
  try {
    await db.query('UPDATE notifications SET is_read = true WHERE id = $1', [req.params.id]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// PATCH /api/notifications/read-all
app.patch('/api/notifications/read-all', authMw, async (req, res, next) => {
  try {
    await db.query('UPDATE notifications SET is_read = true WHERE user_id = $1', [req.headers['x-user-id']]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// GET /api/chat/:workspaceId
app.get('/api/chat/:workspaceId', authMw, async (req, res, next) => {
  try {
    const limit = parseInt(req.query.limit || '10000');
    const { rows } = await db.query(
      `SELECT cm.*, u.username, u.display_name, u.avatar_url
       FROM chat_messages cm
       JOIN users u ON u.id = cm.sender_id
       WHERE cm.workspace_id = $1
       ORDER BY cm.created_at DESC
       LIMIT $2`,
      [req.params.workspaceId, limit]
    );
    res.json({ messages: rows.reverse() });
  } catch (err) { next(err); }
});

// POST /api/chat/:workspaceId (persist a message)
app.post('/api/chat/:workspaceId', authMw, async (req, res, next) => {
  try {
    const userId = req.headers['x-user-id'];
    const { content, messageType, mentions } = req.body;
    const { rows } = await db.query(
      `INSERT INTO chat_messages (workspace_id, sender_id, content, message_type, mentions)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [req.params.workspaceId, userId, content, messageType || 'text', mentions || []]
    );

    // Broadcast to workspace via Socket.IO
    io.to(`workspace:${req.params.workspaceId}`).emit('chat:message', rows[0]);
    res.status(201).json({ message: rows[0] });
  } catch (err) { next(err); }
});

app.use(errorHandler);

server.listen(PORT, () => logger.info(`Notification service on port ${PORT}`));
module.exports = { app, server };
