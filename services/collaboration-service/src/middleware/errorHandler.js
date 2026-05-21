const logger = require('./logger');
// eslint-disable-next-line no-unused-vars
module.exports = (err, _req, res, _next) => {
  logger.error(err);
  res.status(err.status || 500).json({ error: err.status < 500 ? err.message : 'Internal server error' });
};
