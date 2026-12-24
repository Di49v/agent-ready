from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

from sqlalchemy.orm import sessionmaker

from agentready_control_plane.correlator import (
    get_order_trace_by_session,
    ingest_and_correlate,
    upsert_trace_context,
)
from agentready_control_plane.db import Base, build_engine
from agentready_schema import BriefItemRule, CheckVerdict, Environment, PurchaseBrief, TelemetryEvent


def test_concurrent_context_and_event_ingest_no_unique_violation(tmp_path):
    db_file = tmp_path / "correlator_race.db"
    eng = build_engine(f"sqlite:///{db_file}")
    Base.metadata.create_all(bind=eng)
    LocalSession = sessionmaker(bind=eng, expire_on_commit=False)

    brief = PurchaseBrief(
        intent_id="int_race_01",
        items=(
            BriefItemRule(
                sku="PB-FAST-20K",
                name="Fast-Charging Power Bank",
                expected_price=40.0,
                max_price=45.0,
                max_qty=1,
            ),
        ),
        maximum_total=45.0,
        allow_extras=False,
        expires_at=datetime.now(timezone.utc) + timedelta(minutes=30),
    )
    event = TelemetryEvent(
        env=Environment.DEV,
        session_id="sess_race_same_id",
        intent_id="int_race_01",
        plane="authorization",
        stage="brief_locked",
        verdict=CheckVerdict.ALLOWED,
        title="Brief Locked Pre-Browsing",
        detail="Locked before browsing.",
    )

    def write_context():
        with LocalSession() as db:
            return upsert_trace_context(
                db,
                session_id="sess_race_same_id",
                brief=brief,
                env="dev",
                protected_mode=True,
                customer_label="Race test",
            )

    def write_event():
        with LocalSession() as db:
            return ingest_and_correlate(db, event)

    with ThreadPoolExecutor(max_workers=2) as pool:
        f1 = pool.submit(write_context)
        f2 = pool.submit(write_event)
        f1.result()
        f2.result()

    with LocalSession() as db:
        trace = get_order_trace_by_session(db, "sess_race_same_id")
        assert trace is not None
        assert len(trace.events) == 1