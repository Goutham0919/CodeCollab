const bcrypt = require('bcryptjs');
const db     = require('../db/pool');
const logger = require('../middleware/logger');

const BCRYPT_ROUNDS = parseInt(process.env.BCRYPT_ROUNDS || '12');

// GET /api/users/:id
async function getUser(req, res, next) {
  try {
    const { rows } = await db.query(
      `SELECT id, email, username, display_name, avatar_url, bio, github_id, created_at
       FROM users WHERE id = $1 AND is_active = true`,
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'User not found' });
    res.json({ user: rows[0] });
  } catch (err) { next(err); }
}

// PATCH /api/users/me
async function updateProfile(req, res, next) {
  try {
    const userId = req.headers['x-user-id'];
    const { displayName, bio, avatarUrl } = req.body;

    const { rows } = await db.query(
      `UPDATE users
       SET display_name = COALESCE($1, display_name),
           bio          = COALESCE($2, bio),
           avatar_url   = COALESCE($3, avatar_url),
           updated_at   = NOW()
       WHERE id = $4
       RETURNING id, email, username, display_name, avatar_url, bio`,
      [displayName, bio, avatarUrl, userId]
    );
    res.json({ user: rows[0] });
  } catch (err) { next(err); }
}

// POST /api/users/me/change-password
async function changePassword(req, res, next) {
  try {
    const userId = req.headers['x-user-id'];
    const { currentPassword, newPassword } = req.body;

    const { rows } = await db.query('SELECT password_hash FROM users WHERE id = $1', [userId]);
    if (!rows[0]?.password_hash) {
      return res.status(400).json({ error: 'Password not set (OAuth account)' });
    }

    const valid = await bcrypt.compare(currentPassword, rows[0].password_hash);
    if (!valid) return res.status(401).json({ error: 'Current password incorrect' });

    const hash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    await db.query('UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2', [hash, userId]);

    logger.info(`Password changed for user ${userId}`);
    res.json({ message: 'Password updated successfully' });
  } catch (err) { next(err); }
}

// GET /api/users/search?q=
async function searchUsers(req, res, next) {
  try {
    const q = `%${req.query.q || ''}%`;
    const { rows } = await db.query(
      `SELECT id, username, display_name, avatar_url
       FROM users
       WHERE (username ILIKE $1 OR display_name ILIKE $1) AND is_active = true
       LIMIT 20`,
      [q]
    );
    res.json({ users: rows });
  } catch (err) { next(err); }
}

module.exports = { getUser, updateProfile, changePassword, searchUsers };
