const path = require('path');
const db   = require('../db/pool');
const yjs  = require('../crdt/yjsProvider');

// GET /api/files/:projectId/tree
async function getTree(req, res, next) {
  try {
    const { rows } = await db.query(
      `SELECT id, parent_id, name, path, type, language, size_bytes, version, updated_at
       FROM files WHERE project_id = $1 ORDER BY path`,
      [req.params.projectId]
    );

    // Build tree structure
    const map = {};
    const roots = [];
    rows.forEach(f => { map[f.id] = { ...f, children: [] }; });
    rows.forEach(f => {
      if (f.parent_id && map[f.parent_id]) {
        map[f.parent_id].children.push(map[f.id]);
      } else {
        roots.push(map[f.id]);
      }
    });

    res.json({ tree: roots });
  } catch (err) { next(err); }
}

// GET /api/files/file/:id
async function getFile(req, res, next) {
  try {
    const userId = req.headers['x-user-id'];
    const { rows } = await db.query(
      'SELECT * FROM files WHERE id = $1',
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'File not found' });

    // If the file is open in a CRDT session, serve the live content
    const liveContent = yjs.getDocText(req.params.id);
    const file = rows[0];

    res.json({ file: { ...file, content: liveContent ?? file.content } });
  } catch (err) { next(err); }
}

// POST /api/files
async function createFile(req, res, next) {
  try {
    const userId = req.headers['x-user-id'];
    const { projectId, parentId, name, type, content, language } = req.body;

    const parentPath = parentId
      ? (await db.query('SELECT path FROM files WHERE id = $1', [parentId])).rows[0]?.path || ''
      : '';
    const filePath = parentPath ? `${parentPath}/${name}` : name;

    const { rows } = await db.query(
      `INSERT INTO files (project_id, parent_id, name, path, type, content, language, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [projectId, parentId || null, name, filePath, type || 'file', content || '', language || null, userId]
    );
    res.status(201).json({ file: rows[0] });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'File already exists at that path' });
    next(err);
  }
}

// PATCH /api/files/:id
async function updateFile(req, res, next) {
  try {
    const userId = req.headers['x-user-id'];
    const { name, content } = req.body;
    const { rows } = await db.query(
      `UPDATE files
       SET name = COALESCE($1, name),
           content = COALESCE($2, content),
           updated_by = $3,
           updated_at = NOW()
       WHERE id = $4
       RETURNING *`,
      [name, content, userId, req.params.id]
    );
    res.json({ file: rows[0] });
  } catch (err) { next(err); }
}

// DELETE /api/files/:id
async function deleteFile(req, res, next) {
  try {
    await db.query('DELETE FROM files WHERE id = $1', [req.params.id]);
    res.json({ message: 'Deleted' });
  } catch (err) { next(err); }
}

// GET /api/files/:id/versions
async function getVersions(req, res, next) {
  try {
    const { rows } = await db.query(
      `SELECT fv.version, fv.message, fv.created_at, u.username, u.display_name, u.avatar_url
       FROM file_versions fv
       JOIN users u ON u.id = fv.author_id
       WHERE fv.file_id = $1
       ORDER BY fv.version DESC
       LIMIT 50`,
      [req.params.id]
    );
    res.json({ versions: rows });
  } catch (err) { next(err); }
}

// GET /api/files/:id/versions/:version
async function getVersion(req, res, next) {
  try {
    const { rows } = await db.query(
      'SELECT * FROM file_versions WHERE file_id = $1 AND version = $2',
      [req.params.id, req.params.version]
    );
    if (!rows.length) return res.status(404).json({ error: 'Version not found' });
    res.json({ version: rows[0] });
  } catch (err) { next(err); }
}

module.exports = { getTree, getFile, createFile, updateFile, deleteFile, getVersions, getVersion };
