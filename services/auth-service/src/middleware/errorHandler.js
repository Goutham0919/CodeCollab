const logger = require('./logger');

// eslint-disable-next-line no-unused-vars
module.exports = (err, _req, res, _next) => {
  logger.error(err);
  const status = err.status || err.statusCode || 500;
  res.status(status).json({
    error: status < 500 ? err.message : 'Internal server error',
  });
};
