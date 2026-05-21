const bcrypt       = require('bcryptjs');
const { v4: uuid } = require('uuid');
const db           = require('../db/pool');
const tokenService = require('../services/tokenService');
const logger       = require('../middleware/logger');

const BCRYPT_ROUNDS = parseInt(process.env.BCRYPT_ROUNDS || '12');

// POST /api/auth/register
async function register(req, res, next) {
  try {
    const { email, username, password, displayName } = req.body;

    // Check uniqueness
    const existing = await db.query(
      'SELECT id FROM users WHERE email = $1 OR username = $2',
      [email, username]
    );
    if (existing.rows.length) {
      return res.status(409).json({ error: 'Email or username already taken' });
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    const { rows } = await db.query(
      `INSERT INTO users (email, username, display_name, password_hash, is_verified)
       VALUES ($1, $2, $3, $4, false)
       RETURNING id, email, username, display_name, avatar_url, created_at`,
      [email, username, displayName || username, passwordHash]
    );

    const user         = rows[0];
    const accessToken  = tokenService.generateAccessToken(user);
    const refreshToken = await tokenService.generateRefreshToken(user.id);

    logger.info(`New user registered: ${email}`);
    res.status(201).json({ user, accessToken, refreshToken });
  } catch (err) {
    next(err);
  }
}

// POST /api/auth/login
async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    const { rows } = await db.query(
      `SELECT id, email, username, display_name, avatar_url, password_hash, is_active
       FROM users WHERE email = $1`,
      [email]
    );

    const user = rows[0];
    if (!user || !user.is_active) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    if (!user.password_hash) {
      return res.status(401).json({ error: 'Please login with GitHub' });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const { password_hash: _, ...safeUser } = user;
    const accessToken  = tokenService.generateAccessToken(safeUser);
    const refreshToken = await tokenService.generateRefreshToken(user.id);

    logger.info(`User logged in: ${email}`);
    res.json({ user: safeUser, accessToken, refreshToken });
  } catch (err) {
    next(err);
  }
}

// POST /api/auth/refresh
async function refresh(req, res, next) {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(400).json({ error: 'Refresh token required' });

    const result = await tokenService.rotateRefreshToken(refreshToken);
    res.json(result);
  } catch (err) {
    if (err.message === 'Invalid or expired refresh token') {
      return res.status(401).json({ error: err.message });
    }
    next(err);
  }
}

// POST /api/auth/logout
async function logout(req, res, next) {
  try {
    const userId = req.headers['x-user-id'];
    if (userId) await tokenService.revokeAllForUser(userId);
    res.json({ message: 'Logged out successfully' });
  } catch (err) {
    next(err);
  }
}

// GET /api/auth/me
async function me(req, res, next) {
  try {
    const userId = req.headers['x-user-id'];
    const { rows } = await db.query(
      `SELECT id, email, username, display_name, avatar_url, bio, github_id, is_verified, created_at
       FROM users WHERE id = $1`,
      [userId]
    );
    if (!rows.length) return res.status(404).json({ error: 'User not found' });
    res.json({ user: rows[0] });
  } catch (err) {
    next(err);
  }
}

module.exports = { register, login, refresh, logout, me };
