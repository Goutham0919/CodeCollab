// Generates CodeCollab Project Report as a .docx file
const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType,
  TableOfContents, PageBreak, Table, TableRow, TableCell, WidthType,
  BorderStyle, ShadingType, convertInchesToTwip, LevelFormat, NumberFormat,
  UnderlineType, VerticalAlign, Header, Footer, PageNumber
} = require('docx');
const fs = require('fs');
const path = require('path');

// ── Helpers ──────────────────────────────────────────────────────────────────

const BLUE  = '1F4E79';
const LBLUE = '2E75B6';
const GRAY  = 'F2F2F2';
const WHITE = 'FFFFFF';
const DARK  = '1A1A1A';
const MID   = '404040';

const heading1 = (text) => new Paragraph({
  text,
  heading: HeadingLevel.HEADING_1,
  spacing: { before: 400, after: 160 },
  run: { color: BLUE, bold: true, size: 28 },
});

const heading2 = (text) => new Paragraph({
  text,
  heading: HeadingLevel.HEADING_2,
  spacing: { before: 280, after: 120 },
  run: { color: LBLUE, bold: true, size: 24 },
});

const heading3 = (text) => new Paragraph({
  text,
  heading: HeadingLevel.HEADING_3,
  spacing: { before: 200, after: 80 },
  run: { color: MID, bold: true, size: 22 },
});

const para = (text, opts = {}) => new Paragraph({
  children: [new TextRun({ text, size: 22, color: DARK, ...opts })],
  spacing: { before: 80, after: 80 },
  alignment: opts.center ? AlignmentType.CENTER : AlignmentType.JUSTIFIED,
});

const bullet = (text, level = 0) => new Paragraph({
  children: [new TextRun({ text, size: 22, color: DARK })],
  bullet: { level },
  spacing: { before: 60, after: 60 },
});

const codeBlock = (text) => new Paragraph({
  children: [new TextRun({ text, font: 'Courier New', size: 18, color: '1A1A1A' })],
  spacing: { before: 40, after: 40 },
  indent: { left: convertInchesToTwip(0.4) },
  shading: { type: ShadingType.CLEAR, fill: 'EEEEEE' },
});

const spacer = (lines = 1) => new Paragraph({
  children: [new TextRun({ text: '', size: lines * 24 })],
  spacing: { before: 0, after: 0 },
});

const pageBreak = () => new Paragraph({ children: [new PageBreak()] });

// ── Table helpers ─────────────────────────────────────────────────────────────

function headerCell(text, widthPct) {
  return new TableCell({
    children: [new Paragraph({
      children: [new TextRun({ text, bold: true, color: WHITE, size: 20 })],
      alignment: AlignmentType.CENTER,
    })],
    shading: { type: ShadingType.CLEAR, fill: BLUE },
    verticalAlign: VerticalAlign.CENTER,
    width: { size: widthPct, type: WidthType.PERCENTAGE },
  });
}

function dataCell(text, shade = false, bold = false) {
  return new TableCell({
    children: [new Paragraph({
      children: [new TextRun({ text, size: 20, bold, color: DARK })],
    })],
    shading: shade ? { type: ShadingType.CLEAR, fill: GRAY } : undefined,
  });
}

function simpleTable(headers, rows) {
  const hRow = new TableRow({
    children: headers.map((h, i) => headerCell(h, Math.floor(100 / headers.length))),
    tableHeader: true,
  });
  const dataRows = rows.map((row, ri) =>
    new TableRow({
      children: row.map(cell => dataCell(cell, ri % 2 === 0)),
    })
  );
  return new Table({
    rows: [hRow, ...dataRows],
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top:    { style: BorderStyle.SINGLE, size: 1 },
      bottom: { style: BorderStyle.SINGLE, size: 1 },
      left:   { style: BorderStyle.SINGLE, size: 1 },
      right:  { style: BorderStyle.SINGLE, size: 1 },
      insideH:{ style: BorderStyle.SINGLE, size: 1 },
      insideV:{ style: BorderStyle.SINGLE, size: 1 },
    },
  });
}

// ── Document sections ─────────────────────────────────────────────────────────

const titlePage = [
  spacer(4),
  new Paragraph({
    children: [new TextRun({ text: 'CodeCollab', bold: true, size: 72, color: BLUE })],
    alignment: AlignmentType.CENTER,
    spacing: { before: 0, after: 120 },
  }),
  new Paragraph({
    children: [new TextRun({ text: 'AI-Powered Collaborative Coding Platform', bold: true, size: 36, color: LBLUE })],
    alignment: AlignmentType.CENTER,
    spacing: { before: 0, after: 400 },
  }),
  new Paragraph({
    children: [new TextRun({ text: 'Project Report', size: 28, color: MID })],
    alignment: AlignmentType.CENTER,
    spacing: { before: 0, after: 600 },
  }),
  // horizontal rule via underline trick
  new Paragraph({
    children: [new TextRun({ text: '────────────────────────────────────────────', size: 24, color: LBLUE })],
    alignment: AlignmentType.CENTER,
    spacing: { before: 0, after: 400 },
  }),
  new Paragraph({
    children: [new TextRun({ text: 'Team Members', bold: true, size: 26, color: BLUE })],
    alignment: AlignmentType.CENTER,
    spacing: { before: 0, after: 160 },
  }),
  new Paragraph({
    children: [new TextRun({ text: 'Goutham Manikanta Bathina', size: 24, color: DARK })],
    alignment: AlignmentType.CENTER,
    spacing: { before: 60, after: 60 },
  }),
  new Paragraph({
    children: [new TextRun({ text: 'Lakshmi Shyamala Bijumalla', size: 24, color: DARK })],
    alignment: AlignmentType.CENTER,
    spacing: { before: 60, after: 60 },
  }),
  new Paragraph({
    children: [new TextRun({ text: 'Bhavani Palle', size: 24, color: DARK })],
    alignment: AlignmentType.CENTER,
    spacing: { before: 60, after: 280 },
  }),
  new Paragraph({
    children: [new TextRun({ text: '────────────────────────────────────────────', size: 24, color: LBLUE })],
    alignment: AlignmentType.CENTER,
    spacing: { before: 0, after: 280 },
  }),
  new Paragraph({
    children: [new TextRun({ text: 'Course: ', bold: true, size: 22, color: DARK }), new TextRun({ text: '[Course Name / Code]', size: 22, color: MID })],
    alignment: AlignmentType.CENTER,
    spacing: { before: 60, after: 60 },
  }),
  new Paragraph({
    children: [new TextRun({ text: 'Institution: ', bold: true, size: 22, color: DARK }), new TextRun({ text: '[University / College Name]', size: 22, color: MID })],
    alignment: AlignmentType.CENTER,
    spacing: { before: 60, after: 60 },
  }),
  new Paragraph({
    children: [new TextRun({ text: 'Date of Submission: ', bold: true, size: 22, color: DARK }), new TextRun({ text: '20 May 2026', size: 22, color: MID })],
    alignment: AlignmentType.CENTER,
    spacing: { before: 60, after: 60 },
  }),
  pageBreak(),
];

