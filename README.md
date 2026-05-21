# CodeCollab — AI-Powered Collaborative Coding Platform

A full-stack, real-time collaborative coding platform with an integrated AI assistant, sandboxed multi-language code execution, and a microservices backend.

---

## Features

- **Real-time collaboration** — multiple users edit the same file simultaneously using Yjs CRDT (conflict-free replicated data types)
- **Code execution** — runs code in 13 languages: JavaScript, TypeScript, Python, Java, C, C++, Go, Rust, Ruby, PHP, Kotlin, C#, Bash
- **AI assistant** — code explanation, bug detection, refactoring, documentation generation, test generation, and a streaming chat powered by Claude (Anthropic)
- **Workspace management** — workspaces → projects → files hierarchy with version history
- **Team chat** — per-workspace real-time messaging
- **GitHub OAuth** — sign in with GitHub or email/password
- **Notifications** — real-time in-app notifications

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, Monaco Editor, Redux Toolkit, Tailwind CSS |
| Real-time | Socket.IO, Yjs CRDT |
| API Gateway | Express, JWT authentication, http-proxy-middleware |
| Auth | Passport.js, bcrypt, GitHub OAuth 2.0 |
| Collaboration | Socket.IO, Yjs, Redis Pub/Sub |
| AI | Anthropic Claude API, Server-Sent Events streaming |
| Execution | Node.js child_process, sandboxed per-language runtimes |
| Notification | Socket.IO, PostgreSQL |
| Database | PostgreSQL 16 (Supabase), Redis 7 (RedisLabs) |
| Proxy | Nginx |

---

## Project Structure

```
GROUP/
├── frontend/                  # React + Vite client
├── services/
│   ├── api-gateway/           # Port 3000 — JWT auth + routing
│   ├── auth-service/          # Port 3001 — login, register, OAuth
│   ├── collaboration-service/ # Port 3002 — files, projects, CRDT editing
│   ├── ai-service/            # Port 3003 — Claude AI integration
│   ├── execution-service/     # Port 3004 — code execution
│   └── notification-service/  # Port 3005 — chat + notifications
├── infrastructure/
│   └── nginx/                 # Reverse proxy config
├── database/
│   └── migrations/            # PostgreSQL schema
├── .env                       # Environment variables (see setup below)
├── .env.example               # Template
└── start-all.ps1              # One-command startup script (Windows)
```

---

## Prerequisites

