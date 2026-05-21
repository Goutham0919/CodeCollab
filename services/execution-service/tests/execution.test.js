const request = require('supertest');
const app     = require('../src/index');

// Mock Docker so tests don't require a real daemon
jest.mock('dockerode', () => {
  return jest.fn().mockImplementation(() => ({
    createContainer: jest.fn(async () => ({
      putArchive: jest.fn(async () => {}),
      start:      jest.fn(async () => {}),
      kill:       jest.fn(async () => {}),
      logs:       jest.fn((_opts, cb) => {
        const { Readable } = require('stream');
        const stream = new Readable({ read() {} });
        // Simulate demux output header + data
        const data = Buffer.from('hello world\n');
        const header = Buffer.alloc(8);
        header.writeUInt8(1, 0);          // stdout stream
        header.writeUInt32BE(data.length, 4);
        stream.push(Buffer.concat([header, data]));
        stream.push(null);
        cb(null, stream);
      }),
      inspect:  jest.fn(async () => ({
        State: { ExitCode: 0, OOMKilled: false },
      })),
      remove: jest.fn(async () => {}),
    })),
  }));
});

jest.mock('ioredis', () => {
  return jest.fn().mockImplementation(() => ({
    set: jest.fn(async () => 'OK'),
  }));
});

const AUTH_HEADER = { 'x-user-id': 'test-user-id' };

describe('POST /api/execute', () => {
  it('returns 401 without auth', async () => {
    const res = await request(app)
      .post('/api/execute')
      .send({ language: 'javascript', code: 'console.log("hi")' });
    expect(res.status).toBe(401);
  });

  it('returns 422 for unsupported language', async () => {
    const res = await request(app)
      .post('/api/execute')
      .set(AUTH_HEADER)
      .send({ language: 'brainfuck', code: '+++.' });
    expect(res.status).toBe(422);
  });

  it('returns execution result for valid JavaScript', async () => {
    const res = await request(app)
      .post('/api/execute')
      .set(AUTH_HEADER)
      .send({ language: 'javascript', code: 'console.log("hello world")' });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('exitCode');
    expect(res.body).toHaveProperty('executionMs');
    expect(res.body).toHaveProperty('stdout');
  });

  it('returns 422 for empty code', async () => {
    const res = await request(app)
      .post('/api/execute')
      .set(AUTH_HEADER)
      .send({ language: 'python', code: '' });
    expect(res.status).toBe(422);
  });
});

describe('GET /health', () => {
  it('returns ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.service).toBe('execution');
  });
});