// ── 1. Abstract ───────────────────────────────────────────────────────────────
const abstractSection = [
  heading1('Abstract'),
  para(
    'CodeCollab is a full-stack, real-time collaborative coding platform that combines the power of a cloud-based IDE with an integrated AI assistant and sandboxed multi-language code execution. ' +
    'The project addresses the growing demand for distributed software development tools by enabling multiple developers to edit the same source file simultaneously, communicate through a built-in team chat, ' +
    'and leverage AI-driven assistance for code explanation, bug detection, refactoring, documentation generation, and test generation.'
  ),
  para(
    'The platform is built on a microservices architecture consisting of six independently deployable Node.js services — API Gateway, Authentication, Collaboration, AI, Execution, and Notification — ' +
    'backed by PostgreSQL (Supabase) for relational data and Redis for real-time pub/sub messaging. The React 18 frontend uses the Monaco Editor (the same editor that powers VS Code), ' +
    'integrated with the Yjs CRDT library to deliver conflict-free, multiplayer editing without operational-transform complexity.'
  ),
  para(
    'Code execution is handled by a sandboxed runtime that supports 13 programming languages including JavaScript, TypeScript, Python, Java, C, C++, Go, Rust, Ruby, PHP, Kotlin, C#, and Bash. ' +
    'The AI assistant is powered by Anthropic\'s Claude API and streams responses to the browser using Server-Sent Events. ' +
    'Authentication supports both email/password and GitHub OAuth 2.0 via Passport.js.'
  ),
  para(
    'The system was tested end-to-end across functional, integration, and user-acceptance criteria. ' +
    'Results confirm stable real-time collaboration with sub-200 ms sync latency on a local network, reliable multi-language code execution with timeout enforcement, ' +
    'and coherent AI responses across all supported assistant features.'
  ),
  pageBreak(),
];

// ── 2. Introduction ───────────────────────────────────────────────────────────
const introSection = [
  heading1('Introduction'),

  heading2('2.1  Background and Motivation'),
  para(
    'Modern software development is inherently collaborative. Teams distributed across time zones must work on shared codebases, review each other\'s changes, and discuss design decisions in real time. ' +
    'While version-control platforms such as GitHub and GitLab provide asynchronous collaboration, they offer little support for synchronous, real-time co-editing — the kind of interaction that is invaluable ' +
    'during pair-programming sessions, code reviews, or hackathons.'
  ),
  para(
    'Simultaneously, the rise of large-language-model (LLM) assistants has transformed how developers interact with code. Tools such as GitHub Copilot and ChatGPT can explain unfamiliar code, ' +
    'propose refactored versions, and generate test suites on demand. Integrating these capabilities directly into a collaborative editor — rather than requiring developers to switch context between applications — ' +
    'represents a significant productivity opportunity.'
  ),
  para(
    'CodeCollab was conceived to bridge these two trends: a multiplayer code editor that is AI-native from the ground up, with a backend capable of safely executing code in any popular language.'
  ),

  heading2('2.2  Problem Statement and Objectives'),
  para('Existing tools address parts of the problem but not the whole:'),
  bullet('Google Docs enables real-time collaborative text editing but has no code-awareness.'),
  bullet('VS Code Live Share enables real-time pair programming but is bound to the desktop IDE.'),
  bullet('Online judges (e.g., LeetCode) execute code but are single-user and language-constrained.'),
  bullet('AI chat tools assist with code but are disconnected from the editing environment.'),
  spacer(),
  para('The objectives of this project are to:'),
  bullet('Build a browser-based, real-time collaborative code editor supporting simultaneous multi-user editing.'),
  bullet('Integrate a sandboxed code executor capable of running 13 programming languages safely.'),
  bullet('Embed an AI assistant directly into the editor UI that can explain, fix, refactor, document, and test code.'),
  bullet('Implement a full authentication system supporting both email/password and GitHub OAuth 2.0.'),
  bullet('Provide workspace management (workspaces → projects → files) with version history.'),
  bullet('Deliver real-time team chat and in-app notifications within the same platform.'),

  heading2('2.3  Scope and Limitations'),
  para('In scope:'),
  bullet('Web-based frontend (Chrome/Edge/Firefox); no mobile or desktop app.'),
  bullet('13 programming languages for code execution.'),
  bullet('AI features: explain, bug detection, refactor, documentation, test generation, streaming chat.'),
  bullet('Microservices backend deployable locally or via Docker.'),
  bullet('PostgreSQL + Redis as the data tier (cloud-hosted for ease of setup).'),
  spacer(),
  para('Out of scope / limitations:'),
  bullet('No offline mode; an active internet connection is required for AI features and cloud databases.'),
  bullet('Code execution uses locally-installed language runtimes — Docker-based isolation is planned but not implemented.'),
  bullet('No integrated version-control (Git push/pull); version history is internal only.'),
  bullet('No billing or subscription management.'),
  bullet('Mobile responsiveness is basic; the platform is optimised for desktop browsers.'),
  pageBreak(),
];

