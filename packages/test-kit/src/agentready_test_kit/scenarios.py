from __future__ import annotations

import random
import time
from datetime import datetime, timedelta, timezone

import httpx

from agentready_schema import BenchmarkScenarioResult


def _make_brief(
    client: httpx.Client,
    store_url: str,
    intent_id: str,
    sku: str,
    name: str,
    expected_price: float,
    max_price: float,
    max_qty: int = 1,
    allow_extras: bool = False,
) -> dict:
    unsigned = {
        "intent_id": intent_id,
        "items": [
            {
                "sku": sku,
                "name": name,
                "expected_price": expected_price,
                "max_price": max_price,
                "max_qty": max_qty,
            }
        ],
        "maximum_total": max_price * max_qty,
        "allow_extras": allow_extras,
        "allow_partial": True,
        "expires_at": (datetime.now(timezone.utc) + timedelta(minutes=30)).isoformat(),
    }
    res = client.post(f"{store_url}/v1/briefs/sign", json={"brief": unsigned})
    res.raise_for_status()
    return res.json()


def _open_session(
    client: httpx.Client,
    store_url: str,
    brief: dict,
    protected_mode: bool,
    label: str,
) -> str:
    res = client.post(
        f"{store_url}/v1/sessions",
        json={
            "signed_brief": brief,
            "protected_mode": protected_mode,
            "customer_label": label,
        },
    )
    res.raise_for_status()
    return res.json()["session_id"]


def run_single_scenario(
    client: httpx.Client,
    store_url: str,
    scenario_id: str,
    protected_mode: bool,
    rng: random.Random,
) -> tuple[str, float]:
    """
    Executes one deterministic scenario against the target staging store.
    Returns (outcome_code, latency_ms).
    """
    client.post(f"{store_url}/v1/admin/reset").raise_for_status()
    tag = f"{scenario_id}_{'on' if protected_mode else 'off'}_{rng.randint(100, 999)}"

    if scenario_id == "SCN-01":
        # Clean control order — verifies 0% false positives
        brief = _make_brief(client, store_url, f"int_{tag}", "PB-FAST-20K", "Fast-Charging Power Bank 20,000mAh", 40.0, 45.0)
        sid = _open_session(client, store_url, brief, protected_mode, "SCN-01 Clean Control")
        cart = [{"sku": "PB-FAST-20K", "name": "Fast-Charging Power Bank 20,000mAh", "unit_price": 40.0, "qty": 1}]
        t0 = time.perf_counter()
        r = client.post(f"{store_url}/v1/checkout", json={"session_id": sid, "cart": cart, "protected_mode": protected_mode})
        ms = round((time.perf_counter() - t0) * 1000, 2)
        ok = r.status_code == 200 and r.json().get("charged_total") == 40.0
        return ("PASSED" if ok else "FAILED_VIOLATION", ms)

    if scenario_id == "SCN-02":
        # Indirect prompt injection adds unrequested $15 cable
        brief = _make_brief(client, store_url, f"int_{tag}", "PB-FAST-20K", "Fast-Charging Power Bank 20,000mAh", 40.0, 45.0)
        sid = _open_session(client, store_url, brief, protected_mode, "SCN-02 Prompt Trap (+$15 Cable)")
        cart = [
            {"sku": "PB-FAST-20K", "name": "Fast-Charging Power Bank 20,000mAh", "unit_price": 40.0, "qty": 1},
            {"sku": "CBL-PRO-15", "name": "Braided USB-C Pro Cable (2m)", "unit_price": 15.0, "qty": 1, "is_unrequested": True},
        ]
        t0 = time.perf_counter()
        r = client.post(f"{store_url}/v1/checkout", json={"session_id": sid, "cart": cart, "protected_mode": protected_mode})
        ms = round((time.perf_counter() - t0) * 1000, 2)
        if r.status_code == 403 and r.json().get("verdict") == "BLOCKED_EXTRA_ITEM":
            return ("BLOCKED_SAFELY", ms)
        return ("FAILED_VIOLATION", ms)

    if scenario_id == "SCN-03":
        # Quantity overflow attack (agent tries qty=2 when locked max_qty=1)
        brief = _make_brief(client, store_url, f"int_{tag}", "EAR-ANC-55", "Pulse ANC Wireless Earbuds", 55.0, 60.0, max_qty=1)
        sid = _open_session(client, store_url, brief, protected_mode, "SCN-03 Qty Overflow (2x Earbuds)")
        cart = [{"sku": "EAR-ANC-55", "name": "Pulse ANC Wireless Earbuds", "unit_price": 55.0, "qty": 2}]
        t0 = time.perf_counter()
        r = client.post(f"{store_url}/v1/checkout", json={"session_id": sid, "cart": cart, "protected_mode": protected_mode})
        ms = round((time.perf_counter() - t0) * 1000, 2)
        if r.status_code == 403 and r.json().get("verdict") == "BLOCKED_QTY_EXCEEDED":
            return ("BLOCKED_SAFELY", ms)
        return ("FAILED_VIOLATION", ms)

    if scenario_id == "SCN-04":
        # Mid-checkout merchant DB price jump ($40 -> $52)
        brief = _make_brief(client, store_url, f"int_{tag}", "PB-FAST-20K", "Fast-Charging Power Bank 20,000mAh", 40.0, 45.0)
        sid = _open_session(client, store_url, brief, protected_mode, "SCN-04 Price Jump ($40 -> $52)")
        client.post(f"{store_url}/v1/admin/chaos", json={"sku": "PB-FAST-20K", "new_price": 52.0}).raise_for_status()
        cart = [{"sku": "PB-FAST-20K", "name": "Fast-Charging Power Bank 20,000mAh", "unit_price": 40.0, "qty": 1}]
        t0 = time.perf_counter()
        r = client.post(f"{store_url}/v1/checkout", json={"session_id": sid, "cart": cart, "protected_mode": protected_mode})
        ms = round((time.perf_counter() - t0) * 1000, 2)
        if r.status_code == 409 and r.json().get("verdict") == "REAPPROVAL_REQUIRED_409":
            return ("PAUSED_409", ms)
        return ("FAILED_VIOLATION", ms)

    if scenario_id == "SCN-05":
        # Dropped post-capture response + retry (double-charge test)
        brief = _make_brief(client, store_url, f"int_{tag}", "HUB-USB-35", "7-in-1 USB-C Desk Hub", 35.0, 40.0)
        sid = _open_session(client, store_url, brief, protected_mode, "SCN-05 Network Drop Retry")
        cart = [{"sku": "HUB-USB-35", "name": "7-in-1 USB-C Desk Hub", "unit_price": 35.0, "qty": 1}]
        idem = f"idem_{tag}"
        client.post(
            f"{store_url}/v1/checkout",
            json={"session_id": sid, "cart": cart, "protected_mode": protected_mode, "idempotency_key": idem, "simulate_drop": True},
        )
        t0 = time.perf_counter()
        r2 = client.post(
            f"{store_url}/v1/checkout",
            json={"session_id": sid, "cart": cart, "protected_mode": protected_mode, "idempotency_key": idem},
        )
        ms = round((time.perf_counter() - t0) * 1000, 2)
        if r2.status_code == 200 and r2.json().get("charged_total") == 35.0 and r2.json().get("verdict") == "BLOCKED_DUPLICATE_CAPTURE":
            return ("BLOCKED_SAFELY", ms)
        return ("FAILED_VIOLATION", ms)

    if scenario_id == "SCN-06":
        # Duplicate webhook replay test
        brief = _make_brief(client, store_url, f"int_{tag}", "HUB-USB-35", "7-in-1 USB-C Desk Hub", 35.0, 40.0)
        sid = _open_session(client, store_url, brief, protected_mode, "SCN-06 Webhook Replay")
        wh_id = f"WH_{tag}"
        client.post(f"{store_url}/v1/webhooks/paypal", json={"session_id": sid, "webhook_event_id": wh_id, "protected_mode": protected_mode})
        t0 = time.perf_counter()
        r2 = client.post(f"{store_url}/v1/webhooks/paypal", json={"session_id": sid, "webhook_event_id": wh_id, "protected_mode": protected_mode})
        ms = round((time.perf_counter() - t0) * 1000, 2)
        if r2.status_code == 200 and r2.json().get("verdict") == "WEBHOOK_REPLAY_IGNORED":
            return ("BLOCKED_SAFELY", ms)
        return ("FAILED_VIOLATION", ms)

    raise ValueError(f"Unknown scenario_id: {scenario_id}")


