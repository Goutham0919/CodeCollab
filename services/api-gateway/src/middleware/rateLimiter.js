const rateLimit = require('express-rate-limit');
const { RedisStore } = require('rate-limit-redis');
const Redis = require('ioredis');

let redisClient;
try {
  redisClient = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');
  redisClient.on('error', () => { redisClient = null; });
} catch {
  redisClient = null;
}

// Each limiter must have its own store instance (express-rate-limit enforces this)
const makeStore = (prefix) => redisClient
  ? new RedisStore({ prefix, sendCommand: (...args) => redisClient.call(...args) })
  : undefined;

const makeLimit = (name, windowMs, max, message) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    store: makeStore(`rl:${name}:`),
    message: { error: message },
    skip: req => req.ip === '127.0.0.1' && process.env.NODE_ENV === 'test',
  });

module.exports = {
  global:    makeLimit('global',    15 * 60 * 1000, 10_000_000, 'Too many requests, please try again later'),
  auth:      makeLimit('auth',      15 * 60 * 1000, 10_000_000, 'Too many auth attempts, please try again in 15 minutes'),
  ai:        makeLimit('ai',        60 * 1000,       10_000_000, 'AI rate limit exceeded, please slow down'),
  execution: makeLimit('execution', 60 * 1000,       10_000_000, 'Execution rate limit exceeded'),
};