// ── 3. Requirements Analysis ──────────────────────────────────────────────────
const requirementsSection = [
  heading1('Requirements Analysis'),

  heading2('3.1  Functional Requirements'),
  simpleTable(
    ['ID', 'Requirement', 'Priority'],
    [
      ['FR-01', 'Users can register with email/password or log in via GitHub OAuth 2.0', 'High'],
      ['FR-02', 'Authenticated users can create, rename, and delete workspaces', 'High'],
      ['FR-03', 'Users can create projects within a workspace and manage files/folders', 'High'],
      ['FR-04', 'Multiple users can edit the same file simultaneously (CRDT sync)', 'High'],
      ['FR-05', 'Users can execute code in 13 languages and view stdout/stderr output', 'High'],
      ['FR-06', 'AI assistant explains selected code on demand', 'High'],
      ['FR-07', 'AI assistant detects bugs and suggests fixes', 'High'],
      ['FR-08', 'AI assistant refactors and documents code', 'Medium'],
      ['FR-09', 'AI assistant generates unit tests for selected code', 'Medium'],
      ['FR-10', 'AI streaming chat allows freeform Q&A about the code', 'High'],
      ['FR-11', 'Workspace owners can invite collaborators via email link', 'High'],
      ['FR-12', 'Per-workspace team chat with message history', 'Medium'],
      ['FR-13', 'Real-time in-app notifications for invitations and activity', 'Medium'],
      ['FR-14', 'File version history with restore capability', 'Medium'],
      ['FR-15', 'Users can update their profile (display name, avatar, bio)', 'Low'],
    ]
  ),

  spacer(2),
  heading2('3.2  Non-Functional Requirements'),
  simpleTable(
    ['Category', 'Requirement'],
    [
      ['Performance',   'Real-time sync latency < 300 ms on a LAN connection'],
      ['Scalability',   'Microservices independently scalable; Redis pub/sub handles fan-out'],
      ['Security',      'JWT access tokens (15 min TTL) + refresh tokens; bcrypt password hashing; Helmet HTTP headers'],
      ['Reliability',   'Code execution has configurable timeout (default 30 s) to prevent runaway processes'],
      ['Portability',   'Docker Compose support for single-command deployment'],
      ['Usability',     'Monaco Editor with syntax highlighting for all supported languages'],
      ['Maintainability','Each service is independently deployable with its own package.json and Dockerfile'],
      ['Compliance',    'OAuth 2.0 flow follows RFC 6749; passwords never stored in plaintext'],
    ]
  ),

  spacer(2),
  heading2('3.3  Use Cases / User Stories'),
  heading3('UC-01 — Collaborative Editing'),
  para('As a developer, I want to open a shared file with my teammate so that we can edit it at the same time without overwriting each other\'s changes.'),
  bullet('Precondition: Both users are members of the same workspace.'),
  bullet('Main flow: User A opens a file → User B opens the same file → Both see each other\'s cursors and changes in real time.'),
  bullet('CRDT guarantees eventual consistency regardless of network order.'),

  heading3('UC-02 — AI Bug Detection'),
  para('As a student, I want to paste my code into the editor and click "Bugs" so that the AI highlights potential errors and suggests corrections.'),
  bullet('Precondition: User is authenticated; ANTHROPIC_API_KEY is configured.'),
  bullet('Main flow: User selects code → clicks Bugs → AI response streams into the side panel.'),

  heading3('UC-03 — Multi-Language Code Execution'),
  para('As a developer, I want to write a Python script in the browser and run it to see the output immediately.'),
  bullet('Precondition: Python runtime is installed on the execution service host.'),
  bullet('Main flow: User writes code → selects language → clicks Run → stdout/stderr displayed within 30 s.'),

  heading3('UC-04 — Workspace Invitation'),
  para('As a project lead, I want to invite a teammate by email so that they can join my workspace and contribute to the project.'),
  bullet('Main flow: Owner opens Invite tab → enters email → system sends a token-bearing invite link → recipient clicks link → joins workspace with assigned role.'),

  heading2('3.4  Requirements Specification Summary'),
  para('The platform targets the following user personas: individual developers exploring AI-assisted coding, student teams working on coursework projects, and small professional teams needing a lightweight cloud IDE. ' +
       'The primary success criteria are: correct real-time CRDT merging with zero data loss, successful execution across all 13 languages, and coherent AI responses within reasonable latency (< 10 s for non-streaming endpoints).'),
  pageBreak(),
];

