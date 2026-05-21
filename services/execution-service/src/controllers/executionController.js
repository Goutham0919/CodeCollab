const { v4: uuid } = require('uuid');
const Redis    = require('ioredis');
const executor = require('../sandbox/executor');
const logger   = require('../middleware/logger');

const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

async function run(req, res, next) {
  const { language, code, stdin } = req.body;
  const userId  = req.headers['x-user-id'];
  const execId  = uuid();

  logger.info(`Execution request: ${execId} | lang=${language} | user=${userId}`);

  try {
    const result = await executor.execute({ language, code, stdin });

    // Cache last result per user for the UI to poll
    await redis.set(`exec:${userId}:last`, JSON.stringify({ execId, ...result }), 'EX', 300);

    res.json({ execId, ...result });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message });
    logger.error(`Execution failed: ${err.message}`);
    next(err);
  }
}

module.exports = { run };
