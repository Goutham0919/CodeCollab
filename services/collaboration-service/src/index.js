require('dotenv').config({ path: require('path').join(__dirname, '../../../.env') });
const http    = require('http');
const express = require('express');
const { Server } = require('socket.io');
const helmet  = require('helmet');
const cors    = require('cors');
const morgan  = require('morgan');

const logger           = require('./middleware/logger');
const errorHandler     = require('./middleware/errorHandler');
const authMiddleware   = require('./middleware/authMiddleware');
const workspaceRoutes  = require('./routes/workspaces');
const projectRoutes    = require('./routes/projects');
const fileRoutes       = require('./routes/files');
const registerSocketHandlers = require('./socket/handlers');

const app    = express();
const server = http.createServer(app);
const PORT   = process.env.PORT || 3002;

// ─── HTTP Middleware ──────────────────────────────────────────────────────────
app.use(helmet());
app.use(cors({ origin: true, credentials: true }));
app.use(morgan('combined', { stream: { write: m => logger.info(m.trim()) } }));
app.use(express.json());

// ─── Socket.IO ────────────────────────────────────────────────────────────────
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
  transports: ['websocket', 'polling'],
});

registerSocketHandlers(io);

// ─── REST Routes ──────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'collaboration' }));
app.use('/api/workspaces', authMiddleware, workspaceRoutes);
app.use('/api/projects',   authMiddleware, projectRoutes);
app.use('/api/files',      authMiddleware, fileRoutes);

app.use((_req, res) => res.status(404).json({ error: 'Not found' }));
app.use(errorHandler);

server.listen(PORT, () => logger.info(`Collaboration service on port ${PORT}`));
module.exports = { app, server, io };
