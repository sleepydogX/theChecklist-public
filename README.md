# theChecklist — AD Internal Pentest Playbook

An interactive web-based playbook for Active Directory internal penetration testing. Covers the full lifecycle from reconnaissance through post-exploitation with real-time variable replacement, AI-assisted analysis, and comprehensive reporting.

## Features

- **9-Phase AD Playbook** — Reconnaissance, enumeration, credential attacks, relay/coercion, lateral movement, domain compromise, and post-exploitation
- **Real-Time Variables** — 12 engagement variables (domain, DC IP, credentials, etc.) with instant replacement across all commands
- **Multi-Target Support** — Multiple clients, engagements, and target profiles with independent state tracking
- **Open Canvas Editor** — Build custom playbooks with inline editing, reorder, and delete for phases and steps
- **Playbook Templates** — System templates + custom templates via fork, preview, and edit
- **AI-Assisted Analysis** — Per-section analysis via OpenRouter or Ollama with automatic finding detection and variable extraction
- **Findings System** — Track vulnerabilities per subsection with severity levels, screenshots, and summary reporting
- **Multiple Export Formats** — Markdown, HTML, JSON, Jupyter Notebook (.ipynb), Notion, and Copy All Commands
- **Jupyter Integration** — Import `.ipynb` notebooks into canvas, export any playbook as a notebook
- **Screenshots** — Ctrl+V paste on notes, results, and findings with automatic upload
- **Dark/Light Theme** — Cyber ops aesthetic with keyboard shortcuts (Ctrl+K for search)

## Quick Start

```bash
# 1. Clone the repository
git clone https://github.com/sleepydogX/theChecklist-public.git
cd theChecklist-public

# 2. Configure environment
cp .env.example .env
# Edit .env — set DB_PASSWORD and JWT_SECRET to strong values

# 3. Start
docker compose up -d

# 4. Open http://localhost:3000
# The first user to register becomes the admin
```

## Requirements

- Docker and Docker Compose
- That's it — no other dependencies needed

## Configuration

Copy `.env.example` to `.env` and set your values:

| Variable | Required | Description |
|----------|----------|-------------|
| `DB_PASSWORD` | Yes | PostgreSQL password |
| `JWT_SECRET` | Yes | JWT signing key (use a random 32+ character string) |
| `PORT` | No | Host port (default: 3000) |

## AI Integration (Optional)

theChecklist supports AI-powered analysis of command output. Configure in **Settings > AI Provider**:

- **OpenRouter** — Cloud-based, supports Claude, GPT-4, and other models. Get an API key at [openrouter.ai](https://openrouter.ai)
- **Ollama** — Self-hosted, runs models locally. Install from [ollama.ai](https://ollama.ai)

The AI analyzes your command output and suggests:
- Key findings with severity ratings
- Notes to document
- Variables to update (DC IPs, domains, etc.)
- Next steps with links to relevant playbook sections

## Usage Flow

1. **Register** — First user becomes admin
2. **Create Client** — The organization you're testing
3. **Create Engagement** — The specific pentest (e.g., "Q1 2026 Internal")
4. **Create Target Profile** — The AD domain (domain name, DC IP, FQDN)
5. **Add Playbook** — Choose "AD Internal Pentest" or "Open Canvas"
6. **Execute** — Work through phases, fill variables, paste command output, flag findings
7. **Export** — Generate reports in your preferred format

## Architecture

```
Node.js/Express + PostgreSQL + Docker

theChecklist/
  backend/
    routes/         # API endpoints (auth, clients, profiles, state, AI, exports)
    migrations/     # Database schema (auto-applied on startup)
    middleware/      # JWT authentication
    server.js       # Entry point
  frontend/
    index.html      # Complete single-page application
  docker-compose.yml
  Dockerfile
```

## Security

- All API routes require JWT authentication
- Database queries use parameterized statements (no SQL injection)
- User data ownership enforced at the database level
- Frontend escapes all user input (XSS prevention)
- Uploaded files use randomized filenames with ownership verification
- Startup warning if JWT_SECRET uses the default value

## License

MIT License — see [LICENSE](LICENSE) for details.
