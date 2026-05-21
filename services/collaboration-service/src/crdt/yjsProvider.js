/**
 * Yjs CRDT Provider
 *
 * Manages per-file Yjs documents. Each collaborative file gets its own Y.Doc.
 * Changes are broadcast via Socket.IO and persisted to Redis + PostgreSQL.
 *
 * Why CRDT instead of OT: CRDTs provide strong eventual consistency without
 * a central authority resolving conflicts — every peer converges independently.
 */
const Y = require('yjs');
const { encoding, decoding } = require('lib0');
const Redis  = require('ioredis');
const db     = require('../db/pool');
const logger = require('../middleware/logger');

const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');
const DOC_TTL = 60 * 60 * 4; // evict from Redis after 4h idle

// In-process document cache: fileId → { doc: Y.Doc, awareness: Map }
const docs = new Map();

async function getOrCreateDoc(fileId) {
  if (docs.has(fileId)) return docs.get(fileId);

  const doc = new Y.Doc();

  // Load saved state from Redis first (hot cache), then PostgreSQL
  const cached = await redis.getBuffer(`ydoc:${fileId}`);
  if (cached) {
    Y.applyUpdate(doc, cached);
  } else {
    const { rows } = await db.query(
      'SELECT crdt_state FROM collaboration_sessions WHERE file_id = $1',
      [fileId]
    );
    if (rows[0]?.crdt_state) {
      Y.applyUpdate(doc, rows[0].crdt_state);
    } else {
      // No Yjs history yet — seed from the file's saved content so all
      // joining clients get the correct initial state from the server
      const { rows: fileRows } = await db.query(
        'SELECT content FROM files WHERE id = $1',
        [fileId]
      );
      const content = fileRows[0]?.content || '';
      if (content) doc.getText('content').insert(0, content);
    }
    await redis.set(`ydoc:${fileId}`, Y.encodeStateAsUpdate(doc), 'EX', DOC_TTL);
  }

  docs.set(fileId, { doc, clients: new Set() });
  return docs.get(fileId);
}

async function persistDoc(fileId, doc) {
  const update = Y.encodeStateAsUpdate(doc);
  await Promise.all([
    redis.set(`ydoc:${fileId}`, update, 'EX', DOC_TTL),
    db.query(
      `INSERT INTO collaboration_sessions (file_id, crdt_state, updated_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (file_id) DO UPDATE
         SET crdt_state = EXCLUDED.crdt_state,
             updated_at = NOW()`,
      [fileId, update]
    ),
  ]);
}

async function applyUpdate(fileId, update, excludeClientId) {
  const entry = await getOrCreateDoc(fileId);
  Y.applyUpdate(entry.doc, update);
  await persistDoc(fileId, entry.doc);

  // Broadcast diff to all connected clients except the sender
  return { doc: entry.doc, clients: entry.clients, update };
}

function getDocText(fileId) {
  const entry = docs.get(fileId);
  if (!entry) return null;
  return entry.doc.getText('content').toString();
}

function addClient(fileId, clientId) {
  const entry = docs.get(fileId);
  if (entry) entry.clients.add(clientId);
}

function removeClient(fileId, clientId) {
  const entry = docs.get(fileId);
  if (!entry) return;
  entry.clients.delete(clientId);
  if (entry.clients.size === 0) {
    // Persist and evict from memory on last disconnect
    persistDoc(fileId, entry.doc).catch(logger.error);
    docs.delete(fileId);
  }
}

async function getStateVector(fileId) {
  const entry = await getOrCreateDoc(fileId);
  return Y.encodeStateVector(entry.doc);
}

async function encodeStateAsUpdate(fileId, stateVector) {
  const entry = await getOrCreateDoc(fileId);
  return Y.encodeStateAsUpdate(entry.doc, stateVector);
}

// Async version — loads doc from Redis/DB if evicted from memory
async function getDocTextAsync(fileId) {
  const entry = await getOrCreateDoc(fileId);
  return entry.doc.getText('content').toString();
}

module.exports = {
  getOrCreateDoc,
  applyUpdate,
  getDocText,
  getDocTextAsync,
  addClient,
  removeClient,
  getStateVector,
  encodeStateAsUpdate,
};