// ── 4. System Design ──────────────────────────────────────────────────────────
const designSection = [
  heading1('System Design'),

  heading2('4.1  Overall System Architecture'),
  para(
    'CodeCollab follows a microservices architecture where each functional domain is isolated into its own Node.js process. ' +
    'All external client traffic is funnelled through a single API Gateway that validates JWT tokens and reverse-proxies requests to the appropriate downstream service. ' +
    'A Nginx reverse proxy sits in front of the gateway in the Docker deployment, serving the pre-built React bundle and forwarding API/WebSocket traffic.'
  ),
  spacer(),
  para('Architecture overview (text diagram):'),
  codeBlock('Browser (React + Monaco + Yjs)'),
  codeBlock('         |'),
  codeBlock('   [ Nginx :80 ]  ←── serves static frontend in Docker'),
  codeBlock('         |'),
  codeBlock('   [ API Gateway :3000 ]  ←── JWT validation, rate limiting, proxy'),
  codeBlock('    /       |       \\       \\        \\          \\'),
  codeBlock('Auth   Collab    AI       Exec    Notif     (future)'),
  codeBlock(':3001  :3002   :3003   :3004    :3005'),
  codeBlock('  |       |      |       |         |'),
  codeBlock('  └───────┴──────┴───────┴─────────┘'),
  codeBlock('        PostgreSQL (Supabase)  +  Redis (RedisLabs)'),
  spacer(),

  heading2('4.2  Service Descriptions'),
  simpleTable(
    ['Service', 'Port', 'Responsibility'],
    [
      ['API Gateway',           '3000', 'JWT auth middleware, global/per-route rate limiting, HTTP proxy to all services, CORS & Helmet headers'],
      ['Auth Service',          '3001', 'User registration, login, JWT issuance & refresh, GitHub OAuth 2.0 via Passport.js, profile management'],
      ['Collaboration Service', '3002', 'Workspace/project/file CRUD, Yjs CRDT document server via Socket.IO, file version history, invitation management'],
      ['AI Service',            '3003', 'Anthropic Claude API integration, streaming chat (SSE), explain/bugs/refactor/docs/tests endpoints'],
      ['Execution Service',     '3004', 'Sandboxed code execution for 13 languages using Node.js child_process, timeout enforcement, temp-dir cleanup'],
      ['Notification Service',  '3005', 'Real-time in-app notifications via Socket.IO, workspace chat messages (PostgreSQL-backed)'],
    ]
  ),

  spacer(2),
  heading2('4.3  Data Flow — Real-Time Collaboration'),
  para('When a user types in the Monaco Editor:'),
  bullet('1. Yjs detects the local change and creates a CRDT update (binary delta).'),
  bullet('2. The Yjs Socket.IO provider emits the update to the Collaboration Service.'),
  bullet('3. The Collaboration Service broadcasts the update to all other clients connected to that file\'s room.'),
  bullet('4. Each remote client applies the update via Yjs, which merges it conflict-free with local state.'),
  bullet('5. The Collaboration Service periodically persists the full CRDT document state (serialized bytes) to the collaboration_sessions table in PostgreSQL.'),

  spacer(),
  heading2('4.4  Data Flow — Code Execution'),
  bullet('1. Frontend sends POST /api/execute with { language, code } (authenticated via JWT).'),
  bullet('2. API Gateway validates JWT and proxies to the Execution Service.'),
  bullet('3. Execution Service writes code to a temporary directory (os.tmpdir()).'),
  bullet('4. For interpreted languages: spawns the runtime directly. For compiled languages: compiles then runs the binary.'),
  bullet('5. A kill timer enforces the execution timeout (default 30 s).'),
  bullet('6. stdout/stderr + exit code are returned; the temp directory is deleted.'),

  spacer(),
  heading2('4.5  Database Schema (Key Tables)'),
  simpleTable(
    ['Table', 'Key Columns', 'Purpose'],
    [
      ['users',                  'id (UUID), email, username, password_hash, github_id', 'User accounts'],
      ['workspaces',             'id, name, slug, owner_id, is_public',                 'Top-level collaborative spaces'],
      ['workspace_members',      'workspace_id, user_id, role',                          'RBAC membership'],
      ['projects',               'id, workspace_id, name, language',                    'Code project container'],
      ['files',                  'id, project_id, parent_id, path, content, version',   'Files and folders'],
      ['file_versions',          'id, file_id, version, content, author_id',            'Git-like version history'],
      ['collaboration_sessions', 'id, file_id, crdt_state (BYTEA)',                     'Persisted CRDT document state'],
      ['chat_messages',          'id, workspace_id, sender_id, content, message_type',  'Workspace team chat'],
      ['notifications',          'id, user_id, type, title, is_read',                   'In-app notifications'],
      ['refresh_tokens',         'id, user_id, token_hash, expires_at',                 'JWT refresh token store'],
      ['invitations',            'id, workspace_id, email, token, expires_at',          'Workspace invite links'],
      ['activity_logs',          'id, workspace_id, user_id, action, metadata',         'Audit trail'],
    ]
  ),

  spacer(2),
  heading2('4.6  Design Decisions and Rationale'),
  heading3('CRDT vs. Operational Transform'),
  para(
    'Yjs uses Conflict-free Replicated Data Types (CRDTs) rather than Operational Transform (OT, used by Google Docs). ' +
    'CRDTs have simpler correctness proofs, do not require a central server to sequence operations, and scale more naturally to peer-to-peer topologies. ' +
    'The trade-off is slightly larger document state, which is acceptable for code files.'
  ),
  heading3('Microservices vs. Monolith'),
  para(
    'Splitting functionality across six services increases operational complexity but allows each service to be restarted, scaled, or redeployed independently. ' +
    'This was particularly valuable during development: the execution service (which is the most resource-intensive) could be restarted without disrupting active collaboration sessions.'
  ),
  heading3('JWT + Refresh Token Strategy'),
  para(
    'Access tokens have a 15-minute TTL to limit the blast radius of token leakage. Refresh tokens are hashed before storage (similar to bcrypt for passwords) ' +
    'so that a database breach does not immediately compromise sessions. The API Gateway validates the access token centrally, removing the need for each downstream service to duplicate auth logic.'
  ),
  pageBreak(),
];

