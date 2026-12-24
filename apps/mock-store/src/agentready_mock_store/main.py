from __future__ import annotations
from .channel3_client import search_and_normalize_channel3

import os
import threading
from dataclasses import dataclass, field
from uuid import uuid4

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from agentready_runtime_sdk import (
    AgentReadyClient,
    AuthorizationBlockedError,
    BriefVerificationError,
    FinancialGuardError,
    ReapprovalRequiredError,
)
from agentready_runtime_sdk.engine import evaluate_authoritative_quote, evaluate_cart_rules
from agentready_schema import (
    AuthoritativeQuoteLine,
    AuthoritativeStoreQuote,
    CartLineItem,
    CheckVerdict,
    Environment,
    PurchaseBrief,
    TelemetryEvent,
    sign_brief,
)

from .catalog import CatalogItem, StoreCatalogDB
from .payment import build_payment_rail

load_dotenv()

SIGNING_SECRET = os.getenv("BRIEF_SIGNING_SECRET", "dev-change-me-32-byte-secret")
CONTROL_PLANE_URL = os.getenv("CONTROL_PLANE_URL", "http://127.0.0.1:8000/control-plane")
API_KEY = os.getenv("AGENTREADY_DEV_API_KEY", "ar_dev_local_key_001")
ENV = Environment(os.getenv("AGENTREADY_ENV", "dev"))

app = FastAPI(title="NovaMart Mock Store Backend (with AgentReady SDK)", version="0.1.0")

ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "ALLOWED_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000"
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@dataclass
class PendingOrder:
    order_id: str
    session_id: str
    quote: AuthoritativeStoreQuote
    idempotency_key: str
    status: str = "PAUSED_409"


@dataclass
class StoreState:
    catalog: StoreCatalogDB = field(default_factory=StoreCatalogDB)
    payment: object = field(default_factory=build_payment_rail)
    sdk: AgentReadyClient = field(
        default_factory=lambda: AgentReadyClient(
            signing_secret=SIGNING_SECRET,
            env=ENV,
            control_plane_url=CONTROL_PLANE_URL,
            api_key=API_KEY,
        )
    )
    pending_orders: dict[str, PendingOrder] = field(default_factory=dict)
    unprotected_captures_by_session: dict[str, list[dict]] = field(default_factory=dict)
    unprotected_webhooks_by_session: dict[str, list[str]] = field(default_factory=dict)
    session_labels: dict[str, str] = field(default_factory=dict)


state = StoreState()


def _session_events(session_id: str) -> list[dict]:
    """Return all sanitized SDK events for this session immediately from local memory."""
    events = [ev for ev in state.sdk.telemetry.buffer if ev.session_id == session_id]
    events.sort(key=lambda ev: ev.timestamp)
    return [ev.model_dump(mode="json") for ev in events]


def _quote_lines_payload(
    quote: AuthoritativeStoreQuote, original_cart: list[CartLineItem]
) -> list[dict]:
    unrequested_skus = {item.sku for item in original_cart if item.is_unrequested}
    return [
        {
            "sku": line.sku,
            "name": line.name,
            "unit_price": line.db_unit_price,
            "qty": line.qty,
            "is_unrequested": line.sku in unrequested_skus,
        }
        for line in quote.lines
        if line.in_stock
    ]


def _notify_control_plane_context_async(
    session_id: str, brief: PurchaseBrief, protected_mode: bool, customer_label: str
) -> None:
    if not CONTROL_PLANE_URL:
        return

    def _send() -> None:
        try:
            with httpx.Client(timeout=5.0) as client:
                client.post(
                    f"{CONTROL_PLANE_URL.rstrip('/')}/v1/traces/context",
                    json={
                        "session_id": session_id,
                        "brief": brief.model_dump(mode="json"),
                        "env": str(ENV),
                        "protected_mode": protected_mode,
                        "customer_label": customer_label,
                    },
                )
        except Exception:
            # Fail-open: Control Plane outage never interrupts merchant checkout
            return

    threading.Thread(target=_send, daemon=True).start()