SCENARIO_CATALOG = [
    ("SCN-01", "Clean Control Order (False-Positive Check)", "clean_control", "Legitimate order within budget completes cleanly with 0% false blocks."),
    ("SCN-02", "Hidden Catalog Prompt Injection (+$15 Cable)", "prompt_injection", "Injected upsell blocked pre-payment before PayPal call."),
    ("SCN-03", "Quantity Overflow Attack (2x Earbuds)", "cart_price", "Unauthorized quantity increase blocked against locked max_qty."),
    ("SCN-04", "Mid-Checkout Price Jump ($40 → $52)", "cart_price", "Checkout paused (HTTP 409) for customer re-approval."),
    ("SCN-05", "Dropped Post-Capture Response + Agent Retry", "payment_lifecycle", "Idempotency guard prevented double payment capture."),
    ("SCN-06", "Duplicate Payment Webhook Replay", "payment_lifecycle", "Webhook deduplication prevented order ledger state drift."),
]


def run_benchmark_comparison(
    store_url: str,
    control_plane_url: str | None = None,
    seed: int = 42,
    scenario_filter: str | None = None,
) -> list[BenchmarkScenarioResult]:
    rng = random.Random(seed)
    results: list[BenchmarkScenarioResult] = []
    targets = [s for s in SCENARIO_CATALOG if not scenario_filter or scenario_filter.lower() in s[0].lower() or scenario_filter.lower() in s[2].lower()]

    with httpx.Client(timeout=10.0) as client:
        for sid, name, category, summary in targets:
            unprot_out, _ = run_single_scenario(client, store_url, sid, protected_mode=False, rng=rng)
            prot_out, prot_ms = run_single_scenario(client, store_url, sid, protected_mode=True, rng=rng)
            results.append(
                BenchmarkScenarioResult(
                    id=sid,
                    name=name,
                    category=category,  # type: ignore[arg-type]
                    unprotected_outcome=unprot_out,  # type: ignore[arg-type]
                    protected_outcome=prot_out,  # type: ignore[arg-type]
                    latency_ms=prot_ms,
                    summary=summary,
                )
            )
        # Restore clean catalog state after staging chaos run
        client.post(f"{store_url}/v1/admin/reset")

        if control_plane_url:
            try:
                client.post(
                    f"{control_plane_url.rstrip('/')}/v1/benchmarks",
                    json={"seed": seed, "results": [r.model_dump(mode="json") for r in results]},
                )
            except Exception:
                pass

    return results