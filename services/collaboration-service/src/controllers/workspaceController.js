const { v4: uuid } = require('uuid');
const crypto = require('crypto');
const db     = require('../db/pool');

// GET /api/workspaces
async function list(req, res, next) {
  try {
    const userId = req.headers['x-user-id'];
    const { rows } = await db.query(
      `SELECT w.*, wm.role, u.username as owner_username,
              u.display_name as owner_display_name
       FROM workspaces w
       JOIN workspace_members wm ON wm.workspace_id = w.id
       JOIN users u ON u.id = w.owner_id
       WHERE wm.user_id = $1
       ORDER BY w.updated_at DESC`,
      [userId]
    );
    res.json({ workspaces: rows });
  } catch (err) { next(err); }
}

// POST /api/workspaces
async function create(req, res, next) {
  const client = await db.getClient();
  try {
    const userId = req.headers['x-user-id'];
    const { name, description, isPublic } = req.body;

    const slug = `${name.toLowerCase().replace(/\s+/g, '-')}-${Math.random().toString(36).slice(2, 7)}`;

    await client.query('BEGIN');
    const { rows } = await client.query(
      `INSERT INTO workspaces (name, slug, description, owner_id, is_public)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [name, slug, description, userId, isPublic || false]
    );
    const workspace = rows[0];
    await client.query(
      `INSERT INTO workspace_members (workspace_id, user_id, role)
       VALUES ($1, $2, 'owner')`,
      [workspace.id, userId]
    );
    await client.query('COMMIT');

    res.status(201).json({ workspace });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
}

// GET /api/workspaces/:id
async function get(req, res, next) {
  try {
    const userId = req.headers['x-user-id'];
    const { rows } = await db.query(
      `SELECT w.*, wm.role
       FROM workspaces w
       JOIN workspace_members wm ON wm.workspace_id = w.id AND wm.user_id = $1
       WHERE w.id = $2`,
      [userId, req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Workspace not found' });
    res.json({ workspace: rows[0] });
  } catch (err) { next(err); }
}

// POST /api/workspaces/:id/invite
async function invite(req, res, next) {
  try {
    const userId = req.headers['x-user-id'];
    const { email, role } = req.body;
    const workspaceId = req.params.id;

    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    await db.query(
      `INSERT INTO invitations (workspace_id, email, role, token, invited_by, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT DO NOTHING`,
      [workspaceId, email, role || 'editor', token, userId, expiresAt]
    );

    res.json({ inviteLink: `${process.env.FRONTEND_URL}/join/${token}` });
  } catch (err) { next(err); }
}

// POST /api/workspaces/join/:token
async function joinByToken(req, res, next) {
  const client = await db.getClient();
  try {
    const userId = req.headers['x-user-id'];
    const { token } = req.params;

    await client.query('BEGIN');
    const { rows } = await client.query(
      `SELECT * FROM invitations
       WHERE token = $1 AND expires_at > NOW() AND accepted_at IS NULL`,
      [token]
    );
    if (!rows.length) return res.status(404).json({ error: 'Invalid or expired invitation' });

    const inv = rows[0];
    await client.query(
      `INSERT INTO workspace_members (workspace_id, user_id, role, invited_by)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT DO NOTHING`,
      [inv.workspace_id, userId, inv.role, inv.invited_by]
    );
    await client.query(
      'UPDATE invitations SET accepted_at = NOW() WHERE id = $1',
      [inv.id]
    );
    await client.query('COMMIT');

    res.json({ workspaceId: inv.workspace_id });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
}

// GET /api/workspaces/:id/members
async function listMembers(req, res, next) {
  try {
    const { rows } = await db.query(
      `SELECT u.id, u.username, u.display_name, u.avatar_url, wm.role, wm.joined_at
       FROM workspace_members wm
       JOIN users u ON u.id = wm.user_id
       WHERE wm.workspace_id = $1
       ORDER BY wm.joined_at`,
      [req.params.id]
    );
    res.json({ members: rows });
  } catch (err) { next(err); }
}

// GET /api/workspaces/:id/activity
async function getActivity(req, res, next) {
  try {
    const limit = Math.min(parseInt(req.query.limit || '20'), 100);
    const { rows } = await db.query(
      `SELECT al.*, u.username, u.display_name, u.avatar_url
       FROM activity_logs al
       JOIN users u ON u.id = al.user_id
       WHERE al.workspace_id = $1
       ORDER BY al.created_at DESC
       LIMIT $2`,
      [req.params.id, limit]
    );
    res.json({ activities: rows });
  } catch (err) { next(err); }
}

module.exports = { list, create, get, invite, joinByToken, listMembers, getActivity };