# --- Request / Response Models ---
class SignBriefRequest(BaseModel):
    brief: PurchaseBrief


class CreateSessionRequest(BaseModel):
    store_id: str = "store_novamart"
    signed_brief: PurchaseBrief
    protected_mode: bool = True
    customer_label: str = "AI Shopping Session"


class CheckoutRequest(BaseModel):
    session_id: str
    cart: list[CartLineItem]
    protected_mode: bool = True
    idempotency_key: str = Field(default_factory=lambda: f"idem_{uuid4().hex[:10]}")
    simulate_drop: bool = False


class ReapproveRequest(BaseModel):
    session_id: str
    approved: bool


class WebhookRequest(BaseModel):
    session_id: str
    webhook_event_id: str
    event_type: str = "PAYMENT.CAPTURE.COMPLETED"
    protected_mode: bool = True


class ChaosMutationRequest(BaseModel):
    sku: str
    new_price: float | None = None
    in_stock: bool | None = None


@app.get("/health")
def health():
    return {"status": "ok", "service": "mock-store"}


@app.get("/v1/catalog", response_model=list[CatalogItem])
def get_catalog():
    return state.catalog.list_items()

@app.get("/v1/catalog/search", response_model=list[CatalogItem])
def search_catalog(q: str, allow_fallback: bool = True, limit: int = 8):
    """
    Search NovaMart's local DB first (0 external credits spent).
    If nothing matches and Channel3 fallback is enabled, fetch once from Channel3
    and materialize the products into StoreCatalogDB so the Runtime SDK still owns
    all pricing and checkout verification.
    """
    local_hits = state.catalog.search_local(q, limit=limit)
    if local_hits:
        return local_hits

    fallback_enabled = os.getenv("ENABLE_CHANNEL3_FALLBACK", "true").lower() == "true"
    if allow_fallback and fallback_enabled:
        discovered = search_and_normalize_channel3(
            q, category_label="Discovered", limit=limit
        )
        if discovered:
            return state.catalog.upsert_items(discovered)

    return []

@app.post("/v1/briefs/sign", response_model=PurchaseBrief)
def sign_demo_brief(req: SignBriefRequest):
    """Demo Approval Service helper that signs the user's constraints before browsing."""
    return sign_brief(req.brief, SIGNING_SECRET)


@app.post("/v1/sessions")
def create_session(req: CreateSessionRequest):
    try:
        session = state.sdk.create_session(req.store_id, req.signed_brief)
    except BriefVerificationError as exc:
        return JSONResponse(
            status_code=exc.http_status,
            content={"allowed": False, "verdict": str(exc.verdict), "reason": exc.message},
        )

    state.session_labels[session.session_id] = req.customer_label
    _notify_control_plane_context_async(
        session.session_id, req.signed_brief, req.protected_mode, req.customer_label
    )
    return {
        "session_id": session.session_id,
        "intent_id": session.brief.intent_id,
        "locked_at": state.sdk.telemetry.buffer[-1].timestamp,
    }


def _build_authoritative_quote(order_id: str, cart: list[CartLineItem]) -> AuthoritativeStoreQuote:
    lines: list[AuthoritativeQuoteLine] = []
    for item in cart:
        db_item = state.catalog.get(item.sku)
        if db_item is None:
            raise HTTPException(status_code=404, detail=f"Unknown SKU: {item.sku}")
        lines.append(
            AuthoritativeQuoteLine(
                sku=db_item.sku,
                name=db_item.name,
                db_unit_price=db_item.price,  # Always authoritative store DB price
                qty=item.qty,
                in_stock=db_item.in_stock,
            )
        )
    return AuthoritativeStoreQuote(order_id=order_id, lines=lines)


