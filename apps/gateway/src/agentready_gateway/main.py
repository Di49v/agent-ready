from __future__ import annotations

import os
from contextlib import asynccontextmanager

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

load_dotenv()

# Configure internal loopback URLs BEFORE importing sub-apps (which read env at import time)
PORT = os.getenv("PORT", "8000")
os.environ.setdefault("MOCK_STORE_URL", f"http://127.0.0.1:{PORT}/store")
os.environ.setdefault("CONTROL_PLANE_URL", f"http://127.0.0.1:{PORT}/control-plane")

from agentready_agent_service.main import app as agent_app  # noqa: E402
from agentready_control_plane.db import init_db  # noqa: E402
from agentready_control_plane.main import app as control_plane_app  # noqa: E402
from agentready_mock_store.main import app as mock_store_app  # noqa: E402

ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "ALLOWED_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000"
    ).split(",")
    if origin.strip()
]


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Mounted sub-apps do not trigger their own lifespan hooks in FastAPI
    init_db()
    yield


app = FastAPI(title="AgentReady Unified Gateway", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "gateway",
        "mounts": ["/store", "/control-plane", "/agent"],
    }


app.mount("/store", mock_store_app)
app.mount("/control-plane", control_plane_app)
app.mount("/agent", agent_app)