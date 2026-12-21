# client_quasar_ai_seo — start here

@AGENTS.md

Before doing anything in this project, read:
1. **`docs/PROJECT_MEMORY.md`** — the full project memory: what this is, the history of every session, design rules, database design, rules for agents, and open next steps.
2. **`docs/SERVER_PRIVATE.md`** (only on the owner's PC, git-ignored) — server and database access details, without passwords.

Short version:
- QuasarAISEO client portal. Next.js 16.5.3 (App Router, Webpack + SWC wasm fallback on this Windows machine), React 19, Redux Toolkit, Chart.js, plain CSS copied 1:1 from the original prototype. Dutch + English.
- Frontend works with local data (`data/snapshot.json`). PostgreSQL database `client_quasar_ai_seo` exists on the owner's VPS with the schema in `db/schema.sql`, still empty. No backend/login yet.
- Never put passwords or connection strings in chat, code, commits or docs. The GitHub repo is public. Don't commit or push unless asked.
- The owner wants work done directly with short explanations.
- At the end of a work session, update `docs/PROJECT_MEMORY.md` (§6 history, §10 next steps).
