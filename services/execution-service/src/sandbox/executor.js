const { spawn } = require('child_process');
const fs   = require('fs');
const path = require('path');
const os   = require('os');
const https = require('https');
const logger = require('../middleware/logger');

const RUN_TIMEOUT_MS     = parseInt(process.env.EXECUTION_TIMEOUT_MS     || '30000');
const COMPILE_TIMEOUT_MS = parseInt(process.env.COMPILE_TIMEOUT_MS       || '60000');
const MAX_OUT_LEN = 100_000_000;

const HOME = os.homedir();
if (process.platform === 'win32') {
  const winPaths = [
    'C:\\msys64\\mingw64\\bin',
    'C:\\Ruby33-x64\\bin',
    'C:\\Ruby32-x64\\bin',
    `${HOME}\\.cargo\\bin`,
    'C:\\Program Files\\Go\\bin',
    'C:\\Program Files\\Eclipse Adoptium\\jdk-21.0.11.10-hotspot\\bin',
    'C:\\kotlinc\\bin',
    'C:\\Program Files\\Git\\bin',
    'C:\\Program Files\\dotnet',
    'C:\\Users\\pc\\AppData\\Local\\Microsoft\\WinGet\\Packages\\PHP.PHP.8.3_Microsoft.Winget.Source_8wekyb3d8bbwe',
  ];
  const pathKey = Object.keys(process.env).find(k => k.toLowerCase() === 'path') || 'PATH';
  const cur = process.env[pathKey] || '';
  const extra = winPaths.filter(p => fs.existsSync(p) && !cur.includes(p)).join(path.delimiter);
  if (extra) process.env[pathKey] = `${cur}${path.delimiter}${extra}`;
}

function findCmd(...candidates) {
  const { execSync } = require('child_process');
  for (const cmd of candidates) {
    try {
      execSync(
        process.platform === 'win32' ? `where ${cmd}` : `which ${cmd}`,
        { stdio: 'ignore' }
      );
    } catch {
      continue;
    }
    try {
      execSync(`"${cmd}" --version`, { stdio: 'pipe', timeout: 5000 });
      return cmd;
    } catch (e) {
      if (process.platform !== 'win32') continue;
      if (e.status === 9009) continue;
      return cmd;
    }
  }
  return null;
}

const pythonCmd = findCmd('py', 'python3', 'python');
const gccCmd   = findCmd('gcc', 'gcc-13', 'gcc-12', 'mingw32-gcc', 'x86_64-w64-mingw32-gcc', 'clang');
const gppCmd   = findCmd('g++', 'g++-13', 'g++-12', 'mingw32-g++', 'x86_64-w64-mingw32-g++', 'clang++');
const goCmd    = findCmd('go');
const javaCmd  = findCmd('java');
const javacCmd = findCmd('javac');
const rustcCmd = findCmd('rustc');
const rubyCmd  = findCmd('ruby');
const phpCmd   = findCmd('php');
const kotlinCmd= findCmd('kotlinc');
const dotnetCmd= findCmd('dotnet');
const nodeCmd  = findCmd('node');
const bashCmd  = findCmd('bash');

function notInstalled(lang, installHint) {
  return {
    stdout: '',
    stderr: `${lang} runtime is not installed on this server.\n\nTo install: ${installHint}`,
    exitCode: 1, timedOut: false, executionMs: 0, oomKilled: false,
  };
}

const INSTALL_HINTS = {
  python: 'https://www.python.org/downloads/ (Windows: winget install Python.Python.3)',
  java:   'https://adoptium.net/ (Windows: winget install EclipseAdoptium.Temurin.21.JDK)',
  cpp:    'Windows: Install MSYS2 (winget install MSYS2.MSYS2) then run: pacman -S mingw-w64-x86_64-gcc — then add C:\\msys64\\mingw64\\bin to PATH',
  c:      'Windows: Install MSYS2 (winget install MSYS2.MSYS2) then run: pacman -S mingw-w64-x86_64-gcc — then add C:\\msys64\\mingw64\\bin to PATH',
  go:     'https://go.dev/dl/ (Windows: winget install GoLang.Go)',
  rust:   'https://rustup.rs/ (run: curl --proto =https --tlsv1.2 -sSf https://sh.rustup.rs | sh)',
  ruby:   'https://rubyinstaller.org/ (Windows: winget install RubyInstallerTeam.Ruby)',
  php:    'https://www.php.net/downloads (Windows: winget install PHP.PHP)',
  kotlin: 'https://kotlinlang.org/docs/command-line.html or via SDKMAN: sdk install kotlin',
  csharp: 'https://dotnet.microsoft.com/download (Windows: winget install Microsoft.DotNet.SDK.8)',
};

