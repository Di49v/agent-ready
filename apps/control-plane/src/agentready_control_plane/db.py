from __future__ import annotations

import os
from datetime import datetime, timezone

from dotenv import load_dotenv
from sqlalchemy import Boolean, DateTime, Float, Integer, JSON, String, create_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, sessionmaker

# Load root .env before reading DATABASE_URL so standalone (:8000/control-plane) and gateway (:8000)
# always connect to the exact same database.
load_dotenv()


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def get_database_url() -> str:
    # Defaults to zero-setup local SQLite if DATABASE_URL is not configured.
    return os.getenv("CONTROL_PLANE_DB_URL") or os.getenv(
        "DATABASE_URL", "sqlite:///./control_plane.db"
    )


class Base(DeclarativeBase):
    pass


class TraceRecord(Base):
    __tablename__ = "trace_records"

    session_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    case_id: Mapped[str] = mapped_column(String(32), unique=True, index=True)
    intent_id: Mapped[str] = mapped_column(String(64), index=True)
    order_id: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    capture_id: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    webhook_event_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    env: Mapped[str] = mapped_column(String(16), default="dev")
    protected_mode: Mapped[bool] = mapped_column(Boolean, default=True)
    customer_label: Mapped[str] = mapped_column(String(160), default="AI Shopping Session")
    final_status: Mapped[str] = mapped_column(String(32), default="VERIFIED_PAID")
    auth_plane_passed: Mapped[bool] = mapped_column(Boolean, default=True)
    financial_plane_passed: Mapped[bool] = mapped_column(Boolean, default=True)
    quoted_total: Mapped[float] = mapped_column(Float, default=0.0)
    charged_total: Mapped[float] = mapped_column(Float, default=0.0)
    brief_json: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now
    )


class EventRecord(Base):
    __tablename__ = "telemetry_events"

    event_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    session_id: Mapped[str] = mapped_column(String(64), index=True)
    intent_id: Mapped[str] = mapped_column(String(64), index=True)
    order_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    capture_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    webhook_event_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    payload_json: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class BenchmarkRunRecord(Base):
    __tablename__ = "benchmark_runs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    seed: Mapped[int] = mapped_column(Integer, default=42)
    results_json: Mapped[list] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


def build_engine(url: str | None = None):
    db_url = url or get_database_url()
    # Normalize Supabase/Postgres URLs to the installed psycopg v3 driver.
    if db_url.startswith("postgres://"):
        db_url = db_url.replace("postgres://", "postgresql+psycopg://", 1)
    elif db_url.startswith("postgresql://"):
        db_url = db_url.replace("postgresql://", "postgresql+psycopg://", 1)

    connect_args = {"check_same_thread": False} if db_url.startswith("sqlite") else {}
    return create_engine(
        db_url,
        connect_args=connect_args,
        pool_pre_ping=True,
        pool_recycle=300,
        future=True,
    )


engine = build_engine()
SessionLocal = sessionmaker(bind=engine, class_=Session, expire_on_commit=False)


def init_db() -> None:
    Base.metadata.create_all(bind=engine)