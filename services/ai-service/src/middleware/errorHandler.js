const logger = require('./logger');
// eslint-disable-next-line no-unused-vars
module.exports = (err, _req, res, _next) => {
  logger.error(err.message || err);
  const msg = err.message || '';
  if (msg.includes('credit balance') || msg.includes('insufficient_quota'))
    return res.status(402).json({ error: 'AI credits exhausted. Please top up at console.anthropic.com → Billing.' });
  if (err.status === 429 || msg.includes('rate_limit'))
    return res.status(429).json({ error: 'AI rate limit reached. Try again in a moment.' });
  const status = err.status || 500;
  res.status(status).json({ error: status < 500 ? msg : 'AI service error' });
};