const LANGUAGE_CONFIG = {
  javascript: {
    ext: '.js',
    available: !!nodeCmd,
    run: (dir, file) => runProcess(nodeCmd || 'node', [file], dir),
  },
  typescript: {
    ext: '.ts',
    available: !!nodeCmd,
    run: (dir, file) => runProcess(nodeCmd || 'node', ['--experimental-strip-types', file], dir),
  },
  python: {
    ext: '.py',
    available: !!pythonCmd,
    run: (dir, file) => pythonCmd
      ? runProcess(pythonCmd, [file], dir)
      : notInstalled('Python', INSTALL_HINTS.python),
  },
  java: {
    ext: '.java',
    filename: 'Main.java',
    available: !!javaCmd,
    run: async (dir, file) => {
      if (!javaCmd || !javacCmd) return notInstalled('Java', INSTALL_HINTS.java);
      const compile = await runProcess(javacCmd, [file], dir, COMPILE_TIMEOUT_MS);
      if (compile.exitCode !== 0) return { ...compile, timedOut: compile.timedOut };
      return runProcess(javaCmd, ['-cp', dir, 'Main'], dir, RUN_TIMEOUT_MS);
    },
  },
  cpp: {
    ext: '.cpp',
    available: !!gppCmd,
    run: async (dir, file) => {
      if (!gppCmd) return notInstalled('C++ (g++)', INSTALL_HINTS.cpp);
      const outBin = path.join(dir, process.platform === 'win32' ? 'prog.exe' : 'prog');
      const compile = await runProcess(gppCmd, [file, '-o', outBin, '-std=c++17'], dir, COMPILE_TIMEOUT_MS);
      if (compile.exitCode !== 0) return compile;
      return runProcess(outBin, [], dir, RUN_TIMEOUT_MS);
    },
  },
  c: {
    ext: '.c',
    available: !!gccCmd,
    run: async (dir, file) => {
      if (!gccCmd) return notInstalled('C (gcc)', INSTALL_HINTS.c);
      const outBin = path.join(dir, process.platform === 'win32' ? 'prog.exe' : 'prog');
      const compile = await runProcess(gccCmd, [file, '-o', outBin], dir, COMPILE_TIMEOUT_MS);
      if (compile.exitCode !== 0) return compile;
      return runProcess(outBin, [], dir, RUN_TIMEOUT_MS);
    },
  },
  go: {
    ext: '.go',
    filename: 'main.go',
    available: !!goCmd,
    run: (dir, file) => goCmd
      ? runProcess(goCmd, ['run', file], dir, COMPILE_TIMEOUT_MS)
      : notInstalled('Go', INSTALL_HINTS.go),
  },
  rust: {
    ext: '.rs',
    available: !!rustcCmd,
    run: async (dir, file) => {
      if (!rustcCmd) return notInstalled('Rust', INSTALL_HINTS.rust);
      const outBin = path.join(dir, process.platform === 'win32' ? 'prog.exe' : 'prog');
      const compile = await runProcess(rustcCmd, [file, '-o', outBin], dir, COMPILE_TIMEOUT_MS);
      if (compile.exitCode !== 0) return compile;
      return runProcess(outBin, [], dir, RUN_TIMEOUT_MS);
    },
  },
  ruby: {
    ext: '.rb',
    available: !!rubyCmd,
    run: (dir, file) => rubyCmd
      ? runProcess(rubyCmd, [file], dir, RUN_TIMEOUT_MS)
      : notInstalled('Ruby', INSTALL_HINTS.ruby),
  },
  php: {
    ext: '.php',
    available: !!phpCmd,
    run: (dir, file) => phpCmd
      ? runProcess(phpCmd, [file], dir, RUN_TIMEOUT_MS)
      : notInstalled('PHP', INSTALL_HINTS.php),
  },
  kotlin: {
    ext: '.kt',
    filename: 'main.kt',
    available: !!kotlinCmd,
    run: async (dir, file) => {
      if (!kotlinCmd) return notInstalled('Kotlin', INSTALL_HINTS.kotlin);
      const jarPath = path.join(dir, 'prog.jar');
      const compile = await runProcess(kotlinCmd, [file, '-include-runtime', '-d', jarPath], dir, COMPILE_TIMEOUT_MS, { shell: process.platform === 'win32' });
      if (compile.exitCode !== 0) return compile;
      return runProcess('java', ['-jar', jarPath], dir, RUN_TIMEOUT_MS);
    },
  },
  csharp: {
    ext: '.cs',
    filename: 'Program.cs',
    available: !!dotnetCmd,
    run: async (dir, file) => {
      if (!dotnetCmd) return notInstalled('C# (.NET)', INSTALL_HINTS.csharp);
      fs.writeFileSync(path.join(dir, 'prog.csproj'),
        `<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><OutputType>Exe</OutputType><TargetFramework>net8.0</TargetFramework></PropertyGroup></Project>`
      );
      return runProcess(dotnetCmd, ['run', '--project', dir], dir, COMPILE_TIMEOUT_MS);
    },
  },
  bash: {
    ext: '.sh',
    available: !!bashCmd,
    run: (dir, file) => bashCmd
      ? runProcess(bashCmd, [file], dir)
      : { stdout: '', stderr: 'Bash not available on this system.', exitCode: 1, timedOut: false, executionMs: 0, oomKilled: false },
  },
};