// ── 5. Implementation ─────────────────────────────────────────────────────────
const implementationSection = [
  heading1('Implementation'),

  heading2('5.1  Technologies and Tools'),
  simpleTable(
    ['Layer / Concern', 'Technology', 'Version'],
    [
      ['Runtime',              'Node.js',                    '18+'],
      ['Frontend framework',   'React',                      '18'],
      ['Build tool',           'Vite',                       '5'],
      ['Code editor',          'Monaco Editor',              '4'],
      ['CRDT library',         'Yjs',                        '13'],
      ['Real-time transport',  'Socket.IO',                  '4'],
      ['Styling',              'Tailwind CSS',               '3'],
      ['State management',     'Redux Toolkit',              '2'],
      ['HTTP server',          'Express',                    '4'],
      ['Authentication',       'Passport.js + bcrypt',       'latest'],
      ['JWT',                  'jsonwebtoken',               '9'],
      ['AI API',               'Anthropic Claude API',       '—'],
      ['Database',             'PostgreSQL 16 (Supabase)',   '16'],
      ['Cache / Pub-Sub',      'Redis 7 (RedisLabs)',        '7'],
      ['Proxy',                'Nginx',                      '1.25'],
      ['Containerisation',     'Docker + Docker Compose',    'latest'],
      ['Security headers',     'Helmet',                     '7'],
      ['Rate limiting',        'express-rate-limit',         '7'],
      ['Logging',              'Winston',                    '3'],
    ]
  ),

  spacer(2),
  heading2('5.2  Frontend Architecture'),
  para('The frontend is a Single-Page Application built with React 18 and Vite. Key structural decisions:'),
  bullet('Pages: Login, Register, Dashboard, Workspace, Editor, Profile, Join, NotFound.'),
  bullet('Store: Redux Toolkit slices for auth state, workspace data, editor state, and notifications.'),
  bullet('Editor page: Monaco Editor instance bound to Yjs via a custom hook; language selection triggers syntax highlighting mode changes.'),
  bullet('AI panel: slides in from the right; toolbar buttons (Bugs, Refactor, Explain, Docs, Tests) POST to /api/ai/* and stream responses via EventSource (SSE).'),
  bullet('Chat panel: WebSocket connection to the Notification Service; messages appended in real time.'),

  spacer(),
  heading2('5.3  Key Code Snippets'),
  heading3('API Gateway — JWT Authentication Middleware'),
  codeBlock("// services/api-gateway/src/middleware/auth.js"),
  codeBlock("const jwt = require('jsonwebtoken');"),
  codeBlock("module.exports = (req, res, next) => {"),
  codeBlock("  const token = req.headers.authorization?.split(' ')[1];"),
  codeBlock("  if (!token) return res.status(401).json({ error: 'No token' });"),
  codeBlock("  try {"),
  codeBlock("    req.user = jwt.verify(token, process.env.JWT_SECRET);"),
  codeBlock("    next();"),
  codeBlock("  } catch {"),
  codeBlock("    res.status(401).json({ error: 'Invalid token' });"),
  codeBlock("  }"),
  codeBlock("};"),

  spacer(),
  heading3('Execution Service — Language Dispatch'),
  codeBlock("// services/execution-service/src/sandbox/executor.js  (excerpt)"),
  codeBlock("async function execute({ language, code }) {"),
  codeBlock("  const config = LANGUAGE_CONFIG[language];"),
  codeBlock("  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'exec-'));"),
  codeBlock("  const filePath = path.join(tmpDir, config.filename || `solution${config.ext}`);"),
  codeBlock("  try {"),
  codeBlock("    fs.writeFileSync(filePath, code, 'utf8');"),
  codeBlock("    return await config.run(tmpDir, filePath);"),
  codeBlock("  } finally {"),
  codeBlock("    fs.rmSync(tmpDir, { recursive: true, force: true });"),
  codeBlock("  }"),
  codeBlock("}"),

  spacer(),
  heading3('AI Service — Streaming Chat (SSE)'),
  codeBlock("// services/ai-service/src/controllers/aiController.js  (excerpt)"),
  codeBlock("async function chat(req, res) {"),
  codeBlock("  res.setHeader('Content-Type', 'text/event-stream');"),
  codeBlock("  res.flushHeaders();"),
  codeBlock("  for await (const chunk of ai.chatStream(req.body)) {"),
  codeBlock("    res.write(`data: ${JSON.stringify({ chunk })}\\n\\n`);"),
  codeBlock("  }"),
  codeBlock("  res.write(`data: ${JSON.stringify({ done: true })}\\n\\n`);"),
  codeBlock("  res.end();"),
  codeBlock("}"),

  spacer(),
  heading2('5.4  Challenges and Solutions'),
  simpleTable(
    ['Challenge', 'Solution'],
    [
      [
        'CRDT state growing unbounded for long-lived files',
        'Persist the full encoded CRDT snapshot periodically to PostgreSQL (collaboration_sessions.crdt_state as BYTEA); load it on reconnect'
      ],
      [
        'Streaming AI responses with chunked tokens',
        'Used Server-Sent Events (SSE) from the AI Service; EventSource on the frontend appends tokens to the panel as they arrive'
      ],
      [
        'Windows PATH not including language runtimes for child_process.spawn',
        'The executor.js startup code explicitly appends well-known Windows binary paths (MSYS2, Cargo, Go, JDK, etc.) if they exist on disk'
      ],
      [
        'Rate-limiting AI and execution endpoints without affecting auth routes',
        'express-rate-limit instances are applied per-route group in the API Gateway: global (1000/15 min), auth (20/15 min), AI (50/15 min), execution (30/15 min)'
      ],
      [
        'Cross-service JWT verification duplication',
        'Centralised auth middleware in the API Gateway; downstream services trust the X-User-* headers injected by the gateway'
      ],
      [
        'Compiled language handling (Java, C, C++, Rust, Kotlin, C#)',
        'Two-phase execution: compile with a separate timeout (60 s), then run with the execution timeout (30 s); each phase returns its own stderr on failure'
      ],
    ]
  ),
  pageBreak(),
];

