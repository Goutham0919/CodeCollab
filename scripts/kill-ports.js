// Kills any process listening on the service ports before dev start.
// Kills by port (not by "node.exe") so npm itself is never affected.
const { execSync } = require('child_process');

const PORTS = [3000, 3001, 3002, 3003, 3004, 3005, 5173];

for (const port of PORTS) {
  try {
    if (process.platform === 'win32') {
      const out = execSync(`netstat -ano`, { encoding: 'utf8', stdio: 'pipe' });
      const pids = [
        ...new Set(
          out.split('\n')
            .filter(l => l.includes(`:${port} `) && l.includes('LISTENING'))
            .map(l => l.trim().split(/\s+/).pop())
            .filter(Boolean)
        ),
      ];
      for (const pid of pids) {
        try { execSync(`taskkill /F /PID ${pid}`, { stdio: 'ignore' }); } catch {}
      }
    } else {
      execSync(`lsof -ti:${port} | xargs kill -9 2>/dev/null || true`, { shell: true, stdio: 'ignore' });
    }
  } catch {}
}

console.log('Ports 3000-3005, 5173 cleared.');
