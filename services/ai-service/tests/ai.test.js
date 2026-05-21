const request = require('supertest');
const app     = require('../src/index');

// Mock OpenAI so tests never hit the real API
jest.mock('openai', () => {
  return jest.fn().mockImplementation(() => ({
    chat: {
      completions: {
        create: jest.fn(async ({ stream }) => {
          if (stream) {
            // Simulate a streaming response
            const chunks = [{ choices: [{ delta: { content: 'hello' } }] }];
            return (async function* () { for (const c of chunks) yield c; })();
          }
          return { choices: [{ message: { content: '[]' } }] };
        }),
      },
    },
  }));
});

jest.mock('ioredis', () => {
  return jest.fn().mockImplementation(() => ({
    get:       jest.fn(async () => null),
    set:       jest.fn(async () => 'OK'),
    duplicate: jest.fn(() => ({ subscribe: jest.fn(), on: jest.fn() })),
  }));
});

const AUTH_HEADER = { 'x-user-id': 'test-user-id' };
const CODE_PAYLOAD = { code: 'function add(a,b){return a+b}', language: 'javascript' };

describe('GET /health', () => {
  it('returns ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
  });
});

describe('POST /api/ai/bugs', () => {
  it('requires auth', async () => {
    const res = await request(app).post('/api/ai/bugs').send(CODE_PAYLOAD);
    expect(res.status).toBe(401);
  });

  it('returns issue list', async () => {
    const res = await request(app)
      .post('/api/ai/bugs')
      .set(AUTH_HEADER)
      .send(CODE_PAYLOAD);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('issues');
    expect(Array.isArray(res.body.issues)).toBe(true);
  });
});

describe('POST /api/ai/complete', () => {
  it('requires code field', async () => {
    const res = await request(app)
      .post('/api/ai/complete')
      .set(AUTH_HEADER)
      .send({ language: 'javascript' });
    expect(res.status).toBe(422);
  });
});