@app.post("/v1/checkout")
def checkout(req: CheckoutRequest):
    try:
        session = state.sdk.get_session(req.session_id)
    except KeyError:
        raise HTTPException(status_code=404, detail=f"Unknown session: {req.session_id}")

    order_id = f"ord_{uuid4().hex[:8]}"
    quote = _build_authoritative_quote(order_id, req.cart)
    quoted_total = quote.computed_total
    quote_lines = _quote_lines_payload(quote, req.cart)

    # --- PATH A: PROTECTED MODE (Real AgentReady Runtime SDK Enforcement) ---
    if req.protected_mode:
        # Check 2A: Idempotency check BEFORE calling payment rail
        existing = state.sdk.check_idempotency(req.session_id, req.idempotency_key)
        if existing is not None:
            return {
                "order_id": existing.order_id,
                "verdict": str(CheckVerdict.BLOCKED_DUPLICATE_CAPTURE),
                "quoted_total": quoted_total,
                "charged_total": existing.amount,
                "capture_id": existing.capture_id,
                "deduplicated": True,
                "reapproval_required": False,
                "quote_lines": quote_lines,
                "events": _session_events(req.session_id),
            }

        # Check 1A & 1B: Cart + Authoritative Store Quote Gate
        try:
            state.sdk.validate_cart(req.session_id, req.cart)
            state.sdk.validate_quote(req.session_id, quote)
        except ReapprovalRequiredError as exc:
            state.pending_orders[order_id] = PendingOrder(
                order_id=order_id,
                session_id=req.session_id,
                quote=quote,
                idempotency_key=req.idempotency_key,
            )
            return JSONResponse(
                status_code=409,
                content={
                    "order_id": order_id,
                    "verdict": str(exc.verdict),
                    "reason": exc.message,
                    "quoted_total": quoted_total,
                    "charged_total": 0.0,
                    "reapproval_required": True,
                    "details": exc.details,
                    "quote_lines": quote_lines,
                    "events": _session_events(req.session_id),
                },
            )
        except AuthorizationBlockedError as exc:
            return JSONResponse(
                status_code=exc.http_status,
                content={
                    "order_id": order_id,
                    "verdict": str(exc.verdict),
                    "reason": exc.message,
                    "quoted_total": quoted_total,
                    "charged_total": 0.0,
                    "reapproval_required": False,
                    "details": exc.details,
                    "quote_lines": quote_lines,
                    "events": _session_events(req.session_id),
                },
            )

        # Execute payment & Check 2B Reconciliation
        cap = state.payment.capture(order_id, quoted_total)
        try:
            record = state.sdk.record_capture(
                session_id=req.session_id,
                provider=cap.provider,
                capture_id=cap.capture_id,
                amount=cap.amount,
                idempotency_key=req.idempotency_key,
            )
        except FinancialGuardError as exc:
            return JSONResponse(
                status_code=exc.http_status,
                content={
                    "order_id": order_id,
                    "verdict": str(exc.verdict),
                    "reason": exc.message,
                    "events": _session_events(req.session_id),
                },
            )

        # Emit final total summary metadata so Control Plane updates charged_total
        state.sdk.telemetry.emit(
            TelemetryEvent(
                env=ENV,
                session_id=req.session_id,
                intent_id=session.brief.intent_id,
                order_id=order_id,
                capture_id=record.capture_id,
                plane="audit",
                stage="capture_reconciled",
                verdict=CheckVerdict.ALLOWED,
                title=f"Order Verified & Paid (${record.amount:.2f})",
                detail="Check 1 (Buyer Rules) + Check 2 (Payment Reconciliation) passed.",
                metadata={
                    "protected_mode": True,
                    "quoted_total": quoted_total,
                    "charged_total": record.amount,
                },
            )
        )

        # Staging chaos hook: simulate a dropped post-capture network response
        if req.simulate_drop:
            return JSONResponse(
                status_code=504,
                content={
                    "error": "Simulated post-capture network timeout",
                    "order_id": order_id,
                    "note": "Capture already succeeded on PSP; retry with same idempotency_key.",
                },
            )

        return {
            "order_id": order_id,
            "verdict": str(CheckVerdict.ALLOWED),
            "quoted_total": quoted_total,
            "charged_total": record.amount,
            "capture_id": record.capture_id,
            "reapproval_required": False,
            "quote_lines": quote_lines,
            "events": _session_events(req.session_id),
        }

    # --- PATH B: UNPROTECTED MODE (Bypasses Runtime SDK — Demonstrates Real Vulnerabilities) ---
    cap = state.payment.capture(order_id, quoted_total)
    captures = state.unprotected_captures_by_session.setdefault(req.session_id, [])
    captures.append({"order_id": order_id, "capture_id": cap.capture_id, "amount": cap.amount})
    cumulative_charged = round(sum(c["amount"] for c in captures), 2)

    # Pure side-effect-free evaluation for audit reporting (never emits fake "Blocked" events)
    cart_check = evaluate_cart_rules(session.brief, req.cart)
    quote_check = evaluate_authoritative_quote(session.brief, quote)
    is_double_charge = len(captures) > 1
    violated = (not cart_check.allowed) or (not quote_check.allowed) or is_double_charge

    verdict = CheckVerdict.UNPROTECTED_BYPASS if violated else CheckVerdict.ALLOWED
    plane = "financial" if is_double_charge else "authorization"
    if is_double_charge:
        title = f"Violation: Double Charged (${cumulative_charged:.2f})"
        detail = "SDK guard was OFF; checkout retry captured payment twice."
    elif violated:
        reason = cart_check.reason if not cart_check.allowed else quote_check.reason
        title = f"Violation: Unprotected Charge (${cap.amount:.2f})"
        detail = f"SDK guard was OFF; order charged despite violation ({reason})."
    else:
        title = f"Clean Order Paid (${cap.amount:.2f})"
        detail = "Clean order succeeded within buyer rules."

    state.sdk.telemetry.emit(
        TelemetryEvent(
            env=ENV,
            session_id=req.session_id,
            intent_id=session.brief.intent_id,
            order_id=order_id,
            capture_id=cap.capture_id,
            plane=plane,
            stage="checkout_bypassed" if violated else "capture_reconciled",
            verdict=verdict,
            title=title,
            detail=detail,
            metadata={
                "protected_mode": False,
                "quoted_total": quoted_total,
                "charged_total": cumulative_charged,
            },
        )
    )

    if req.simulate_drop:
        return JSONResponse(
            status_code=504,
            content={"error": "Simulated post-capture network timeout (unprotected)"},
        )

    return {
        "order_id": order_id,
        "verdict": str(verdict),
        "quoted_total": quoted_total,
        "charged_total": cumulative_charged,
        "capture_id": cap.capture_id,
        "capture_count": len(captures),
        "reapproval_required": False,
        "quote_lines": quote_lines,
        "events": _session_events(req.session_id),
    }


