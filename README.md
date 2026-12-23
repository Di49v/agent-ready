# AgentReady

Merchant-side transaction integrity, pre-launch adversarial testing, and audit visibility for AI-initiated shopping.

## The Problem
When an AI shopping agent browses a store, untrusted webpage content (product descriptions, reviews, seller metadata) can hijack its decisions via indirect prompt injection or cause budget/item drift. Standard payment gateways only verify whether a charge succeeded—not whether the checkout matched the customer's original intent or stayed in sync across retries and webhooks.

## Core Architecture
AgentReady separates untrusted LLM reasoning from deterministic checkout execution:
1. **Pre-Browsing Purchase Brief Lock:** At session entry—before the agent reads any product page—the customer's approved/signed constraints (allowed items, per-item caps, total budget, add-on rules) are locked immutably inside the merchant backend.
2. **Dual-Plane Deterministic Verification (Zero AI Guesswork):**
   - **Check 1 — Authorization Correctness:** Validates the cart and authoritative merchant quote against the locked brief; blocks unrequested add-ons and pauses (`HTTP 409`) for re-approval if real prices exceed the cap.
   - **Check 2 — Financial Correctness:** Enforces idempotency keys, deduplicates webhooks, and reconciles store orders against actual payment provider receipts (`intent_id ↔ order_id ↔ capture_id ↔ webhook_event_id`).

## Deliverables in This Monorepo
| Path | Component | Runtime | Purpose |
| :--- | :--- | :--- | :--- |
| `packages/schema` | Shared Contracts | Python (Pydantic) | Single source of truth for `PurchaseBrief`, `TelemetryEvent`, and verdicts |
| `packages/runtime-sdk` | **Runtime SDK** | Python | Merchant backend guard (Brief Lock, Checkout Gate, Idempotency, Async Emitter) |
| `packages/test-kit` | **Test Kit (CLI)** | Python | Staging/CI-only adversarial & payment-chaos suite + off-vs.-on benchmarking |
| `apps/mock-store` | Mock Store Backend | FastAPI | Reference merchant store with real price DB, toggleable prompt traps & PayPal Sandbox |
| `apps/control-plane` | **Control Plane API** | FastAPI + Postgres | Async event ingestion, ID correlator, rule verifier & JSON proof export |
| `apps/agent-service` | AI Shopping Agent | LangGraph | Sandboxed LLM shopper used by the Playground & Test Kit |
| `apps/web` | **Web App** | Next.js (`pnpm`) | Landing/Pricing, 3-Pane **Playground**, **Control Plane Dashboard**, and **Docs** |
| `docs/` | Engineering Docs | Markdown | API contract, Architecture Decision Records (ADRs), threat model & dev log |

---

## Prerequisites
- **Frontend work only:** Node.js `>= 20`, `pnpm`
- **Full-stack / backend work:** Python `3.12+`, `uv`, Docker (for PostgreSQL)

## Quickstart

### 1. Frontend-Only Mode (No Python or Docker Required)
Ideal for UI, Playground layout, Dashboard views, Pricing, and Docs development:
```bash
cp apps/web/.env.local.example apps/web/.env.local
pnpm install
pnpm dev:web

```

Open `http://localhost:3000`. With `NEXT_PUBLIC_USE_MOCKS=true`, all routes run on frozen contract fixtures in `apps/web/src/lib/mocks/`.

### 2. Full-Stack Mode (Backend + Frontend)

```bash
cp .env.example .env
cp apps/web/.env.local.example apps/web/.env.local

# Install Python workspace + JS workspace
uv sync --all-packages
pnpm install

# Start PostgreSQL (once docker-compose.yml is configured)
docker compose up -d

# Run backend services in separate terminals
uv run --package agentready-mock-store uvicorn agentready_mock_store.main:app --reload --port 8000/store
uv run --package agentready-control-plane uvicorn agentready_control_plane.main:app --reload --port 8000/control-plane
uv run --package agentready-agent-service uvicorn agentready_agent_service.main:app --reload --port 8000/agent

```

---

## Team Ownership & Zero-Conflict Rules

To avoid merge conflicts, keep edits inside your assigned feature folders:

* **Core Backend, Contracts & SDK:** `packages/*`, `apps/{mock-store,control-plane,agent-service}`, `apps/web/src/lib/{contracts,api}/`
* **Playground & Dashboard UI:** `apps/web/src/features/{playground,dashboard}/`, `apps/web/src/components/ui/`
* **Landing, Pricing, Docs & Catalog Data:** `apps/web/src/features/{marketing,docs}/`, `apps/web/src/lib/mocks/catalog.ts`, `docs/`

**Contract Rule:** Never change response shapes ad-hoc. Update `packages/schema` and `apps/web/src/lib/contracts/agentready.ts` together, and log the change in `docs/API_CONTRACT.md`.

---

## Living Documentation (Update Side-by-Side)

Keep docs current as code changes rather than backfilling at the end:

* `docs/API_CONTRACT.md` — Frozen REST endpoints & JSON payload shapes between `apps/web` and FastAPI
* `docs/ADRS.md` — Short Architecture Decision Records (why we chose pre-browsing locks, deterministic rules, soft overages, etc.)
* `docs/DEVLOG.md` — Dated log of milestones, bugs caught, and benchmark results