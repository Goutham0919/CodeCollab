const jwt    = require('jsonwebtoken');
const crypto = require('crypto');
const Redis  = require('ioredis');
const db     = require('../db/pool');
const logger = require('../middleware/logger');

const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

const JWT_SECRET         = process.env.JWT_SECRET         || 'dev_secret';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'dev_refresh';
const ACCESS_TTL         = process.env.JWT_EXPIRES_IN       || '15m';
const REFRESH_TTL_DAYS   = 7;

function generateAccessToken(user) {
  return jwt.sign(
    { sub: user.id, email: user.email, username: user.username, role: 'user' },
    JWT_SECRET,
    { expiresIn: ACCESS_TTL, issuer: 'collab-platform' }
  );
}

async function generateRefreshToken(userId) {
  const raw  = crypto.randomBytes(40).toString('hex');
  const hash = crypto.createHash('sha256').update(raw).digest('hex');

  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + REFRESH_TTL_DAYS);

  await db.query(
    `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
     VALUES ($1, $2, $3)`,
    [userId, hash, expiresAt]
  );

  return raw; // send the raw token to the client
}

async function rotateRefreshToken(rawToken) {
  const hash = crypto.createHash('sha256').update(rawToken).digest('hex');

  const { rows } = await db.query(
    `SELECT rt.*, u.id as uid, u.email, u.username
     FROM refresh_tokens rt
     JOIN users u ON u.id = rt.user_id
     WHERE rt.token_hash = $1
       AND rt.expires_at > NOW()
       AND rt.revoked_at IS NULL`,
    [hash]
  );

  if (!rows.length) throw new Error('Invalid or expired refresh token');
  const record = rows[0];

  // Revoke the used token (rotation)
  await db.query(
    'UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = $1',
    [hash]
  );

  const user = { id: record.uid, email: record.email, username: record.username };
  const accessToken  = generateAccessToken(user);
  const refreshToken = await generateRefreshToken(record.uid);

  return { accessToken, refreshToken, user };
}

async function revokeAllForUser(userId) {
  await db.query(
    'UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL',
    [userId]
  );
  // Also blacklist active JWTs via Redis (short-lived, matches ACCESS_TTL)
  await redis.set(`blacklist:${userId}`, '1', 'EX', 60 * 15);
  logger.info(`Revoked all tokens for user ${userId}`);
}

module.exports = { generateAccessToken, generateRefreshToken, rotateRefreshToken, revokeAllForUser };
