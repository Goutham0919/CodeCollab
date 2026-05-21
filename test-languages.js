const http = require('http');

const TESTS = [
  {
    language: 'javascript',
    code: `console.log('Hello from JavaScript');`,
  },
  {
    language: 'typescript',
    code: `const msg: string = 'Hello from TypeScript';\nconsole.log(msg);`,
  },
  {
    language: 'python',
    code: `print('Hello from Python')`,
  },
  {
    language: 'java',
    code: `public class Main {\n  public static void main(String[] args) {\n    System.out.println("Hello from Java");\n  }\n}`,
  },
  {
    language: 'cpp',
    code: `#include <iostream>\nint main() {\n  std::cout << "Hello from C++" << std::endl;\n  return 0;\n}`,
  },
  {
    language: 'c',
    code: `#include <stdio.h>\nint main() {\n  printf("Hello from C\\n");\n  return 0;\n}`,
  },
  {
    language: 'go',
    code: `package main\nimport "fmt"\nfunc main() {\n  fmt.Println("Hello from Go")\n}`,
  },
  {
    language: 'rust',
    code: `fn main() {\n  println!("Hello from Rust");\n}`,
  },
  {
    language: 'ruby',
    code: `puts 'Hello from Ruby'`,
  },
  {
    language: 'php',
    code: `<?php\necho "Hello from PHP\\n";`,
  },
  {
    language: 'kotlin',
    code: `fun main() {\n  println("Hello from Kotlin")\n}`,
  },
  {
    language: 'csharp',
    code: `using System;\nclass Program {\n  static void Main() {\n    Console.WriteLine("Hello from C#");\n  }\n}`,
  },
  {
    language: 'bash',
    code: `echo "Hello from Bash"`,
  },
];

function post(body) {
  return new Promise((resolve) => {
    const payload = JSON.stringify(body);
    const req = http.request(
      {
        hostname: 'localhost',
        port: 3004,
        path: '/api/execute',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload),
          'x-user-id': 'test-user',
        },
      },
      (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => {
          try { resolve({ status: res.statusCode, body: JSON.parse(data) }); }
          catch { resolve({ status: res.statusCode, body: data }); }
        });
      }
    );
    req.on('error', (e) => resolve({ status: 0, body: { stderr: e.message } }));
    req.write(payload);
    req.end();
  });
}

const GREEN = '\x1b[32m';
const RED   = '\x1b[31m';
const YELLOW= '\x1b[33m';
const RESET = '\x1b[0m';

async function run() {
  console.log('Testing all languages against http://localhost:3004/api/execute\n');
  const results = [];

  for (const test of TESTS) {
    process.stdout.write(`  ${test.language.padEnd(12)} ... `);
    const start = Date.now();
    const res = await post({ language: test.language, code: test.code });
    const ms = Date.now() - start;

    if (res.status === 0) {
      console.log(`${RED}UNREACHABLE${RESET} - ${res.body.stderr}`);
      results.push({ lang: test.language, ok: false, reason: 'Service unreachable' });
      break;
    }

    const { stdout = '', stderr = '', exitCode } = res.body;
    const notInstalled = stderr.includes('is not installed');
    const ok = exitCode === 0 && stdout.trim().length > 0;

    if (notInstalled) {
      console.log(`${YELLOW}NOT INSTALLED${RESET} - ${stderr.split('\n')[0]}`);
      results.push({ lang: test.language, ok: false, reason: 'Not installed' });
    } else if (ok) {
      console.log(`${GREEN}PASS${RESET} (${ms}ms) — ${stdout.trim()}`);
      results.push({ lang: test.language, ok: true });
    } else {
      const errLine = (stderr || stdout).split('\n').find(l => l.trim()) || 'unknown error';
      console.log(`${RED}FAIL${RESET} (exit ${exitCode}) — ${errLine}`);
      results.push({ lang: test.language, ok: false, reason: errLine });
    }
  }

  const passed = results.filter(r => r.ok).length;
  const failed = results.filter(r => !r.ok);
  console.log(`\n${passed}/${results.length} languages working`);
  if (failed.length) {
    console.log('\nFailed:');
    failed.forEach(f => console.log(`  ${RED}✗${RESET} ${f.lang.padEnd(12)} — ${f.reason}`));
  }
}

run();
