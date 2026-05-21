const request = require('supertest');
const app     = require('../src/index');

// Mock the database pool so tests run without a real DB
jest.mock('../src/db/pool', () => ({
  query: jest.fn(),
  getClient: jest.fn(() => ({
    query:   jest.fn(),
    release: jest.fn(),
  })),
}));

jest.mock('../src/services/tokenService', () => ({
  generateAccessToken:  jest.fn(() => 'mock.access.token'),
  generateRefreshToken: jest.fn(async () => 'mock_refresh_token'),
  rotateRefreshToken:   jest.fn(),
  revokeAllForUser:     jest.fn(),
}));

const db           = require('../src/db/pool');
const tokenService = require('../src/services/tokenService');

describe('POST /api/auth/register', () => {
  beforeEach(() => jest.clearAllMocks());

  it('returns 422 for invalid email', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'not-an-email', username: 'user1', password: 'password123' });
    expect(res.status).toBe(422);
  });

  it('returns 422 for short password', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'user@test.com', username: 'user1', password: '123' });
    expect(res.status).toBe(422);
  });

  it('returns 409 when email already exists', async () => {
    db.query.mockResolvedValueOnce({ rows: [{ id: 'existing-id' }] }); // exists check
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'taken@test.com', username: 'taken', password: 'password123' });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/already taken/i);
  });

  it('returns 201 with tokens for valid registration', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [] }) // no existing user
      .mockResolvedValueOnce({ rows: [{ id: 'new-user-id', email: 'new@test.com', username: 'newuser', display_name: 'New User', avatar_url: null, created_at: new Date() }] }); // insert

    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'new@test.com', username: 'newuser', password: 'password123' });

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('accessToken');
    expect(res.body).toHaveProperty('refreshToken');
    expect(res.body).toHaveProperty('user');
    expect(res.body.user.email).toBe('new@test.com');
  });
});

describe('POST /api/auth/login', () => {
  const bcrypt = require('bcryptjs');

  beforeEach(() => jest.clearAllMocks());

  it('returns 401 for non-existent user', async () => {
    db.query.mockResolvedValueOnce({ rows: [] });
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@test.com', password: 'password123' });
    expect(res.status).toBe(401);
  });

  it('returns 401 for wrong password', async () => {
    const hash = await bcrypt.hash('correct_password', 4);
    db.query.mockResolvedValueOnce({
      rows: [{ id: 'u1', email: 'user@test.com', username: 'user', display_name: 'User', avatar_url: null, password_hash: hash, is_active: true }],
    });
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'user@test.com', password: 'wrong_password' });
    expect(res.status).toBe(401);
  });

  it('returns 200 with tokens for correct credentials', async () => {
    const hash = await bcrypt.hash('correct_password', 4);
    db.query.mockResolvedValueOnce({
      rows: [{ id: 'u1', email: 'user@test.com', username: 'user', display_name: 'User', avatar_url: null, password_hash: hash, is_active: true }],
    });
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'user@test.com', password: 'correct_password' });
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('accessToken');
    expect(res.body.user).not.toHaveProperty('password_hash');
  });
});

describe('GET /health', () => {
  it('returns ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });
});
