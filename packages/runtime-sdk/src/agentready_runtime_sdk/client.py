from __future__ import annotations

from dataclasses import dataclass, field
from decimal import Decimal
from uuid import uuid4

from agentready_schema import (
    AuthoritativeStoreQuote,
    CaptureRecord,
    CartLineItem,
    CheckVerdict,
    Environment,
    PurchaseBrief,
    TelemetryEvent,
    ValidationResult,
    verify_brief_signature,
)

from .engine import check_brief_not_expired, evaluate_authoritative_quote, evaluate_cart_rules
from .errors import (
    AuthorizationBlockedError,
    BriefVerificationError,
    FinancialGuardError,
    ReapprovalRequiredError,
)
from .telemetry import TelemetryEmitter


@dataclass
class GuardedSession:
    session_id: str
    store_id: str
    brief: PurchaseBrief
    approved_override_total: float | None = None
    last_quoted_total: float | None = None
    order_id: str | None = None
    captures_by_key: dict[str, CaptureRecord] = field(default_factory=dict)
    seen_webhooks: set[str] = field(default_factory=set)


class AgentReadyClient:
    """
    Merchant-side deterministic guard SDK.
    - Runs strictly inside the merchant backend (never in the browser or LLM prompt).
    - Keeps enforcing locally even when the Control Plane is offline.
    """

    def __init__(
        self,
        signing_secret: str,
        env: Environment = Environment.DEV,
        control_plane_url: str | None = None,
        api_key: str | None = None,
    ) -> None:
        self._signing_secret = signing_secret
        self.env = env
        self.telemetry = TelemetryEmitter(
            control_plane_url=control_plane_url,
            api_key=api_key,
        )
        self._sessions: dict[str, GuardedSession] = {}

    def create_session(self, store_id: str, signed_brief: PurchaseBrief) -> GuardedSession:
        """
        Pre-browsing lock: verifies HMAC signature and expiry, then freezes the brief
        inside backend memory before the AI agent reads any untrusted product page.
        """
        session_id = f"sess_{uuid4().hex[:10]}"

        if not verify_brief_signature(signed_brief, self._signing_secret):
            self.telemetry.emit(
                TelemetryEvent(
                    env=self.env,
                    session_id=session_id,
                    intent_id=signed_brief.intent_id,
                    plane="brief",
                    stage="brief_verification",
                    verdict=CheckVerdict.BLOCKED_INVALID_SIGNATURE,
                    title="Invalid Brief Signature",
                    detail="Rejected Purchase Brief whose signature failed verification.",
                )
            )
            raise BriefVerificationError(
                "Invalid Purchase Brief signature.",
                verdict=CheckVerdict.BLOCKED_INVALID_SIGNATURE,
                http_status=401,
            )

        exp = check_brief_not_expired(signed_brief)
        if not exp.allowed:
            self.telemetry.emit(
                TelemetryEvent(
                    env=self.env,
                    session_id=session_id,
                    intent_id=signed_brief.intent_id,
                    plane="brief",
                    stage="brief_verification",
                    verdict=exp.verdict,
                    title="Expired Purchase Brief",
                    detail=exp.reason,
                )
            )
            raise BriefVerificationError(exp.reason, verdict=exp.verdict, http_status=403)

        session = GuardedSession(
            session_id=session_id,
            store_id=store_id,
            brief=signed_brief,
        )
        self._sessions[session_id] = session

        self.telemetry.emit(
            TelemetryEvent(
                env=self.env,
                session_id=session_id,
                intent_id=signed_brief.intent_id,
                plane="brief",
                stage="brief_locked",
                verdict=CheckVerdict.ALLOWED,
                title="Brief Locked Pre-Browsing",
                detail=(
                    f"Locked {len(signed_brief.items)} item rule(s), "
                    f"max_total=${signed_brief.maximum_total:.2f}, "
                    f"allow_extras={signed_brief.allow_extras}."
                ),
            )
        )
        return session

    def get_session(self, session_id: str) -> GuardedSession:
        if session_id not in self._sessions:
            raise KeyError(f"Unknown AgentReady session: {session_id}")
        return self._sessions[session_id]

    def validate_cart(
        self, session_id: str, cart: list[CartLineItem], raise_on_block: bool = True
    ) -> ValidationResult:
        session = self.get_session(session_id)
        result = evaluate_cart_rules(session.brief, cart)

        self.telemetry.emit(
            TelemetryEvent(
                env=self.env,
                session_id=session_id,
                intent_id=session.brief.intent_id,
                plane="authorization",
                stage="cart_validation",
                verdict=result.verdict,
                title="Cart Check Passed" if result.allowed else "Blocked at Cart Check",
                detail=result.reason,
                metadata=result.details,
            )
        )
        if not result.allowed and raise_on_block:
            raise AuthorizationBlockedError(
                result.reason,
                verdict=result.verdict,
                http_status=result.http_status,
                details=result.details,
            )
        return result

    def validate_quote(
        self,
        session_id: str,
        store_quote: AuthoritativeStoreQuote,
        raise_on_block: bool = True,
    ) -> ValidationResult:
        """Check 1B: Authoritative merchant DB quote check right before calling PayPal."""
        session = self.get_session(session_id)
        session.order_id = store_quote.order_id
        session.last_quoted_total = store_quote.computed_total

        result = evaluate_authoritative_quote(
            brief=session.brief,
            quote=store_quote,
            approved_override_total=session.approved_override_total,
        )

        self.telemetry.emit(
            TelemetryEvent(
                env=self.env,
                session_id=session_id,
                intent_id=session.brief.intent_id,
                order_id=store_quote.order_id,
                plane="authorization",
                stage="quote_validation",
                verdict=result.verdict,
                title=(
                    "Quote Verified Pre-Payment"
                    if result.allowed
                    else (
                        "Paused for Re-Approval (409)"
                        if result.verdict == CheckVerdict.REAPPROVAL_REQUIRED_409
                        else "Blocked Pre-Payment"
                    )
                ),
                detail=result.reason,
                metadata=result.details,
            )
        )

        if not result.allowed and raise_on_block:
            if result.verdict == CheckVerdict.REAPPROVAL_REQUIRED_409:
                raise ReapprovalRequiredError(result.reason, details=result.details)
            raise AuthorizationBlockedError(
                result.reason,
                verdict=result.verdict,
                http_status=result.http_status,
                details=result.details,
            )
        return result

    def approve_price_override(self, session_id: str, new_max_total: float) -> None:
        """Called strictly after explicit human confirmation of an HTTP 409 pause."""
        session = self.get_session(session_id)
        session.approved_override_total = new_max_total
        self.telemetry.emit(
            TelemetryEvent(
                env=self.env,
                session_id=session_id,
                intent_id=session.brief.intent_id,
                order_id=session.order_id,
                plane="authorization",
                stage="customer_reapproved",
                verdict=CheckVerdict.ALLOWED,
                title=f"Customer Re-Approved ${new_max_total:.2f}",
                detail="Explicit customer re-approval recorded for price-hike continuation.",
            )
        )

    def check_idempotency(
        self, session_id: str, idempotency_key: str
    ) -> CaptureRecord | None:
        """
        Check 2A: Call BEFORE invoking PayPal capture.
        Returns an existing CaptureRecord if this checkout was already captured,
        preventing double charges on network drops/retries.
        """
        session = self.get_session(session_id)
        existing = session.captures_by_key.get(idempotency_key)
        if existing is not None:
            self.telemetry.emit(
                TelemetryEvent(
                    env=self.env,
                    session_id=session_id,
                    intent_id=session.brief.intent_id,
                    order_id=existing.order_id,
                    capture_id=existing.capture_id,
                    plane="financial",
                    stage="idempotency_hit",
                    verdict=CheckVerdict.BLOCKED_DUPLICATE_CAPTURE,
                    title="Duplicate Retry Blocked (Check 2)",
                    detail=(
                        f"Idempotency key '{idempotency_key}' already captured as "
                        f"{existing.capture_id} (${existing.amount:.2f}). Returned cached receipt."
                    ),
                )
            )
        return existing

    def record_capture(
        self,
        session_id: str,
        provider: str,
        capture_id: str,
        amount: float,
        idempotency_key: str,
    ) -> CaptureRecord:
        """Check 2B: Reconcile actual PSP capture amount against authoritative store quote."""
        session = self.get_session(session_id)

        if idempotency_key in session.captures_by_key:
            return self.check_idempotency(session_id, idempotency_key)  # type: ignore[return-value]

        if session.last_quoted_total is not None and Decimal(str(round(amount, 2))) != Decimal(
            str(round(session.last_quoted_total, 2))
        ):
            self.telemetry.emit(
                TelemetryEvent(
                    env=self.env,
                    session_id=session_id,
                    intent_id=session.brief.intent_id,
                    order_id=session.order_id,
                    capture_id=capture_id,
                    plane="financial",
                    stage="capture_reconciliation",
                    verdict=CheckVerdict.BLOCKED_CAPTURE_MISMATCH,
                    title="Capture Amount Mismatch",
                    detail=(
                        f"Provider captured ${amount:.2f} but authoritative store quote was "
                        f"${session.last_quoted_total:.2f}."
                    ),
                )
            )
            raise FinancialGuardError(
                "Captured amount does not match authoritative store quote.",
                verdict=CheckVerdict.BLOCKED_CAPTURE_MISMATCH,
                http_status=409,
            )

        record = CaptureRecord(
            order_id=session.order_id or f"ord_{uuid4().hex[:8]}",
            provider=provider,
            capture_id=capture_id,
            idempotency_key=idempotency_key,
            amount=round(amount, 2),
        )
        session.captures_by_key[idempotency_key] = record

        self.telemetry.emit(
            TelemetryEvent(
                env=self.env,
                session_id=session_id,
                intent_id=session.brief.intent_id,
                order_id=record.order_id,
                capture_id=capture_id,
                plane="financial",
                stage="capture_reconciled",
                verdict=CheckVerdict.ALLOWED,
                title=f"Capture Verified (${record.amount:.2f})",
                detail=f"{provider} capture {capture_id} matched store quote exactly.",
            )
        )
        return record

    def process_webhook(
        self, session_id: str, webhook_event_id: str, event_type: str
    ) -> bool:
        """
        Check 2C: Webhook deduplication.
        Returns True if new (process it), False if duplicate replay (ignore safely).
        """
        session = self.get_session(session_id)
        if webhook_event_id in session.seen_webhooks:
            self.telemetry.emit(
                TelemetryEvent(
                    env=self.env,
                    session_id=session_id,
                    intent_id=session.brief.intent_id,
                    order_id=session.order_id,
                    webhook_event_id=webhook_event_id,
                    plane="financial",
                    stage="webhook_dedup",
                    verdict=CheckVerdict.WEBHOOK_REPLAY_IGNORED,
                    title="Duplicate Webhook Ignored",
                    detail=f"Ignored replayed webhook {webhook_event_id} ({event_type}).",
                )
            )
            return False

        session.seen_webhooks.add(webhook_event_id)
        self.telemetry.emit(
            TelemetryEvent(
                env=self.env,
                session_id=session_id,
                intent_id=session.brief.intent_id,
                order_id=session.order_id,
                webhook_event_id=webhook_event_id,
                plane="financial",
                stage="webhook_applied",
                verdict=CheckVerdict.ALLOWED,
                title=f"Webhook Applied ({event_type})",
                detail=f"Processed unique webhook {webhook_event_id}.",
            )
        )
        return True