// Run from GROUP root: node test-sync.mjs
import { io } from './frontend/node_modules/socket.io-client/dist/socket.io.esm.min.js';

// Use built-in fetch (Node 24)
async function login(email, password) {
  const r = await fetch('http://localhost:3001/api/auth/login', {
    method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ email, password })
  });
  const j = await r.json();
  if (j.accessToken) return j.accessToken;

  // Register if not found
  const r2 = await fetch('http://localhost:3001/api/auth/register', {
    method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ username: email.split('@')[0], email, password })
  });
  const j2 = await r2.json();
  return j2.accessToken;
}

function connect(token) {
  return new Promise((resolve, reject) => {
    const s = io('http://localhost:3002', {
      auth: { token },
      transports: ['websocket','polling']
    });
    s.on('connect', () => resolve(s));
    s.on('connect_error', (e) => reject(e));
    setTimeout(() => reject(new Error('timeout')), 5000);
  });
}

const tokenA = await login('syncA@test.com', 'Test1234!');
const tokenB = await login('syncB@test.com', 'Test1234!');
console.log('A token:', tokenA ? 'OK' : 'MISSING');
console.log('B token:', tokenB ? 'OK' : 'MISSING');

const sockA = await connect(tokenA).catch(e => { console.error('A connect failed:', e.message); process.exit(1); });
const sockB = await connect(tokenB).catch(e => { console.error('B connect failed:', e.message); process.exit(1); });
console.log('A id:', sockA.id, '  B id:', sockB.id);

const fileId = 'test-sync-' + Date.now();

// B listens first
let bGotUpdate = false, bGotInit = false;
sockB.on('doc:init',   d => { bGotInit   = true; console.log('B got doc:init,   bytes:', d.update?.length); });
sockB.on('doc:update', d => { bGotUpdate = true; console.log('B got doc:update, bytes:', d.update?.length, 'sender:', d.senderId); });
sockA.on('doc:init',   d => console.log('A got doc:init,   bytes:', d.update?.length));

// Both join
sockA.emit('file:join', { fileId });
sockB.emit('file:join', { fileId });
await new Promise(r => setTimeout(r, 800));

// A sends a fake Yjs update (just raw bytes representing a valid op)
// 0x00 = update version, followed by random state
const fakeUpdate = [0, 1, 213, 136, 200, 183, 14, 1, 0, 4, 104, 105, 33, 0];
console.log('\nA sending doc:update (' + fakeUpdate.length + ' bytes)...');
sockA.emit('doc:update', { fileId, update: fakeUpdate });

await new Promise(r => setTimeout(r, 1500));

console.log('\n=== RESULT ===');
console.log('B got doc:init  :', bGotInit   ? 'YES ✓' : 'NO ✗');
console.log('B got doc:update:', bGotUpdate ? 'YES ✓' : 'NO ✗ ← SYNC BROKEN');
if (!bGotUpdate) {
  console.log('\nDiagnosis: Server is NOT relaying doc:update to room members.');
  console.log('Check: are both sockets in room "file:' + fileId + '"?');
}

sockA.disconnect();
sockB.disconnect();
process.exit(0);
