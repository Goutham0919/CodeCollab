require('dotenv').config({ path: require('path').join(__dirname, '../../../.env') });
const express = require('express');
const helmet  = require('helmet');
const cors    = require('cors');
const morgan  = require('morgan');
const passport = require('passport');

const logger       = require('./middleware/logger');
const errorHandler = require('./middleware/errorHandler');
const authRoutes   = require('./routes/auth');
const userRoutes   = require('./routes/users');

require('./services/passport')(passport);

const app  = express();
const PORT = process.env.PORT || 3001;

app.use(helmet());
app.use(cors({ origin: true, credentials: true }));
app.use(morgan('combined', { stream: { write: m => logger.info(m.trim()) } }));
app.use(express.json());
app.use(passport.initialize());

app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'auth' }));

app.use('/api/auth',  authRoutes);
app.use('/api/users', userRoutes);

app.use((_req, res) => res.status(404).json({ error: 'Not found' }));
app.use(errorHandler);

app.listen(PORT, () => logger.info(`Auth service on port ${PORT}`));
module.exports = app;
