// Run: node test-sync.cjs
const { io } = require('./frontend/node_modules/socket.io-client');

async function login(email, password) {
  const r = await fetch('http://localhost:3001/api/auth/login', {
    method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ email, password })
  });
  const j = await r.json();
  if (j.accessToken) return j.accessToken;
  const r2 = await fetch('http://localhost:3001/api/auth/register', {
    method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ username: email.split('@')[0].replace(/[^a-z]/gi,''), email, password })
  });
  const j2 = await r2.json();
  return j2.accessToken;
}

function connectSocket(token) {
  return new Promise((resolve, reject) => {
    const s = io('http://localhost:3002', {
      auth: { token },
      transports: ['websocket','polling']
    });
    const t = setTimeout(() => reject(new Error('socket connect timeout')), 6000);
    s.on('connect', () => { clearTimeout(t); resolve(s); });
    s.on('connect_error', (e) => { clearTimeout(t); reject(e); });
  });
}

(async () => {
  console.log('=== MULTI-USER SYNC DIAGNOSTIC ===\n');

  const tokenA = await login('diagA@test.com', 'Test1234!');
  const tokenB = await login('diagB@test.com', 'Test1234!');
  console.log('Token A:', tokenA ? 'OK' : 'FAILED');
  console.log('Token B:', tokenB ? 'OK' : 'FAILED');
  if (!tokenA || !tokenB) { console.error('Auth failed'); process.exit(1); }

  let sockA, sockB;
  try {
    sockA = await connectSocket(tokenA);
    console.log('Socket A connected:', sockA.id);
  } catch(e) { console.error('Socket A FAILED:', e.message); process.exit(1); }
  try {
    sockB = await connectSocket(tokenB);
    console.log('Socket B connected:', sockB.id);
  } catch(e) { console.error('Socket B FAILED:', e.message); process.exit(1); }

  const fileId = 'diag-file-' + Date.now();
  console.log('\nBoth joining room file:' + fileId);

  let bGotInit   = false;
  let bGotUpdate = false;
  let aGotUpdate = false;

  sockB.on('doc:init',   d => { bGotInit=true;   console.log('  B received doc:init,   update bytes:', d.update?.length); });
  sockB.on('doc:update', d => { bGotUpdate=true;  console.log('  B received doc:update, update bytes:', d.update?.length, 'from:', d.senderId); });
  sockA.on('doc:update', d => { aGotUpdate=true;  console.log('  A received doc:update (echo check), from:', d.senderId); });
  sockA.on('error', e => console.log('  A server error:', e));
  sockB.on('error', e => console.log('  B server error:', e));

  sockA.emit('file:join', { fileId });
  sockB.emit('file:join', { fileId });
  await new Promise(r => setTimeout(r, 1000));

  // Send a valid minimal Yjs update from A
  // This is a Yjs update that sets text to "X"
  const update = [1,1,172,231,195,212,8,0,4,1,88,0];
  console.log('\nA emitting doc:update (' + update.length + ' bytes)...');
  sockA.emit('doc:update', { fileId, update });
  await new Promise(r => setTimeout(r, 2000));

  console.log('\n====== RESULTS ======');
  console.log('B got doc:init:  ', bGotInit   ? 'YES ✓' : 'NO ✗');
  console.log('B got doc:update:', bGotUpdate ? 'YES ✓' : 'NO ✗ ← BUG HERE');
  console.log('A got echo:      ', aGotUpdate ? 'YES (should be NO)' : 'NO ✓ (correctly excluded)');

  if (!bGotUpdate) {
    console.log('\n[BUG] Server is NOT relaying doc:update to other room members.');
    console.log('This means socket.to(room).emit() is not working — possibly room join issue.');
  } else {
    console.log('\n[OK] Socket relay works. Issue is in frontend React/Yjs code.');
  }

  sockA.disconnect();
  sockB.disconnect();
  process.exit(0);
})();