| Requirement | Version | Notes |
|---|---|---|
| Node.js | 18 or higher | [nodejs.org](https://nodejs.org) |
| npm | 9 or higher | Comes with Node.js |
| Git | any | [git-scm.com](https://git-scm.com) |

> **Database**: PostgreSQL and Redis are hosted in the cloud (Supabase + RedisLabs). No local database installation is required — credentials are already in the `.env` file.

### Language Runtimes (for code execution)

The execution service uses locally-installed runtimes. Install any languages you want to support:

| Language | Windows (winget) |
|---|---|
| Python | `winget install Python.Python.3` |
| Java | `winget install EclipseAdoptium.Temurin.21.JDK` |
| C / C++ | `winget install MSYS2.MSYS2` then `pacman -S mingw-w64-x86_64-gcc` |
| Go | `winget install GoLang.Go` |
| Rust | `winget install Rustlang.Rustup` then `rustup default stable` |
| Ruby | `winget install RubyInstallerTeam.Ruby` |
| PHP | `winget install PHP.PHP.8.3` |
| Kotlin | `winget install JetBrains.Kotlin` |
| .NET (C#) | `winget install Microsoft.DotNet.SDK.8` |

JavaScript, TypeScript, and Bash work automatically (Node.js and Git Bash).

---

## Setup

### 1. Clone the repository

```bash
git clone <repository-url>
cd GROUP
```

### 2. Configure environment variables

Copy the example file and fill in your credentials:

```bash
cp .env.example .env
```

Open `.env` and set the following (the database and Redis values are already configured for the hosted instances):

```env
# Required for AI features
ANTHROPIC_API_KEY=your_anthropic_api_key

# Required for GitHub OAuth login
GITHUB_CLIENT_ID=your_github_oauth_app_client_id
GITHUB_CLIENT_SECRET=your_github_oauth_app_secret
GITHUB_CALLBACK_URL=http://localhost:3000/api/auth/github/callback

# JWT secrets (change these to random strings in production)
JWT_SECRET=your_jwt_secret_at_least_32_chars
JWT_REFRESH_SECRET=your_refresh_secret_at_least_32_chars

# Frontend URLs (leave as-is for local development)
VITE_API_BASE_URL=http://localhost:3000
VITE_WS_URL=ws://localhost:3000
VITE_GITHUB_CLIENT_ID=your_github_oauth_app_client_id
```

### 3. Install dependencies

Install dependencies for all services:

```bash
# Root
npm install

# Each service
cd services/api-gateway && npm install && cd ../..
cd services/auth-service && npm install && cd ../..
cd services/collaboration-service && npm install && cd ../..
cd services/ai-service && npm install && cd ../..
cd services/execution-service && npm install && cd ../..
cd services/notification-service && npm install && cd ../..

# Frontend
cd frontend && npm install && cd ..
```

---

## Running Locally (Windows)

Use the provided PowerShell script to start all services at once:

```powershell
.\start-all.ps1
```

This opens 7 terminal windows — one per service and one for the frontend. All `.env` variables are loaded automatically.

**To start services individually:**

```powershell
# In separate terminals, from the project root:
cd services/api-gateway           && node src/index.js   # Port 3000
cd services/auth-service          && node src/index.js   # Port 3001
cd services/collaboration-service && node src/index.js   # Port 3002
cd services/ai-service            && node src/index.js   # Port 3003
cd services/execution-service     && node src/index.js   # Port 3004
cd services/notification-service  && node src/index.js   # Port 3005
cd frontend                       && npm run dev          # Port 5173
```

---

## Running with Docker

```bash
docker compose up --build
```

All services start in containers. The application will be available at `http://localhost` (port 80 via Nginx).

To stop:

```bash
docker compose down
```

---

## Accessing the Application

| URL | Description |
|---|---|
| `http://localhost:5173` | Main application (local dev) |
| `http://localhost:3000/health` | API Gateway health check |
| `http://localhost:3000/api/...` | REST API |

---

## API Overview

All API requests go through the gateway at `http://localhost:3000/api`.

| Prefix | Service | Auth Required |
|---|---|---|
| `/api/auth/*` | Authentication (login, register, OAuth) | No |
| `/api/users/*` | User profile | Yes |
| `/api/workspaces/*` | Workspace management | Yes |
| `/api/projects/*` | Project management | Yes |
| `/api/files/*` | File management + version history | Yes |
| `/api/execute` | Code execution | Yes |
| `/api/ai/*` | AI features | Yes |
| `/api/chat/*` | Workspace chat | Yes |
| `/api/notifications/*` | Notifications | Yes |

---

## Key Workflows

### Registering and logging in
1. Open `http://localhost:5173`
2. Register with email/password or click **Continue with GitHub**

### Creating and editing a file
1. Create a workspace from the Dashboard
2. Inside the workspace, go to **Files** → create a project → create a file
3. Click the file to open it in the editor
4. Click **Run** to execute the code in the selected language

### AI assistant
- Open the editor and click **✨ AI & Chat** (bottom-right)
- Type a question about the code or use the toolbar buttons: **Bugs**, **Refactor**, **Explain**, **Docs**, **Tests**

### Collaborating
- Share the workspace URL or use the **Invite** tab to send an invite link
- Multiple users can edit the same file simultaneously — changes sync in real time

---

## Supported Languages

| Language | Execution | Notes |
|---|---|---|
| JavaScript | ✅ | Node.js |
| TypeScript | ✅ | Node.js with `--experimental-strip-types` |
| Python | ✅ | Requires Python 3 installed |
| Java | ✅ | Requires JDK installed |
| C | ✅ | Requires GCC (MSYS2 on Windows) |
| C++ | ✅ | Requires G++ (MSYS2 on Windows) |
| Go | ✅ | Requires Go installed |
| Rust | ✅ | Requires Rust/Cargo installed |
| Ruby | ✅ | Requires Ruby installed |
| PHP | ✅ | Requires PHP installed |
| Kotlin | ✅ | Requires Kotlin compiler installed |
| C# | ✅ | Requires .NET SDK installed |
| Bash | ✅ | Requires Git Bash (Windows) |

---

## Environment Variables Reference

| Variable | Description |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `REDIS_URL` | Redis connection string |
| `REDIS_PASSWORD` | Redis password |
| `JWT_SECRET` | Secret for signing access tokens |
| `JWT_REFRESH_SECRET` | Secret for signing refresh tokens |
| `GITHUB_CLIENT_ID` | GitHub OAuth App client ID |
| `GITHUB_CLIENT_SECRET` | GitHub OAuth App client secret |
| `GITHUB_CALLBACK_URL` | GitHub OAuth callback URL |
| `ANTHROPIC_API_KEY` | Anthropic Claude API key |
| `VITE_API_BASE_URL` | Backend URL used by the frontend |
| `VITE_WS_URL` | WebSocket URL used by the frontend |
| `EXECUTION_TIMEOUT_MS` | Max time for code execution (default: 300000) |
| `COMPILE_TIMEOUT_MS` | Max time for compilation (default: 300000) |

---

## Troubleshooting

**Service fails to start** — Check that all `npm install` steps completed. Look at the terminal output for missing environment variables.

**Code execution fails** — Ensure the required language runtime is installed and accessible in PATH. Restart the execution service after installing a new runtime.

**AI features not working** — Verify `ANTHROPIC_API_KEY` is set correctly in `.env`.

**GitHub OAuth not working** — Ensure your GitHub OAuth App's callback URL matches `GITHUB_CALLBACK_URL` in `.env` and the app is configured at [github.com/settings/developers](https://github.com/settings/developers).

**Database connection error** — The hosted database credentials are in `.env`. If the connection fails, verify `DATABASE_URL` is correct and the Supabase project is active.
