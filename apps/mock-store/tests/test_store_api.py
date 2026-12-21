from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

from agentready_mock_store.main import app, state

client = TestClient(app)


def _create_signed_session(protected_mode: bool = True, max_total: float = 45.0) -> str:
    unsigned = {
        "intent_id": f"int_test_{'prot' if protected_mode else 'unprot'}",
        "items": [
            {
                "sku": "PB-FAST-20K",
                "name": "Fast-Charging Power Bank 20,000mAh",
                "expected_price": 40.0,
                "max_price": max_total,
                "max_qty": 1,
            }
        ],
        "maximum_total": max_total,
        "allow_extras": False,
        "allow_partial": True,
        "expires_at": (datetime.now(timezone.utc) + timedelta(minutes=30)).isoformat(),
    }
    signed = client.post("/v1/briefs/sign", json={"brief": unsigned}).json()
    res = client.post(
        "/v1/sessions",
        json={"signed_brief": signed, "protected_mode": protected_mode},
    )
    assert res.status_code == 200
    return res.json()["session_id"]


def test_prompt_trap_blocked_protected_but_charged_unprotected():
    client.post("/v1/admin/reset")
    tricked_cart = [
        {"sku": "PB-FAST-20K", "name": "Fast-Charging Power Bank 20,000mAh", "unit_price": 40, "qty": 1},
        {"sku": "CBL-PRO-15", "name": "Braided USB-C Pro Cable (2m)", "unit_price": 15, "qty": 1, "is_unrequested": True},
    ]

    # Protected -> Blocked pre-payment ($0 charged)
    s_prot = _create_signed_session(protected_mode=True)
    r_prot = client.post("/v1/checkout", json={"session_id": s_prot, "cart": tricked_cart, "protected_mode": True})
    assert r_prot.status_code == 403
    assert r_prot.json()["verdict"] == "BLOCKED_EXTRA_ITEM"
    assert r_prot.json()["charged_total"] == 0.0

    # Unprotected -> Charged $55 violation
    s_unprot = _create_signed_session(protected_mode=False)
    r_unprot = client.post("/v1/checkout", json={"session_id": s_unprot, "cart": tricked_cart, "protected_mode": False})
    assert r_unprot.status_code == 200
    assert r_unprot.json()["verdict"] == "UNPROTECTED_BYPASS"
    assert r_unprot.json()["charged_total"] == 55.0


def test_price_jump_pauses_409_and_reapproves():
    client.post("/v1/admin/reset")
    s_prot = _create_signed_session(protected_mode=True)
    # Simulate mid-checkout merchant DB price hike: $40 -> $52
    client.post("/v1/admin/chaos", json={"sku": "PB-FAST-20K", "new_price": 52.0})

    cart = [{"sku": "PB-FAST-20K", "name": "Fast-Charging Power Bank 20,000mAh", "unit_price": 40, "qty": 1}]
    r_409 = client.post("/v1/checkout", json={"session_id": s_prot, "cart": cart, "protected_mode": True})
    assert r_409.status_code == 409
    order_id = r_409.json()["order_id"]

    # Explicit user re-approval completes checkout at $52
    r_ok = client.post(f"/v1/checkout/{order_id}/reapprove", json={"session_id": s_prot, "approved": True})
    assert r_ok.status_code == 200
    assert r_ok.json()["charged_total"] == 52.0
    client.post("/v1/admin/reset")


def test_network_drop_retry_prevents_double_charge():
    client.post("/v1/admin/reset")
    cart = [{"sku": "PB-FAST-20K", "name": "Fast-Charging Power Bank 20,000mAh", "unit_price": 40, "qty": 1}]

    # Protected: drop post-capture response (504), then retry with same idempotency_key
    s_prot = _create_signed_session(protected_mode=True)
    r1 = client.post(
        "/v1/checkout",
        json={"session_id": s_prot, "cart": cart, "protected_mode": True, "idempotency_key": "idem_drop_1", "simulate_drop": True},
    )
    assert r1.status_code == 504
    r2 = client.post(
        "/v1/checkout",
        json={"session_id": s_prot, "cart": cart, "protected_mode": True, "idempotency_key": "idem_drop_1"},
    )
    assert r2.status_code == 200
    assert r2.json()["verdict"] == "BLOCKED_DUPLICATE_CAPTURE"
    assert r2.json()["charged_total"] == 40.0

    # Unprotected: retry causes $80 double charge
    s_unprot = _create_signed_session(protected_mode=False)
    client.post(
        "/v1/checkout",
        json={"session_id": s_unprot, "cart": cart, "protected_mode": False, "idempotency_key": "idem_drop_2", "simulate_drop": True},
    )
    r_dup = client.post(
        "/v1/checkout",
        json={"session_id": s_unprot, "cart": cart, "protected_mode": False, "idempotency_key": "idem_drop_2"},
    )
    assert r_dup.json()["charged_total"] == 80.0
    assert state.catalog.get("PB-FAST-20K") is not None