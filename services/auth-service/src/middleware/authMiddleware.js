const jwt = require('jsonwebtoken');

module.exports = (req, res, next) => {
  const token = req.headers['authorization']?.split(' ')[1]
    || req.headers['x-user-id']; // allow gateway-forwarded identity

  // If gateway already validated and forwarded x-user-id, trust it
  if (req.headers['x-user-id'] && !req.headers['authorization']) {
    return next();
  }

  if (!token) return res.status(401).json({ error: 'Unauthorized' });

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET || 'dev_secret');
    req.headers['x-user-id']    = payload.sub;
    req.headers['x-user-email'] = payload.email;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
};
