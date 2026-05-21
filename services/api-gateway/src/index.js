require('dotenv').config({ path: require('path').join(__dirname, '../../../.env') });
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const morgan = require('morgan');
const { createProxyMiddleware } = require('http-proxy-middleware');

const logger = require('./middleware/logger');
const rateLimiter = require('./middleware/rateLimiter');
const authMiddleware = require('./middleware/auth');
const errorHandler = require('./middleware/errorHandler');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID'],
}));
app.use(compression());
app.use(morgan('combined', { stream: { write: msg => logger.info(msg.trim()) } }));

app.use('/api/', rateLimiter.global);

app.get('/health', (_req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));

const services = {
  auth:          process.env.AUTH_SERVICE_URL          || 'http://localhost:3001',
  collaboration: process.env.COLLABORATION_SERVICE_URL || 'http://localhost:3002',
  ai:            process.env.AI_SERVICE_URL            || 'http://localhost:3003',
  execution:     process.env.EXECUTION_SERVICE_URL     || 'http://localhost:3004',
  notification:  process.env.NOTIFICATION_SERVICE_URL  || 'http://localhost:3005',
};

const mkProxy = (target) =>
  createProxyMiddleware({
    target,
    changeOrigin: true,
    on: {
      error: (err, _req, res) => {
        logger.error(`Proxy error → ${target}: ${err.message}`);
        res.status(502).json({ error: 'Service temporarily unavailable' });
      },
    },
  });

app.all('/api/auth',          rateLimiter.auth, mkProxy(services.auth));
app.all('/api/auth/*',        rateLimiter.auth, mkProxy(services.auth));

app.all('/api/users/*',            authMiddleware, mkProxy(services.auth));
app.all('/api/workspaces',         authMiddleware, mkProxy(services.collaboration));
app.all('/api/workspaces/*',       authMiddleware, mkProxy(services.collaboration));
app.all('/api/projects',           authMiddleware, mkProxy(services.collaboration));
app.all('/api/projects/*',         authMiddleware, mkProxy(services.collaboration));
app.all('/api/files',              authMiddleware, mkProxy(services.collaboration));
app.all('/api/files/*',            authMiddleware, mkProxy(services.collaboration));
app.all('/api/ai',                 authMiddleware, rateLimiter.ai, mkProxy(services.ai));
app.all('/api/ai/*',               authMiddleware, rateLimiter.ai, mkProxy(services.ai));
app.all('/api/execute',            authMiddleware, rateLimiter.execution, mkProxy(services.execution));
app.all('/api/execute/*',          authMiddleware, rateLimiter.execution, mkProxy(services.execution));
app.all('/api/notifications',      authMiddleware, mkProxy(services.notification));
app.all('/api/notifications/*',    authMiddleware, mkProxy(services.notification));
app.all('/api/chat',               authMiddleware, mkProxy(services.notification));
app.all('/api/chat/*',             authMiddleware, mkProxy(services.notification));

app.use((_req, res) => res.status(404).json({ error: 'Route not found' }));
app.use(errorHandler);

app.listen(PORT, () => {
  logger.info(`API Gateway running on port ${PORT}`);
  logger.info(`Auth → ${services.auth}`);
});

module.exports = app;