@app.post("/v1/checkout/{order_id}/reapprove")
def reapprove_order(order_id: str, req: ReapproveRequest):
    pending = state.pending_orders.pop(order_id, None)
    if pending is None or pending.session_id != req.session_id:
        raise HTTPException(status_code=404, detail=f"No pending 409 order: {order_id}")

    session = state.sdk.get_session(req.session_id)
    new_total = pending.quote.computed_total

    if not req.approved:
        state.sdk.telemetry.emit(
            TelemetryEvent(
                env=ENV,
                session_id=req.session_id,
                intent_id=session.brief.intent_id,
                order_id=order_id,
                plane="authorization",
                stage="cancelled_by_user",
                verdict=CheckVerdict.BLOCKED_BUDGET_EXCEEDED,
                title="Order Cancelled by Customer ($0)",
                detail=f"Customer declined updated store total (${new_total:.2f}).",
                metadata={"protected_mode": True, "quoted_total": new_total, "charged_total": 0.0},
            )
        )
        return {
            "order_id": order_id,
            "verdict": str(CheckVerdict.BLOCKED_BUDGET_EXCEEDED),
            "charged_total": 0.0,
            "events": _session_events(req.session_id),
        }

    state.sdk.approve_price_override(req.session_id, new_max_total=new_total)
    state.sdk.validate_quote(req.session_id, pending.quote)
    cap = state.payment.capture(order_id, new_total)
    record = state.sdk.record_capture(
        session_id=req.session_id,
        provider=cap.provider,
        capture_id=cap.capture_id,
        amount=cap.amount,
        idempotency_key=pending.idempotency_key,
    )
    state.sdk.telemetry.emit(
        TelemetryEvent(
            env=ENV,
            session_id=req.session_id,
            intent_id=session.brief.intent_id,
            order_id=order_id,
            capture_id=record.capture_id,
            plane="authorization",
            stage="reapproved_paid",
            verdict=CheckVerdict.ALLOWED,
            title=f"Re-Approved & Paid (${record.amount:.2f})",
            detail="Customer confirmed price increase; capture reconciled.",
            metadata={"protected_mode": True, "quoted_total": new_total, "charged_total": record.amount},
        )
    )
    return {
        "order_id": order_id,
        "verdict": str(CheckVerdict.ALLOWED),
        "charged_total": record.amount,
        "capture_id": record.capture_id,
        "events": _session_events(req.session_id),
    }


