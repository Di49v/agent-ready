# Architecture Decision Records (ADRs)

## ADR-001: Pre-Browsing Purchase Brief Lock with HMAC-SHA256 Signing
- **Context:** An AI shopping agent reading untrusted product pages or reviews can suffer indirect prompt injection and silently alter cart items or budgets.
- **Decision:** Lock a frozen, HMAC-signed `PurchaseBrief` inside the merchant backend at `create_session()` before the agent reads catalog pages. Use canonical JSON serialization (`sort_keys=True`) and `hmac.compare_digest` verification.
- **Consequence:** Even a fully compromised LLM cannot modify its own spending rules mid-session.

## ADR-002: Dual-Plane Deterministic Enforcement (Zero LLM Calls in Payment Path)
- **Context:** Probabilistic prompt-injection detectors miss subtle attacks (WAInjectBench, 2025) and add latency/cost.
- **Decision:** Split verification into pure deterministic code: Check 1 (Authorization: brief vs. cart & authoritative merchant DB quote, with HTTP 409 pause on price hikes) and Check 2 (Financial: idempotency keys, webhook deduplication, store-vs.-PSP capture reconciliation).
- **Consequence:** Sub-15ms checkout overhead, zero false positives on clean orders, and reproducible test outcomes.

## ADR-003: Fail-Open Async Telemetry with Secret Redaction
- **Context:** Hosted analytics/control-plane outages must never break live merchant checkouts or leak payment credentials.
- **Decision:** Run all enforcement locally in `Runtime SDK`, recursively redact sensitive fields before emission, and post telemetry asynchronously on daemon/background workers.