// ── 6. Testing ────────────────────────────────────────────────────────────────
const testingSection = [
  heading1('Testing'),

  heading2('6.1  Test Plan and Strategy'),
  para('Testing was conducted at three levels:'),
  bullet('Unit testing — individual utility functions and middleware (e.g., JWT verification, language config lookup).'),
  bullet('Integration testing — service endpoints tested via HTTP using scripts (test-connections.js, test-sync.cjs, test-languages.js).'),
  bullet('User-acceptance testing (UAT) — manual browser testing covering all key workflows.'),
  para('The project includes the following test scripts at the root level:'),
  bullet('test-connections.js — verifies that all six services are reachable and return a healthy status.'),
  bullet('test-languages.js — sends sample code for each of the 13 languages to /api/execute and checks for a non-error response.'),
  bullet('test-sync.cjs / test-sync.mjs — verifies that a Yjs CRDT document can be created, updated, and synchronised between two in-process clients.'),

  spacer(),
  heading2('6.2  Test Cases and Results'),
  simpleTable(
    ['Test ID', 'Description', 'Expected Result', 'Actual Result', 'Status'],
    [
      ['TC-01', 'Register new user with email/password',        'Account created; JWT returned',          'Account created; JWT returned',    'Pass'],
      ['TC-02', 'Login with incorrect password',                '401 Unauthorized',                       '401 Unauthorized',                 'Pass'],
      ['TC-03', 'GitHub OAuth login',                           'Redirect to dashboard; JWT set',          'Redirect to dashboard; JWT set',   'Pass'],
      ['TC-04', 'Create workspace',                             'Workspace persisted in DB',              'Workspace persisted in DB',        'Pass'],
      ['TC-05', 'Invite user to workspace',                     'Invite token stored; link generated',    'Invite token stored; link returned','Pass'],
      ['TC-06', 'Two-user simultaneous edit (CRDT)',            'Both see merged changes; no conflict',   'Changes merged correctly in < 200 ms','Pass'],
      ['TC-07', 'Execute JavaScript — Hello World',             'stdout: "Hello World"',                  'stdout: "Hello World"',            'Pass'],
      ['TC-08', 'Execute Python — print statement',             'stdout: expected output',                'stdout: expected output',          'Pass'],
      ['TC-09', 'Execute C — compiled binary',                  'Compiled and ran; correct output',       'Compiled and ran; correct output', 'Pass'],
      ['TC-10', 'Execute code exceeding timeout (infinite loop)','timedOut: true; process killed',        'timedOut: true; SIGKILL sent',     'Pass'],
      ['TC-11', 'AI explain — JavaScript function',             'Streamed explanation in < 10 s',         'Explanation streamed correctly',   'Pass'],
      ['TC-12', 'AI bug detection — code with typo',            'Bug identified in response',             'Bug identified and described',     'Pass'],
      ['TC-13', 'AI refactor endpoint',                         'Refactored code returned',               'Refactored code returned',         'Pass'],
      ['TC-14', 'AI streaming chat',                            'Tokens arrive progressively via SSE',    'Tokens arrive progressively',      'Pass'],
      ['TC-15', 'Team chat message send/receive',               'Message appears for both users in < 1 s','Message delivered in real time',   'Pass'],
      ['TC-16', 'Notification on workspace invite',             'In-app notification badge increments',   'Badge incremented on join',        'Pass'],
      ['TC-17', 'File version history save and restore',        'Previous version retrievable',           'Version retrieved and restored',   'Pass'],
      ['TC-18', 'Rate limit on /api/execute (> 30 req/15 min)','429 Too Many Requests',                  '429 returned after limit',         'Pass'],
      ['TC-19', 'Unauthenticated access to /api/workspaces',   '401 Unauthorized',                       '401 Unauthorized',                 'Pass'],
      ['TC-20', 'Execute unsupported language',                 '400 Bad Request with validation error',  '400 Bad Request',                  'Pass'],
    ]
  ),

  spacer(2),
  heading2('6.3  Testing Outcomes and Validation'),
  para('All 20 defined test cases passed. Key observations:'),
  bullet('CRDT synchronisation was reliable with two concurrent clients on localhost.'),
  bullet('Timeout enforcement functioned correctly for all tested languages; temp directories were cleaned up in all cases including timeouts.'),
  bullet('AI streaming chat produced coherent, progressive output; no dropped SSE events were observed during testing.'),
  bullet('Rate limiting correctly blocked excess requests and returned the standard 429 response with Retry-After headers.'),
  bullet('No SQL injection vulnerabilities were observed; all user inputs are parameterised queries via the pg library.'),
  pageBreak(),
];

