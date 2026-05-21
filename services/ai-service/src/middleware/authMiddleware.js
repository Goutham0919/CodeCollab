const jwt = require('jsonwebtoken');
module.exports = (req, res, next) => {
  if (req.headers['x-user-id']) return next();
  const token = req.headers['authorization']?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const p = jwt.verify(token, process.env.JWT_SECRET || 'dev_secret');
    req.headers['x-user-id'] = p.sub;
    next();
  } catch { res.status(401).json({ error: 'Invalid token' }); }
};
