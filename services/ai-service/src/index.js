require('dotenv').config({ path: require('path').join(__dirname, '../../../.env') });
const express = require('express');
const helmet  = require('helmet');
const cors    = require('cors');
const morgan  = require('morgan');
const logger  = require('./middleware/logger');
const aiRoutes = require('./routes/ai');
const authMw   = require('./middleware/authMiddleware');
const errorHandler = require('./middleware/errorHandler');

const app  = express();
const PORT = process.env.PORT || 3003;

app.use(helmet());
app.use(cors({ origin: true, credentials: true }));
app.use(morgan('combined', { stream: { write: m => logger.info(m.trim()) } }));
app.use(express.json({ limit: '500mb' }));

app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'ai' }));
app.use('/api/ai', authMw, aiRoutes);

app.use((_req, res) => res.status(404).json({ error: 'Not found' }));
app.use(errorHandler);

app.listen(PORT, () => logger.info(`AI service on port ${PORT}`));
module.exports = app;
