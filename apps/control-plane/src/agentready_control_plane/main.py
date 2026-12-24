from __future__ import annotations

import hmac
import os
from contextlib import asynccontextmanager

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from agentready_schema import (
    BenchmarkScenarioResult,
    Environment,
    OrderTrace,
    PurchaseBrief,
    TelemetryEvent,
)

from .correlator import (
    get_order_trace_by_session,
    ingest_and_correlate,
    list_order_traces,
    upsert_trace_context,
)
from .db import BenchmarkRunRecord, EventRecord, SessionLocal, TraceRecord, init_db

load_dotenv()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="AgentReady Control Plane API",
    version="0.1.0",
    lifespan=lifespan,
)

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

VALID_API_KEYS = {
    os.getenv("AGENTREADY_DEV_API_KEY", "ar_dev_local_key_001"): "dev",
    os.getenv("AGENTREADY_STAGING_API_KEY", "ar_stg_local_key_001"): "staging",
    os.getenv("AGENTREADY_LIVE_API_KEY", "ar_live_local_key_001"): "live",
}


def require_api_key(x_agentready_key: str | None = Header(default=None)) -> str:
    if not x_agentready_key:
        raise HTTPException(status_code=401, detail="Missing X-AgentReady-Key header.")
    for valid_key, env_name in VALID_API_KEYS.items():
        if valid_key and hmac.compare_digest(x_agentready_key, valid_key):
            return env_name
    raise HTTPException(status_code=403, detail="Invalid X-AgentReady-Key.")


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


class TraceContextRequest(BaseModel):
    session_id: str
    brief: PurchaseBrief
    env: Environment = Environment.DEV
    protected_mode: bool = True
    customer_label: str = "AI Shopping Session"


class BenchmarkUploadRequest(BaseModel):
    seed: int = 42
    results: list[BenchmarkScenarioResult]


@app.get("/health")
def health():
    return {"status": "ok", "service": "control-plane"}


@app.post("/v1/traces/context")
def register_trace_context(
    req: TraceContextRequest,
    key_env: str = Depends(require_api_key),
    db: Session = Depends(get_db),
):
    rec = upsert_trace_context(
        db,
        session_id=req.session_id,
        brief=req.brief,
        env=key_env,
        protected_mode=req.protected_mode,
        customer_label=req.customer_label,
    )
    return {"case_id": rec.case_id, "session_id": rec.session_id}


@app.post("/v1/events")
def ingest_event(
    event: TelemetryEvent,
    key_env: str = Depends(require_api_key),
    db: Session = Depends(get_db),
):
    tagged_event = event.model_copy(update={"env": Environment(key_env)})
    trace = ingest_and_correlate(db, tagged_event)
    return {"accepted": True, "case_id": trace.case_id, "event_id": event.event_id}


@app.get("/v1/traces", response_model=list[OrderTrace])
def get_traces(limit: int = 50, db: Session = Depends(get_db)):
    return list_order_traces(db, limit=limit)


@app.get("/v1/traces/{session_id}", response_model=OrderTrace)
def get_trace_by_session(session_id: str, db: Session = Depends(get_db)):
    trace = get_order_trace_by_session(db, session_id)
    if trace is None:
        raise HTTPException(status_code=404, detail=f"Trace not found for session {session_id}")
    return trace


@app.post("/v1/benchmarks")
def upload_benchmark(
    req: BenchmarkUploadRequest,
    _key_env: str = Depends(require_api_key),
    db: Session = Depends(get_db),
):
    run = BenchmarkRunRecord(
        seed=req.seed,
        results_json=[r.model_dump(mode="json") for r in req.results],
    )
    db.add(run)
    db.commit()
    db.refresh(run)
    return {"saved": True, "run_id": run.id, "count": len(req.results)}


@app.get("/v1/benchmarks/latest", response_model=list[BenchmarkScenarioResult])
def get_latest_benchmark(db: Session = Depends(get_db)):
    latest = db.scalars(
        select(BenchmarkRunRecord).order_by(BenchmarkRunRecord.id.desc()).limit(1)
    ).first()
    if latest is None:
        return []
    return [BenchmarkScenarioResult.model_validate(item) for item in latest.results_json]


@app.get("/v1/api-keys")
def get_api_keys():
    return [
        {
            "id": "key_dev_1",
            "label": "Local Playground Dev",
            "env": "dev",
            "prefix": "ar_dev_••••_001",
            "last_used": "Active",
            "status": "active",
        },
        {
            "id": "key_stg_1",
            "label": "Staging Test Kit / CI",
            "env": "staging",
            "prefix": "ar_stg_••••_001",
            "last_used": "Active",
            "status": "active",
        },
        {
            "id": "key_live_1",
            "label": "Merchant Production Store",
            "env": "live",
            "prefix": "ar_live_••••_9f8",
            "last_used": "Ready",
            "status": "active",
        },
    ]


@app.post("/v1/admin/reset")
def reset_control_plane(
    _key_env: str = Depends(require_api_key),
    db: Session = Depends(get_db),
):
    db.execute(delete(EventRecord))
    db.execute(delete(TraceRecord))
    db.execute(delete(BenchmarkRunRecord))
    db.commit()
    return {"reset": True}