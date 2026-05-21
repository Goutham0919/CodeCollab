const request = require('supertest');
const { app } = require('../src/index');

jest.mock('../src/db/pool', () => ({
  query:     jest.fn(),
  getClient: jest.fn(() => ({ query: jest.fn(), release: jest.fn() })),
}));

jest.mock('../src/crdt/yjsProvider', () => ({
  getOrCreateDoc:      jest.fn(),
  applyUpdate:         jest.fn(),
  getDocText:          jest.fn(() => 'const x = 1;'),
  addClient:           jest.fn(),
  removeClient:        jest.fn(),
  getStateVector:      jest.fn(async () => Buffer.from([])),
  encodeStateAsUpdate: jest.fn(async () => Buffer.from([])),
}));

const db = require('../src/db/pool');

const AUTH_HEADER = { 'x-user-id': 'test-user-id', 'x-user-email': 'test@test.com' };

describe('GET /health', () => {
  it('responds ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.service).toBe('collaboration');
  });
});

describe('GET /api/workspaces', () => {
  it('requires auth header', async () => {
    const res = await request(app).get('/api/workspaces');
    expect(res.status).toBe(401);
  });

  it('returns workspace list', async () => {
    db.query.mockResolvedValueOnce({
      rows: [{ id: 'ws-1', name: 'Test WS', role: 'owner', updated_at: new Date() }],
    });
    const res = await request(app)
      .get('/api/workspaces')
      .set(AUTH_HEADER);
    expect(res.status).toBe(200);
    expect(res.body.workspaces).toHaveLength(1);
  });
});

describe('POST /api/workspaces', () => {
  it('returns 422 for missing name', async () => {
    const res = await request(app)
      .post('/api/workspaces')
      .set(AUTH_HEADER)
      .send({});
    expect(res.status).toBe(422);
  });

  it('creates a workspace', async () => {
    const client = { query: jest.fn(), release: jest.fn() };
    db.getClient.mockResolvedValueOnce(client);
    client.query
      .mockResolvedValueOnce({})  // BEGIN
      .mockResolvedValueOnce({ rows: [{ id: 'ws-new', name: 'My WS', slug: 'my-ws-abc', owner_id: 'test-user-id', is_public: false, created_at: new Date(), updated_at: new Date() }] })
      .mockResolvedValueOnce({})  // member insert
      .mockResolvedValueOnce({});  // COMMIT

    const res = await request(app)
      .post('/api/workspaces')
      .set(AUTH_HEADER)
      .send({ name: 'My WS' });
    expect(res.status).toBe(201);
    expect(res.body.workspace.name).toBe('My WS');
  });
});
