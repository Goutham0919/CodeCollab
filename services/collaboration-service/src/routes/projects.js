const express = require('express');
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const db       = require('../db/pool');

const router = express.Router();

// GET /api/projects?workspaceId=
router.get('/', async (req, res, next) => {
  try {
    const { workspaceId } = req.query;
    const { rows } = await db.query(
      `SELECT p.*, u.username as creator_username, u.display_name as creator_name
       FROM projects p JOIN users u ON u.id = p.created_by
       WHERE p.workspace_id = $1 AND p.is_archived = false
       ORDER BY p.updated_at DESC`,
      [workspaceId]
    );
    res.json({ projects: rows });
  } catch (err) { next(err); }
});

// POST /api/projects
router.post('/',
  [body('name').notEmpty().isLength({ max: 100 }), body('workspaceId').isUUID()],
  validate,
  async (req, res, next) => {
    try {
      const userId = req.headers['x-user-id'];
      const { name, workspaceId, description, language } = req.body;
      const { rows } = await db.query(
        `INSERT INTO projects (workspace_id, name, description, language, created_by)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [workspaceId, name, description, language || 'javascript', userId]
      );
      res.status(201).json({ project: rows[0] });
    } catch (err) { next(err); }
  }
);

// GET /api/projects/:id
router.get('/:id', async (req, res, next) => {
  try {
    const { rows } = await db.query('SELECT * FROM projects WHERE id = $1', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Project not found' });
    res.json({ project: rows[0] });
  } catch (err) { next(err); }
});

// DELETE /api/projects/:id (archive)
router.delete('/:id', async (req, res, next) => {
  try {
    await db.query('UPDATE projects SET is_archived = true WHERE id = $1', [req.params.id]);
    res.json({ message: 'Project archived' });
  } catch (err) { next(err); }
});

module.exports = router;