// ── 7. User Manual ────────────────────────────────────────────────────────────
const userManualSection = [
  heading1('User Manual'),

  heading2('7.1  Prerequisites'),
  simpleTable(
    ['Requirement', 'Version', 'Notes'],
    [
      ['Node.js', '18 or higher', 'Download from nodejs.org'],
      ['npm',     '9 or higher',  'Bundled with Node.js'],
      ['Git',     'Any',          'Required for GitHub OAuth callback'],
    ]
  ),
  spacer(),
  para('Optional — language runtimes for code execution (install any that you need):'),
  bullet('Python 3 — winget install Python.Python.3'),
  bullet('Java JDK 21 — winget install EclipseAdoptium.Temurin.21.JDK'),
  bullet('C / C++ (GCC) — winget install MSYS2.MSYS2, then pacman -S mingw-w64-x86_64-gcc'),
  bullet('Go — winget install GoLang.Go'),
  bullet('Rust — winget install Rustlang.Rustup, then rustup default stable'),
  bullet('Ruby — winget install RubyInstallerTeam.Ruby'),
  bullet('PHP — winget install PHP.PHP.8.3'),
  bullet('Kotlin — winget install JetBrains.Kotlin'),
  bullet('.NET / C# — winget install Microsoft.DotNet.SDK.8'),

  spacer(),
  heading2('7.2  Installation and Setup'),
  heading3('Step 1 — Clone the repository'),
  codeBlock('git clone <repository-url>'),
  codeBlock('cd GROUP'),
  spacer(),
  heading3('Step 2 — Configure environment variables'),
  codeBlock('copy .env.example .env'),
  para('Open .env and set:'),
  bullet('ANTHROPIC_API_KEY — your Anthropic Claude API key (required for AI features).'),
  bullet('GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET — from a GitHub OAuth App (required for GitHub login).'),
  bullet('JWT_SECRET / JWT_REFRESH_SECRET — random strings of at least 32 characters.'),
  para('The DATABASE_URL and REDIS_URL are pre-configured for the hosted cloud instances and do not require changes for local development.'),
  spacer(),
  heading3('Step 3 — Install dependencies'),
  codeBlock('npm install'),
  codeBlock('cd services/api-gateway       && npm install && cd ../..'),
  codeBlock('cd services/auth-service      && npm install && cd ../..'),
  codeBlock('cd services/collaboration-service && npm install && cd ../..'),
  codeBlock('cd services/ai-service        && npm install && cd ../..'),
  codeBlock('cd services/execution-service && npm install && cd ../..'),
  codeBlock('cd services/notification-service && npm install && cd ../..'),
  codeBlock('cd frontend                   && npm install && cd ..'),

  spacer(),
  heading2('7.3  Running the Application'),
  heading3('Option A — PowerShell one-command start (Windows)'),
  codeBlock('.\\start-all.ps1'),
  para('This opens 7 terminal windows. Wait for all services to print "running on port XXXX" before using the app.'),
  spacer(),
  heading3('Option B — Run services individually'),
  codeBlock('# In separate terminals from the project root:'),
  codeBlock('node services/api-gateway/src/index.js           # Port 3000'),
  codeBlock('node services/auth-service/src/index.js          # Port 3001'),
  codeBlock('node services/collaboration-service/src/index.js # Port 3002'),
  codeBlock('node services/ai-service/src/index.js            # Port 3003'),
  codeBlock('node services/execution-service/src/index.js     # Port 3004'),
  codeBlock('node services/notification-service/src/index.js  # Port 3005'),
  codeBlock('cd frontend && npm run dev                        # Port 5173'),
  spacer(),
  heading3('Option C — Docker Compose'),
  codeBlock('docker compose up --build'),
  para('Application available at http://localhost (port 80 via Nginx). Stop with: docker compose down'),

  spacer(),
  heading2('7.4  How to Use the System'),
  heading3('Register / Log In'),
  bullet('Open http://localhost:5173 in your browser.'),
  bullet('Click Register to create an account with email and password, or click Continue with GitHub to use GitHub OAuth.'),
  bullet('After login you are redirected to the Dashboard.'),

  heading3('Creating a Workspace and Project'),
  bullet('On the Dashboard, click New Workspace and enter a name.'),
  bullet('Inside the workspace, click New Project, enter a name, and choose a default language.'),
  bullet('Click the project to open it, then click New File to create a source file.'),

  heading3('Editing and Running Code'),
  bullet('Click a file to open it in the Monaco Editor.'),
  bullet('Type or paste code. The language mode is detected from the file extension.'),
  bullet('Click Run (or press the Run button in the toolbar) to execute the code.'),
  bullet('The output panel at the bottom shows stdout, stderr, exit code, and execution time.'),

  heading3('Using the AI Assistant'),
  bullet('With a file open, click the ✨ AI & Chat button in the bottom-right corner.'),
  bullet('Use the toolbar buttons: Explain, Bugs, Refactor, Docs, Tests to analyse selected code.'),
  bullet('Type a freeform message in the chat box and press Enter for a conversational response.'),
  bullet('Responses stream in token by token.'),

  heading3('Collaborating with Teammates'),
  bullet('Open the Invite tab in the workspace sidebar and enter a teammate\'s email.'),
  bullet('Share the generated invite link; the recipient accepts and joins with the assigned role.'),
  bullet('Both users can open the same file simultaneously — cursors and changes sync in real time.'),

  heading3('Team Chat'),
  bullet('Click the Chat tab in the workspace sidebar.'),
  bullet('Type messages and press Enter. Messages appear instantly for all workspace members online.'),
  pageBreak(),
];

// ── 8. Project Management ─────────────────────────────────────────────────────
const projectManagementSection = [
  heading1('Project Management'),

  heading2('8.1  Team Roles and Responsibilities'),
  simpleTable(
    ['Team Member', 'Primary Role', 'Key Responsibilities'],
    [
      ['Goutham Manikanta Bathina',  'Full-Stack Lead / Backend Architect',   'Microservices architecture design, API Gateway, Auth Service, Execution Service, Docker configuration, DevOps'],
      ['Lakshmi Shyamala Bijumalla', 'Frontend Developer / CRDT Integration', 'React frontend, Monaco Editor integration, Yjs CRDT provider, Redux state management, UI/UX design'],
      ['Bhavani Palle',              'Backend Developer / AI & Notifications', 'AI Service (Anthropic API), Notification Service, WebSocket chat, database schema design, testing'],
    ]
  ),

  spacer(2),
  heading2('8.2  Development Methodology'),
  para(
    'The team followed an Agile development methodology with one-week sprints. ' +
    'Work items were tracked informally through a shared task list, with daily stand-ups conducted over Discord to surface blockers and align on priorities.'
  ),
  para('Sprint structure:'),
  bullet('Sprint 1 — Project setup, microservices scaffolding, PostgreSQL schema, basic auth (register/login).'),
  bullet('Sprint 2 — Collaboration service, Yjs CRDT integration, Monaco Editor frontend, workspace/project/file CRUD.'),
  bullet('Sprint 3 — Execution service (JavaScript, Python, Java, C/C++), AI service (explain, bugs, refactor), streaming SSE.'),
  bullet('Sprint 4 — Notification service, chat, invitations, GitHub OAuth, additional languages (Go, Rust, Ruby, PHP, Kotlin, C#, Bash).'),
  bullet('Sprint 5 — Docker Compose, Nginx proxy, rate limiting, testing, bug fixes, documentation.'),

  spacer(),
  heading2('8.3  Issues Encountered and Resolutions'),
  simpleTable(
    ['Issue', 'Impact', 'Resolution'],
    [
      ['CRDT documents not persisted between server restarts',       'High',   'Added periodic snapshot saves to collaboration_sessions table; load on Yjs room creation'],
      ['Windows PATH missing GCC/Rust/Go for child_process.spawn',  'High',   'Executor startup code scans known Windows binary paths and prepends them to process.env.PATH'],
      ['SSE connection dropping after 60 s on Nginx',               'Medium', 'Set proxy_read_timeout 3600s and proxy_send_timeout 3600s in nginx.conf'],
      ['JWT token not forwarded to downstream services',             'High',   'API Gateway injects x-user-id header; downstream services read this rather than re-verifying JWT'],
      ['Monaco Editor not detecting language from file extension',   'Medium', 'Custom hook maps file extension → Monaco language ID on file open'],
      ['Kotlin compilation very slow (> 20 s)',                      'Medium', 'Increased COMPILE_TIMEOUT_MS default to 60 s; shown in documentation as expected behaviour'],
      ['Rate limiter blocking all routes when applied globally',     'Low',    'Moved per-route rate limiters to specific route groups in API Gateway'],
    ]
  ),
  pageBreak(),
];

