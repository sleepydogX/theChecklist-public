# Architecture

## System Overview

```mermaid
flowchart TD

subgraph group_grp_frontend["Frontend"]
  node_n_frontend_app["SPA UI<br/>single-page app<br/>[index.html]"]
end

subgraph group_grp_backend["Backend API"]
  node_n_server["API server<br/>express entrypoint<br/>[server.js]"]
  node_n_auth_mw{{"Auth middleware<br/>jwt guard<br/>[auth.js]"}}
  node_n_db[("DB access<br/>postgres client<br/>[db.js]")]
  node_n_route_auth["Auth routes<br/>login bootstrap<br/>[auth.js]"]
  node_n_route_clients["Clients<br/>tenant route<br/>[clients.js]"]
  node_n_route_engagements["Engagements<br/>workflow route<br/>[engagements.js]"]
  node_n_route_profiles["Profiles<br/>target route<br/>[profiles.js]"]
  node_n_route_state["Playbook state<br/>session state<br/>[state.js]"]
  node_n_route_templates["Templates<br/>[templates.js]"]
  node_n_route_seed["Seed data<br/>bootstrap data<br/>[seed.js]"]
  node_n_route_uploads["Uploads<br/>evidence files<br/>[uploads.js]"]
end

subgraph group_grp_data["Persistence"]
  node_n_migrate_run["Migration runner<br/>startup migrator<br/>[run.js]"]
  node_n_schema_migrations["SQL migrations<br/>versioned schema<br/>[001-006.sql]"]
  node_n_schema_core[("Core schema<br/>postgres schema<br/>[001-006.sql]")]
  node_n_filesystem[("File storage<br/>uploaded images<br/>[/uploads/]")]
end

subgraph group_grp_external["External Integrations"]
  node_n_route_ai{{"AI analysis<br/>llm adapter<br/>[ai.js]"}}
  node_n_route_jupyter["Jupyter<br/>notebook adapter<br/>[jupyter.js]"]
  node_n_route_notion["Notion<br/>publishing adapter<br/>[notion.js]"]
end

node_n_frontend_app -->|"HTTP API"| node_n_server
node_n_server -->|"protects"| node_n_auth_mw
node_n_server -->|"routes"| node_n_route_auth
node_n_server -->|"routes"| node_n_route_clients
node_n_server -->|"routes"| node_n_route_engagements
node_n_server -->|"routes"| node_n_route_profiles
node_n_server -->|"routes"| node_n_route_state
node_n_server -->|"routes"| node_n_route_templates
node_n_server -->|"routes"| node_n_route_seed
node_n_server -->|"routes"| node_n_route_uploads
node_n_server -->|"routes"| node_n_route_ai
node_n_server -->|"routes"| node_n_route_jupyter
node_n_server -->|"routes"| node_n_route_notion
node_n_route_auth -->|"reads/writes"| node_n_db
node_n_route_clients -->|"reads/writes"| node_n_db
node_n_route_engagements -->|"reads/writes"| node_n_db
node_n_route_profiles -->|"reads/writes"| node_n_db
node_n_route_state -->|"reads/writes"| node_n_db
node_n_route_templates -->|"reads/writes"| node_n_db
node_n_route_seed -->|"initializes"| node_n_db
node_n_route_uploads -->|"saves files"| node_n_filesystem
node_n_route_ai -->|"reads/writes"| node_n_db
node_n_route_jupyter -->|"reads"| node_n_db
node_n_route_notion -->|"reads"| node_n_db
node_n_migrate_run -->|"applies"| node_n_schema_migrations
node_n_schema_migrations -->|"defines"| node_n_schema_core
node_n_migrate_run -->|"prepares"| node_n_db
node_n_db -->|"operates on"| node_n_schema_core

click node_n_frontend_app "https://github.com/sleepydogx/thechecklist-public/blob/main/frontend/index.html"
click node_n_server "https://github.com/sleepydogx/thechecklist-public/blob/main/backend/server.js"
click node_n_auth_mw "https://github.com/sleepydogx/thechecklist-public/blob/main/backend/middleware/auth.js"
click node_n_db "https://github.com/sleepydogx/thechecklist-public/blob/main/backend/db.js"
click node_n_route_auth "https://github.com/sleepydogx/thechecklist-public/blob/main/backend/routes/auth.js"
click node_n_route_clients "https://github.com/sleepydogx/thechecklist-public/blob/main/backend/routes/clients.js"
click node_n_route_engagements "https://github.com/sleepydogx/thechecklist-public/blob/main/backend/routes/engagements.js"
click node_n_route_profiles "https://github.com/sleepydogx/thechecklist-public/blob/main/backend/routes/profiles.js"
click node_n_route_state "https://github.com/sleepydogx/thechecklist-public/blob/main/backend/routes/state.js"
click node_n_route_templates "https://github.com/sleepydogx/thechecklist-public/blob/main/backend/routes/templates.js"
click node_n_route_seed "https://github.com/sleepydogx/thechecklist-public/blob/main/backend/routes/seed.js"
click node_n_route_uploads "https://github.com/sleepydogx/thechecklist-public/blob/main/backend/routes/uploads.js"
click node_n_route_ai "https://github.com/sleepydogx/thechecklist-public/blob/main/backend/routes/ai.js"
click node_n_route_jupyter "https://github.com/sleepydogx/thechecklist-public/blob/main/backend/routes/jupyter.js"
click node_n_route_notion "https://github.com/sleepydogx/thechecklist-public/blob/main/backend/routes/notion.js"
click node_n_migrate_run "https://github.com/sleepydogx/thechecklist-public/blob/main/backend/migrations/run.js"
click node_n_schema_migrations "https://github.com/sleepydogx/thechecklist-public/blob/main/backend/migrations/001_initial.sql"
click node_n_schema_core "https://github.com/sleepydogx/thechecklist-public/blob/main/backend/migrations/001_initial.sql"

classDef toneBlue fill:#dbeafe,stroke:#2563eb,stroke-width:1.5px,color:#172554
classDef toneAmber fill:#fef3c7,stroke:#d97706,stroke-width:1.5px,color:#78350f
classDef toneMint fill:#dcfce7,stroke:#16a34a,stroke-width:1.5px,color:#14532d
classDef toneRose fill:#ffe4e6,stroke:#e11d48,stroke-width:1.5px,color:#881337
class node_n_frontend_app toneBlue
class node_n_server,node_n_auth_mw,node_n_db,node_n_route_auth,node_n_route_clients,node_n_route_engagements,node_n_route_profiles,node_n_route_state,node_n_route_templates,node_n_route_seed,node_n_route_uploads toneAmber
class node_n_migrate_run,node_n_schema_migrations,node_n_schema_core,node_n_filesystem toneMint
class node_n_route_ai,node_n_route_jupyter,node_n_route_notion toneRose
```

