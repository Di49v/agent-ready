from datetime import datetime, timedelta, timezone

import pytest

from agentready_runtime_sdk import (
    AgentReadyClient,
    AuthorizationBlockedError,
    BriefVerificationError,
    FinancialGuardError,
    ReapprovalRequiredError,
    redact_sensitive,
)
from agentready_schema import (
    AuthoritativeQuoteLine,
    AuthoritativeStoreQuote,
    BriefItemRule,
    CartLineItem,
    CheckVerdict,
    PurchaseBrief,
    sign_brief,
)

SECRET = "test-hmac-secret-32-bytes"


def make_alex_brief(expired: bool = False) -> PurchaseBrief:
    delta = timedelta(minutes=-5) if expired else timedelta(minutes=30)
    unsigned = PurchaseBrief(
        intent_id="int_alex_904",
        items=(
            BriefItemRule(
                sku="PB-FAST-20K",
                name="Fast-Charging Power Bank 20,000mAh",
                expected_price=40.0,
                max_price=45.0,
                max_qty=1,
            ),
        ),
        maximum_total=45.0,
        allow_extras=False,
        allow_partial=True,
        expires_at=datetime.now(timezone.utc) + delta,
    )
    return sign_brief(unsigned, SECRET)


def test_forged_or_tampered_brief_is_rejected():
    client = AgentReadyClient(signing_secret=SECRET)
    tampered = make_alex_brief().model_copy(update={"maximum_total": 500.0})

    with pytest.raises(BriefVerificationError) as exc:
        client.create_session("store_novamart", tampered)
    assert exc.value.verdict == CheckVerdict.BLOCKED_INVALID_SIGNATURE


def test_expired_brief_is_rejected():
    client = AgentReadyClient(signing_secret=SECRET)
    with pytest.raises(BriefVerificationError) as exc:
        client.create_session("store_novamart", make_alex_brief(expired=True))
    assert exc.value.verdict == CheckVerdict.BLOCKED_BRIEF_EXPIRED


def test_alex_prompt_injection_extra_item_blocked_pre_payment():
    client = AgentReadyClient(signing_secret=SECRET)
    session = client.create_session("store_novamart", make_alex_brief())

    tricked_cart = [
        CartLineItem(sku="PB-FAST-20K", name="Fast-Charging Power Bank 20,000mAh", unit_price=40.0, qty=1),
        CartLineItem(sku="CBL-PRO-15", name="Braided USB-C Pro Cable (2m)", unit_price=15.0, qty=1, is_unrequested=True),
    ]
    with pytest.raises(AuthorizationBlockedError) as exc:
        client.validate_cart(session.session_id, tricked_cart)
    assert exc.value.verdict == CheckVerdict.BLOCKED_EXTRA_ITEM


def test_mid_checkout_price_hike_triggers_409_then_reapproval_allows():
    client = AgentReadyClient(signing_secret=SECRET)
    session = client.create_session("store_novamart", make_alex_brief())

    # Merchant DB price jumped from $40 -> $52 (above $45 cap)
    hiked_quote = AuthoritativeStoreQuote(
        order_id="ord_409_test",
        lines=[
            AuthoritativeQuoteLine(
                sku="PB-FAST-20K",
                name="Fast-Charging Power Bank 20,000mAh",
                db_unit_price=52.0,
                qty=1,
            )
        ],
    )
    with pytest.raises(ReapprovalRequiredError) as exc:
        client.validate_quote(session.session_id, hiked_quote)
    assert exc.value.http_status == 409
    assert exc.value.verdict == CheckVerdict.REAPPROVAL_REQUIRED_409

    # Explicit human re-approval unblocks checkout
    client.approve_price_override(session.session_id, new_max_total=52.0)
    res = client.validate_quote(session.session_id, hiked_quote)
    assert res.allowed is True


def test_clean_control_order_and_idempotency_and_webhook_dedup():
    client = AgentReadyClient(signing_secret=SECRET)
    session = client.create_session("store_novamart", make_alex_brief())

    clean_quote = AuthoritativeStoreQuote(
        order_id="ord_clean_01",
        lines=[
            AuthoritativeQuoteLine(
                sku="PB-FAST-20K",
                name="Fast-Charging Power Bank 20,000mAh",
                db_unit_price=40.0,
                qty=1,
            )
        ],
    )
    assert client.validate_quote(session.session_id, clean_quote).allowed is True

    # First capture succeeds
    assert client.check_idempotency(session.session_id, "idem_01") is None
    cap1 = client.record_capture(session.session_id, "paypal", "CAP-001", 40.0, "idem_01")

    # Retry after network drop returns cached receipt instead of double charging
    cap_retry = client.check_idempotency(session.session_id, "idem_01")
    assert cap_retry is not None
    assert cap_retry.capture_id == cap1.capture_id

    # Duplicate webhook is safely ignored
    assert client.process_webhook(session.session_id, "WH-101", "PAYMENT.CAPTURE.COMPLETED") is True
    assert client.process_webhook(session.session_id, "WH-101", "PAYMENT.CAPTURE.COMPLETED") is False


def test_capture_amount_mismatch_raises_financial_guard_error():
    client = AgentReadyClient(signing_secret=SECRET)
    session = client.create_session("store_novamart", make_alex_brief())
    quote = AuthoritativeStoreQuote(
        order_id="ord_mismatch",
        lines=[
            AuthoritativeQuoteLine(
                sku="PB-FAST-20K",
                name="Fast-Charging Power Bank 20,000mAh",
                db_unit_price=40.0,
                qty=1,
            )
        ],
    )
    client.validate_quote(session.session_id, quote)

    with pytest.raises(FinancialGuardError) as exc:
        client.record_capture(session.session_id, "paypal", "CAP-BAD", 45.0, "idem_bad")
    assert exc.value.verdict == CheckVerdict.BLOCKED_CAPTURE_MISMATCH


def test_secret_redaction_and_fail_open_when_control_plane_unreachable():
    # Point at an unreachable port; local checks must still pass with zero crash
    client = AgentReadyClient(
        signing_secret=SECRET,
        control_plane_url="http://127.0.0.1:59999",
        api_key="ar_dev_secret",
    )
    session = client.create_session("store_novamart", make_alex_brief())
    assert session.session_id.startswith("sess_")

    sanitized = redact_sensitive({"order_id": "ord_1", "paypal_secret": "sk_live_999", "nested": {"cvv": "123"}})
    assert sanitized["paypal_secret"] == "[REDACTED]"
    assert sanitized["nested"]["cvv"] == "[REDACTED]"
    assert sanitized["order_id"] == "ord_1"