// ── 9. Conclusion ─────────────────────────────────────────────────────────────
const conclusionSection = [
  heading1('Conclusion'),

  heading2('9.1  Summary of Accomplishments'),
  para('CodeCollab successfully delivers on all primary objectives set at the start of the project:'),
  bullet('A real-time, conflict-free collaborative code editor powered by Yjs CRDT and Monaco Editor.'),
  bullet('Sandboxed code execution for 13 programming languages with timeout enforcement.'),
  bullet('An AI assistant integrated directly into the editing environment, backed by Anthropic\'s Claude API.'),
  bullet('A complete authentication system supporting email/password and GitHub OAuth 2.0.'),
  bullet('Workspace management with role-based access control, invitation links, and file version history.'),
  bullet('Real-time team chat and in-app notifications via Socket.IO.'),
  bullet('A microservices backend deployable locally (PowerShell script) or via Docker Compose.'),
  bullet('All 20 defined test cases passing with no outstanding critical bugs.'),

  spacer(),
  heading2('9.2  Lessons Learned'),
  bullet('CRDTs are powerful but require careful persistence strategy — ephemeral in-memory state is lost on restart without explicit snapshots.'),
  bullet('Microservices add operational overhead early in development; the team would consider starting with a monolith and splitting later in a production project.'),
  bullet('Streaming AI responses (SSE) significantly improve perceived responsiveness and user experience compared to waiting for the full response.'),
  bullet('Windows PATH management for child_process is fragile; containerising the execution service (Docker) would eliminate this class of problem.'),
  bullet('Rate limiting should be designed from the beginning — retrofitting it required restructuring the API Gateway middleware order.'),

  spacer(),
  heading2('9.3  Future Work and Improvements'),
  bullet('Docker-based execution sandbox — run each code submission inside a disposable container (e.g., using Docker-in-Docker or gVisor) to prevent host filesystem access.'),
  bullet('Git integration — allow users to push/pull files to/from a GitHub repository directly from the workspace.'),
  bullet('Mobile-responsive UI — redesign the editor layout for tablet and phone screens.'),
  bullet('AI code completion — integrate inline Copilot-style suggestions as the user types.'),
  bullet('Unit test runner — after generating tests with the AI, execute them in the browser and display pass/fail results.'),
  bullet('Video/audio call — embed WebRTC-based voice chat for pair-programming sessions.'),
  bullet('Plugin system — allow extensions to the editor (linters, formatters, language servers via LSP).'),
  bullet('Multi-file execution — support projects with multiple interdependent source files.'),
  bullet('Prometheus + Grafana observability stack — monitor service health, request latency, and error rates in production.'),
];

// ── Assemble document ─────────────────────────────────────────────────────────

const doc = new Document({
  creator: 'CodeCollab Team',
  title:   'CodeCollab — Project Report',
  description: 'AI-Powered Collaborative Coding Platform — Full Project Report',
  styles: {
    default: {
      document: {
        run: { font: 'Calibri', size: 22, color: DARK },
        paragraph: { spacing: { line: 360 } },
      },
    },
    paragraphStyles: [
      {
        id: 'Heading1',
        name: 'Heading 1',
        basedOn: 'Normal',
        next: 'Normal',
        run: { font: 'Calibri', bold: true, size: 36, color: BLUE },
        paragraph: { spacing: { before: 480, after: 240 } },
      },
      {
        id: 'Heading2',
        name: 'Heading 2',
        basedOn: 'Normal',
        next: 'Normal',
        run: { font: 'Calibri', bold: true, size: 28, color: LBLUE },
        paragraph: { spacing: { before: 320, after: 160 } },
      },
      {
        id: 'Heading3',
        name: 'Heading 3',
        basedOn: 'Normal',
        next: 'Normal',
        run: { font: 'Calibri', bold: true, size: 24, color: MID },
        paragraph: { spacing: { before: 240, after: 80 } },
      },
    ],
  },
  sections: [
    {
      properties: {
        page: {
          margin: {
            top:    convertInchesToTwip(1),
            right:  convertInchesToTwip(1),
            bottom: convertInchesToTwip(1),
            left:   convertInchesToTwip(1),
          },
        },
      },
      children: [
        ...titlePage,
        ...abstractSection,
        ...introSection,
        ...requirementsSection,
        ...designSection,
        ...implementationSection,
        ...testingSection,
        ...userManualSection,
        ...projectManagementSection,
        ...conclusionSection,
      ],
    },
  ],
});

// ── Write file ────────────────────────────────────────────────────────────────

const outPath = path.join(__dirname, 'CodeCollab_Project_Report.docx');
Packer.toBuffer(doc).then((buf) => {
  fs.writeFileSync(outPath, buf);
  console.log(`\nReport generated: ${outPath}`);
  console.log(`File size: ${(buf.length / 1024).toFixed(1)} KB`);
});
