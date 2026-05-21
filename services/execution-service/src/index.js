require('dotenv').config({ path: require('path').join(__dirname, '../../../.env') });
const express = require('express');
const helmet  = require('helmet');
const cors    = require('cors');
const morgan  = require('morgan');
const { body } = require('express-validator');
const logger   = require('./middleware/logger');
const authMw   = require('./middleware/authMiddleware');
const validate = require('./middleware/validate');
const errorHandler = require('./middleware/errorHandler');
const ctrl     = require('./controllers/executionController');

const app  = express();
const PORT = process.env.PORT || 3004;

app.use(helmet());
app.use(cors({ origin: true, credentials: true }));
app.use(morgan('combined', { stream: { write: m => logger.info(m.trim()) } }));
app.use(express.json({ limit: '500mb' }));

app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'execution' }));

app.post('/api/execute',
  authMw,
  [
    body('language').isIn(['javascript', 'typescript', 'python', 'java', 'cpp', 'c', 'go', 'rust', 'ruby', 'php', 'kotlin', 'csharp', 'bash']),
    body('code').notEmpty(),
  ],
  validate,
  ctrl.run
);

app.use((_req, res) => res.status(404).json({ error: 'Not found' }));
app.use(errorHandler);

app.listen(PORT, () => logger.info(`Execution service on port ${PORT}`));
module.exports = app;
