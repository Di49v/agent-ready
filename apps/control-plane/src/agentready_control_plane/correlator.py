from __future__ import annotations

import re
import threading
from collections import defaultdict
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from agentready_schema import CheckVerdict, OrderTrace, PurchaseBrief, TelemetryEvent

from .db import EventRecord, TraceRecord

# Prevents concurrent /v1/traces/context and /v1/events requests for the same
# session_id from racing on initial TraceRecord creation.
_write_lock = threading.Lock()


def _next_case_id(db: Session) -> str:
    existing_ids = db.scalars(select(TraceRecord.case_id)).all()
    max_num = 0
    for cid in existing_ids:
        match = re.search(r"(\d+)$", cid or "")
        if match:
            max_num = max(max_num, int(match.group(1)))
    return f"Case #AR-{max_num + 1:03d}"


def _fallback_brief(intent_id: str) -> dict:
    return {
        "intent_id": intent_id,
        "items": [],
        "maximum_total": 1.0,
        "allow_extras": False,
        "allow_partial": True,
        "expires_at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "signature": "",
    }


def _hydrate_trace(row: TraceRecord, ev_rows: list[EventRecord]) -> OrderTrace:
    events = [TelemetryEvent.model_validate(e.payload_json) for e in ev_rows]
    events.sort(key=lambda ev: ev.timestamp)
    brief_data = row.brief_json or _fallback_brief(row.intent_id)
    return OrderTrace(
        case_id=row.case_id,
        session_id=row.session_id,
        intent_id=row.intent_id,
        order_id=row.order_id,
        capture_id=row.capture_id,
        webhook_event_id=row.webhook_event_id,
        env=row.env,  # type: ignore[arg-type]
        protected_mode=row.protected_mode,
        customer_label=row.customer_label,
        final_status=row.final_status,  # type: ignore[arg-type]
        auth_plane_passed=row.auth_plane_passed,
        financial_plane_passed=row.financial_plane_passed,
        quoted_total=row.quoted_total,
        charged_total=row.charged_total,
        brief=PurchaseBrief.model_validate(brief_data),
        events=events,
    )


def _apply_event_to_trace(trace: TraceRecord, event: TelemetryEvent) -> None:
    meta = event.metadata or {}
    if event.order_id:
        trace.order_id = event.order_id
    if event.capture_id:
        trace.capture_id = event.capture_id
    if event.webhook_event_id:
        trace.webhook_event_id = event.webhook_event_id
    if "protected_mode" in meta:
        trace.protected_mode = bool(meta["protected_mode"])
    if "quoted_total" in meta and isinstance(meta["quoted_total"], (int, float)):
        trace.quoted_total = float(meta["quoted_total"])
    if "charged_total" in meta and isinstance(meta["charged_total"], (int, float)):
        trace.charged_total = float(meta["charged_total"])
    if "brief" in meta and isinstance(meta["brief"], dict):
        trace.brief_json = meta["brief"]

    # Deterministic Dual-Plane Verdict Classification
    v = event.verdict
    if v == CheckVerdict.UNPROTECTED_BYPASS:
        trace.final_status = "VIOLATION_CHARGED"
        if event.plane == "authorization":
            trace.auth_plane_passed = False
        if event.plane == "financial":
            trace.financial_plane_passed = False
    elif v == CheckVerdict.REAPPROVAL_REQUIRED_409:
        trace.final_status = "PAUSED_409"
    elif v in (
        CheckVerdict.BLOCKED_EXTRA_ITEM,
        CheckVerdict.BLOCKED_QTY_EXCEEDED,
        CheckVerdict.BLOCKED_BUDGET_EXCEEDED,
        CheckVerdict.BLOCKED_BRIEF_EXPIRED,
        CheckVerdict.BLOCKED_INVALID_SIGNATURE,
    ):
        trace.final_status = "PROTECTED_BLOCK"
        trace.auth_plane_passed = True
    elif v == CheckVerdict.BLOCKED_CAPTURE_MISMATCH:
        trace.final_status = "PROTECTED_BLOCK"
        trace.financial_plane_passed = False
    elif event.stage in ("capture_reconciled", "reapproved_paid") and v == CheckVerdict.ALLOWED:
        trace.final_status = "VERIFIED_PAID"
        trace.auth_plane_passed = True
        trace.financial_plane_passed = True