function runProcess(cmd, args, cwd, timeoutMs = RUN_TIMEOUT_MS, opts = {}) {
  return new Promise((resolve) => {
    const startTime = Date.now();
    let stdout = '';
    let stderr = '';
    let timedOut = false;

    const child = spawn(cmd, args, {
      cwd,
      env: { ...process.env, NODE_PATH: '' },
      shell: opts.shell ?? false,
    });

    const killTimer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, timeoutMs);

    child.stdout?.on('data', (d) => { stdout += d.toString(); });
    child.stderr?.on('data', (d) => { stderr += d.toString(); });

    child.on('close', (code) => {
      clearTimeout(killTimer);
      resolve({
        stdout: stdout.slice(0, MAX_OUT_LEN),
        stderr: stderr.slice(0, MAX_OUT_LEN),
        exitCode: code ?? 1,
        timedOut,
        executionMs: Date.now() - startTime,
        oomKilled: false,
      });
    });

    child.on('error', (err) => {
      clearTimeout(killTimer);
      resolve({
        stdout: '',
        stderr: err.message,
        exitCode: 1,
        timedOut: false,
        executionMs: Date.now() - startTime,
        oomKilled: false,
      });
    });
  });
}

async function execute({ language, code }) {
  const config = LANGUAGE_CONFIG[language];
  if (!config) {
    return {
      stdout: '', stderr: `Unsupported language: ${language}`,
      exitCode: 1, timedOut: false, executionMs: 0, oomKilled: false,
    };
  }

  const tmpDir   = fs.mkdtempSync(path.join(os.tmpdir(), 'exec-'));
  const filename = config.filename || `solution${config.ext}`;
  const filePath = path.join(tmpDir, filename);

  try {
    fs.writeFileSync(filePath, code, 'utf8');
    logger.info(`Executing ${language} in ${tmpDir}`);
    return await config.run(tmpDir, filePath);
  } finally {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { /* ignore */ }
  }
}

const PISTON_MAP = {
  javascript: { language: 'javascript', version: '18.15.0', filename: 'solution.js'   },
  typescript: { language: 'typescript', version: '5.0.3',   filename: 'solution.ts'   },
  python:     { language: 'python',     version: '3.10.0',  filename: 'solution.py'   },
  java:       { language: 'java',       version: '15.0.2',  filename: 'Main.java'     },
  cpp:        { language: 'c++',        version: '10.2.0',  filename: 'solution.cpp'  },
  c:          { language: 'c',          version: '10.2.0',  filename: 'solution.c'    },
  go:         { language: 'go',         version: '1.16.2',  filename: 'main.go'       },
  rust:       { language: 'rust',       version: '1.68.2',  filename: 'solution.rs'   },
  ruby:       { language: 'ruby',       version: '3.0.1',   filename: 'solution.rb'   },
  php:        { language: 'php',        version: '8.2.3',   filename: 'solution.php'  },
  kotlin:     { language: 'kotlin',     version: '1.8.20',  filename: 'main.kt'       },
  csharp:     { language: 'csharp.net', version: '5.0.201', filename: 'Program.cs'    },
  bash:       { language: 'bash',       version: '5.2.0',   filename: 'solution.sh'   },
};

function pistonExecute(language, code) {
  const piston = PISTON_MAP[language];
  const body = JSON.stringify({
    language: piston.language,
    version:  piston.version,
    files: [{ name: piston.filename, content: code }],
  });

  return new Promise((resolve) => {
    const startTime = Date.now();
    const req = https.request(
      {
        hostname: 'emkc.org',
        path: '/api/v2/piston/execute',
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) },
      },
      (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => {
          const executionMs = Date.now() - startTime;
          try {
            const parsed = JSON.parse(data);
            if (parsed.message) {
              return resolve({ stdout: '', stderr: parsed.message, exitCode: 1, timedOut: false, executionMs, oomKilled: false });
            }
            const compile = parsed.compile || {};
            if (compile.code != null && compile.code !== 0) {
              return resolve({ stdout: compile.stdout || '', stderr: compile.stderr || '', exitCode: compile.code, timedOut: false, executionMs, oomKilled: false });
            }
            const run = parsed.run || {};
            resolve({ stdout: run.stdout || '', stderr: run.stderr || '', exitCode: run.code ?? 0, timedOut: false, executionMs, oomKilled: false });
          } catch (e) {
            resolve({ stdout: '', stderr: `Piston parse error: ${e.message}`, exitCode: 1, timedOut: false, executionMs, oomKilled: false });
          }
        });
      }
    );

    req.setTimeout(60000, () => {
      req.destroy();
      resolve({ stdout: '', stderr: 'Piston API request timed out', exitCode: 1, timedOut: true, executionMs: 60000, oomKilled: false });
    });
    req.on('error', (e) => resolve({ stdout: '', stderr: `Piston API error: ${e.message}`, exitCode: 1, timedOut: false, executionMs: 0, oomKilled: false }));
    req.write(body);
    req.end();
  });
}

module.exports = { execute };