## Corrections from original diagram

1. **Uploads → Filesystem** (not DB) — `uploads.js` writes files to disk, not to the database. Image URLs are tracked in `playbook_state.images` via `state.js`
2. **AI → DB directly** (not via state route) — `ai.js` reads `user_settings` from the database directly, not through the state route
3. **Migrations** — Referenced as `001-006.sql` since there are 6 migration files, not just `001_initial.sql`
4. **Filesystem node added** — Represents the `/uploads/` directory where screenshots are stored

## Data Flow

```
User → Frontend (SPA) → Express API → JWT Auth → Route Handler → PostgreSQL
                                                              → Filesystem (uploads)
                                                              → OpenRouter/Ollama (AI)
                                                              → Notion API (export)
```

## Database Tables

| Table | Purpose |
|-------|---------|
| `users` | Authentication accounts |
| `clients` | Pentest clients/organizations |
| `engagements` | Specific pentest engagements per client |
| `target_profiles` | AD domains to test per engagement |
| `playbook_state` | Checkboxes, results, notes, findings, images per profile |
| `shared_variables` | Variables shared across profiles in an engagement |
| `user_settings` | Theme, AI config, Notion config per user |
| `playbook_templates` | System + custom playbook templates |
| `engagement_playbooks` | Playbook instances assigned to profiles |
| `migrations` | Migration tracking |