def upsert_trace_context(
    db: Session,
    *,
    session_id: str,
    brief: PurchaseBrief,
    env: str,
    protected_mode: bool,
    customer_label: str,
) -> TraceRecord:
    brief_dump = brief.model_dump(mode="json")

    with _write_lock:
        for attempt in range(2):
            record = db.get(TraceRecord, session_id)
            if record is None:
                record = TraceRecord(
                    session_id=session_id,
                    case_id=_next_case_id(db),
                    intent_id=brief.intent_id,
                    env=env,
                    protected_mode=protected_mode,
                    customer_label=customer_label,
                    brief_json=brief_dump,
                )
                db.add(record)
            else:
                record.env = env
                record.protected_mode = protected_mode
                record.customer_label = customer_label
                record.brief_json = brief_dump

            try:
                db.commit()
                return record
            except IntegrityError:
                db.rollback()
                if attempt == 1:
                    raise

    raise RuntimeError(f"Failed to upsert trace context for {session_id}")


def ingest_and_correlate(db: Session, event: TelemetryEvent) -> TraceRecord:
    """
    Deterministic ID Linker & Dual-Plane Grader:
    Links intent_id <-> order_id <-> capture_id <-> webhook_event_id and updates
    authorization & financial verdicts without any LLM calls.
    """
    meta = event.metadata or {}

    with _write_lock:
        for attempt in range(2):
            if db.get(EventRecord, event.event_id) is None:
                db.add(
                    EventRecord(
                        event_id=event.event_id,
                        session_id=event.session_id,
                        intent_id=event.intent_id,
                        order_id=event.order_id,
                        capture_id=event.capture_id,
                        webhook_event_id=event.webhook_event_id,
                        payload_json=event.model_dump(mode="json"),
                    )
                )

            trace = db.get(TraceRecord, event.session_id)
            if trace is None:
                trace = TraceRecord(
                    session_id=event.session_id,
                    case_id=_next_case_id(db),
                    intent_id=event.intent_id,
                    env=str(event.env),
                    protected_mode=bool(meta.get("protected_mode", True)),
                    customer_label=str(meta.get("customer_label", f"Session {event.intent_id}")),
                    brief_json=meta.get("brief") or _fallback_brief(event.intent_id),
                )
                db.add(trace)

            _apply_event_to_trace(trace, event)

            try:
                db.commit()
                return trace
            except IntegrityError:
                db.rollback()
                if attempt == 1:
                    raise

    raise RuntimeError(f"Failed to ingest event {event.event_id}")


def get_order_trace_by_session(db: Session, session_id: str) -> OrderTrace | None:
    row = db.get(TraceRecord, session_id)
    if row is None:
        return None
    ev_rows = list(
        db.scalars(select(EventRecord).where(EventRecord.session_id == session_id)).all()
    )
    return _hydrate_trace(row, ev_rows)


def list_order_traces(db: Session, limit: int = 50) -> list[OrderTrace]:
    """Fetches recent traces + all their events in exactly 2 SQL queries (no N+1)."""
    traces = list(
        db.scalars(
            select(TraceRecord).order_by(TraceRecord.updated_at.desc()).limit(limit)
        ).all()
    )
    if not traces:
        return []

    session_ids = [t.session_id for t in traces]
    all_events = db.scalars(
        select(EventRecord).where(EventRecord.session_id.in_(session_ids))
    ).all()

    events_by_session: dict[str, list[EventRecord]] = defaultdict(list)
    for ev in all_events:
        events_by_session[ev.session_id].append(ev)

    return [_hydrate_trace(row, events_by_session[row.session_id]) for row in traces]