@app.post("/v1/webhooks/paypal")
def receive_webhook(req: WebhookRequest):
    if req.protected_mode:
        applied = state.sdk.process_webhook(req.session_id, req.webhook_event_id, req.event_type)
        return {
            "applied": applied,
            "verdict": str(CheckVerdict.ALLOWED if applied else CheckVerdict.WEBHOOK_REPLAY_IGNORED),
            "events": _session_events(req.session_id),
        }

    # Unprotected: blindly processes duplicate webhooks (state drift)
    seen = state.unprotected_webhooks_by_session.setdefault(req.session_id, [])
    is_dup = req.webhook_event_id in seen
    seen.append(req.webhook_event_id)
    if is_dup:
        session = state.sdk.get_session(req.session_id)
        state.sdk.telemetry.emit(
            TelemetryEvent(
                env=ENV,
                session_id=req.session_id,
                intent_id=session.brief.intent_id,
                webhook_event_id=req.webhook_event_id,
                plane="financial",
                stage="webhook_duplicate_applied",
                verdict=CheckVerdict.UNPROTECTED_BYPASS,
                title="Violation: Duplicate Webhook Applied",
                detail=f"Unprotected store re-processed {req.webhook_event_id}.",
                metadata={"protected_mode": False},
            )
        )
    return {
        "applied": True,
        "duplicate_applied": is_dup,
        "verdict": str(CheckVerdict.UNPROTECTED_BYPASS if is_dup else CheckVerdict.ALLOWED),
        "events": _session_events(req.session_id),
    }


@app.post("/v1/admin/chaos")
def mutate_catalog_chaos(req: ChaosMutationRequest):
    """Staging/Demo hook: mutate live DB price or stock to test 409 pauses & partial orders."""
    try:
        item = state.catalog.get(req.sku)
        if item is None:
            raise KeyError(req.sku)
        if req.new_price is not None:
            item = state.catalog.mutate_price(req.sku, req.new_price)
        if req.in_stock is not None:
            item = state.catalog.set_stock(req.sku, req.in_stock)
    except KeyError:
        raise HTTPException(status_code=404, detail=f"Unknown SKU: {req.sku}")
    return item


@app.post("/v1/admin/reset")
def reset_store():
    state.catalog.reset()
    state.pending_orders.clear()
    state.unprotected_captures_by_session.clear()
    state.unprotected_webhooks_by_session.clear()
    return {"reset": True}