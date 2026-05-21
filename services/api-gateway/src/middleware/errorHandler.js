const logger = require('./logger');

// eslint-disable-next-line no-unused-vars
module.exports = (err, req, res, _next) => {
  logger.error({ message: err.message, stack: err.stack, url: req.url });
  const status = err.status || err.statusCode || 500;
  res.status(status).json({
    error: status < 500 ? err.message : 'Internal server error',
    ...(process.env.NODE_ENV !== 'production' && { stack: err.stack }),
  });
};
