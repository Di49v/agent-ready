# AgentReady — Teammate Setup Guide

Welcome to the **AgentReady** monorepo! This guide gets you running locally in under 5 minutes—whether you are working purely on the **Frontend / Docs** or on the **Full-Stack / Python Backend**.

---

## Which Setup Path Should You Follow?

* **Working on UI, Playground, Dashboard, Landing/Pricing, or Docs?**  
  $\rightarrow$ Follow **Path A (Frontend-Only Mode)**. You do **not** need Python, `uv`, Docker, or any API keys.
* **Working on the Runtime SDK, Mock Store, Control Plane, Agent, or Test Kit?**  
  $\rightarrow$ Follow **Path B (Full-Stack Mode)**.

---

## Path A: Frontend & Docs Only (Fastest — 2 Minutes)

### 1. Prerequisites
* **Node.js** `v20+` (`node -v`)
* **pnpm** (`pnpm -v` — if missing, install via `npm install -g pnpm`)

### 2. Clone & Install
```bash
git clone <YOUR_REPO_URL>
cd agentready

# Copy the frontend environment template
cp apps/web/.env.local.example apps/web/.env.local

# Install all frontend dependencies from the repo root
pnpm install
```

### 3. Start the Dev Server
```bash
pnpm dev:web
```
Open **`http://localhost:3000`**.

You should see an amber **`Mock Fixture Mode`** badge in the top-right navbar. Because `NEXT_PUBLIC_USE_MOCKS=true` is set by default in `.env.local`, all 4 routes (`/`, `/playground`, `/dashboard`, `/docs`) run completely standalone using frozen JSON fixtures in `apps/web/src/lib/mocks/`.

---

## Path B: Full-Stack Mode (Python Backend + Frontend)

### 1. Additional Prerequisites
* **Python 3.12+**
* **`uv`** (Python package & workspace manager — install via `curl -LsSf https://astral.sh/uv/install.sh | sh`)
* **Docker** (for PostgreSQL)

### 2. Environment & Dependency Sync
Run from the repo root (`agentready/`):
```bash
cp .env.example .env
cp apps/web/.env.local.example apps/web/.env.local

# Install all Python packages into one shared root .venv
uv sync --all-packages

# Install frontend dependencies
pnpm install
```

### 3. Run Services Locally
```bash
# 1. Start PostgreSQL (when docker-compose.yml is active)
docker compose up -d

# 2. Run backend services in separate terminals
uv run --package agentready-mock-store uvicorn agentready_mock_store.main:app --reload --port 8000/store
uv run --package agentready-control-plane uvicorn agentready_control_plane.main:app --reload --port 8000/control-plane
uv run --package agentready-agent-service uvicorn agentready_agent_service.main:app --reload --port 8000/agent

# 3. Run frontend
pnpm dev:web
```
*(To connect the frontend to your live FastAPI servers instead of mocks, set `NEXT_PUBLIC_USE_MOCKS=false` in `apps/web/.env.local`.)*

---

## Folder Ownership (Zero-Conflict Rules)

To avoid merge conflicts, **only edit files inside your assigned folders**:

| Track | Assigned Folders | Focus |
| :--- | :--- | :--- |
| **Core Lead (Backend & Contracts)** | `packages/*`, `apps/{mock-store,control-plane,agent-service}`, `apps/web/src/lib/{contracts,api}/` | Schemas, Runtime SDK, Test Kit CLI, FastAPI services, API wiring |
| **Teammate 1 (Landing, Docs & Catalog)** | `apps/web/src/features/{marketing,docs}/`, `apps/web/src/lib/mocks/catalog.ts`, `docs/` | Landing page, INR Pricing UI, Docs content, Mock store products & prompt traps |
| **Teammate 2 (Playground & Dashboard UI)** | `apps/web/src/features/{playground,dashboard}/`, `apps/web/src/components/ui/` | 3-Pane Playground polish, Control Plane Dashboard views, theme & animations |

### Important Rules
1. **Never edit `apps/web/src/lib/contracts/agentready.ts` unilaterally.** Those TypeScript interfaces mirror the Python Pydantic models in `packages/schema`. If you need a new field, ping the Core Lead so both stay in sync.
2. **Never commit `.env` or `.env.local` files.** They are gitignored—never force-add them or paste real API keys into code.
3. **Never run `npm install` or `yarn` inside `apps/web`.** Always use `pnpm` from the repo root (e.g., `pnpm --filter web add <package-name>`).

---

## Git Workflow

1. **Always pull `main` before starting new work:**
   ```bash
   git checkout main
   git pull origin main
   ```
2. **Create a short feature branch for your task:**
   ```bash
   git checkout -b feat/docs-threat-model
   # or feat/ui-playground-polish
   ```
3. **Verify the build passes before pushing:**
   ```bash
   pnpm build:web
   pnpm lint:web
   ```
4. **Push and open a Pull Request to `main`:**
   ```bash
   git add .
   git commit -m "feat(docs): add threat model and SDK quickstart"
   git push -u origin feat/docs-threat-model
   ```

---

## Quick Troubleshooting

* **Error: `pnpm: command not found`**  
  Run `npm install -g pnpm` and restart your terminal.
* **Duplicate lockfile warning inside `apps/web/`**  
  Delete `apps/web/pnpm-lock.yaml` if it gets created, then run `pnpm install` from the root `agentready/` folder.
* **Port `3000` is already in use**  
  Run `pnpm --filter web dev -- -p 3001` to boot on `http://localhost:3001`.
* **Changes to `.env.local` aren't showing up**  
  Stop (`Ctrl+C`) and restart `pnpm dev:web`—Next.js only reads `.env.local` on startup.