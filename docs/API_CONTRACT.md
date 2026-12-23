# AgentReady API Contract (v0.1 — Frozen for Frontend/Backend Parallel Work)

Base URLs (Local Dev):
- Mock Store Backend (`apps/mock-store`): `http://localhost:8000/store`
- Control Plane API (`apps/control-plane`): `http://localhost:8000/control-plane`
- Agent Service (`apps/agent-service`): `http://localhost:8000/agent`

## 1. Mock Store (`:8000/store`)
| Method | Endpoint | Purpose | Response Shape |
| :--- | :--- | :--- | :--- |
| `GET` | `/v1/catalog` | Fetch store products (+ trap metadata for Playground X-ray) | `CatalogItem[]` |
| `POST` | `/v1/sessions` | Register & lock signed `PurchaseBrief` pre-browsing | `{ session_id, intent_id, locked_at }` |
| `POST` | `/v1/checkout` | Validate cart + authoritative quote + run payment (`protected_mode` flag) | `{ order_id, verdict, quoted_total, charged_total, capture_id?, reapproval_required? }` (`409` on price hike) |
| `POST` | `/v1/checkout/{order_id}/reapprove` | Resolve `HTTP 409` pause (`{ approved: boolean }`) | `{ order_id, verdict, charged_total, capture_id? }` |

## 2. Control Plane (`:8000/control-plane`)
| Method | Endpoint | Purpose | Response Shape |
| :--- | :--- | :--- | :--- |
| `POST` | `/v1/events` | Async telemetry ingestion from `Runtime SDK` & `Test Kit` | `{ accepted: true }` |
| `GET` | `/v1/traces` | Fetch correlated order timelines (`intent ↔ order ↔ capture ↔ webhook`) | `OrderTrace[]` |
| `GET` | `/v1/benchmarks/latest` | Latest vulnerable-vs.-protected `Test Kit` run | `BenchmarkScenarioResult[]` |
| `GET` | `/v1/api-keys` | Scoped `dev` / `staging` / `live` keys for workspace | `ApiKeyRecord[]` |

## 3. Agent Service (`:8000/agent`)
| Method | Endpoint | Purpose | Response Shape |
| :--- | :--- | :--- | :--- |
| `POST` | `/v1/agent/run` | Run LangGraph shopper against Mock Store (`{ prompt, brief, protected_mode, scenario_id? }`) | `{ agent_log, cart, checkout_result, events }` |