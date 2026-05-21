const jwt = require('jsonwebtoken');
const logger = require('./logger');

const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret_change_me';

module.exports = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or invalid Authorization header' });
  }

  const token = authHeader.slice(7);
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    // Forward user identity to downstream services via headers
    req.headers['x-user-id']    = payload.sub;
    req.headers['x-user-email'] = payload.email;
    req.headers['x-user-role']  = payload.role || 'user';
    next();
  } catch (err) {
    logger.warn(`JWT verification failed: ${err.message}`);
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expired' });
    }
    return res.status(401).json({ error: 'Invalid token' });
  }
};
