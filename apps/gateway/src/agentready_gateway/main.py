from __future__ import annotations

import os
from contextlib import asynccontextmanager

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

load_dotenv()

# In unified gateway mode, all 3 services run inside this single process on PORT.
# Force loopback IPv4 (127.0.0.1) BEFORE importing sub-apps so both local dev (:8000)
# and cloud hosts like Render (dynamic PORT=10000) route internal traffic cleanly
# without Windows localhost/IPv6 lookup stalls.
PORT = os.getenv("PORT", "8000")
if os.getenv("GATEWAY_EXTERNAL_SERVICES", "false").lower() != "true":
    os.environ["MOCK_STORE_URL"] = f"http://127.0.0.1:{PORT}/store"
    os.environ["CONTROL_PLANE_URL"] = f"http://127.0.0.1:{PORT}/control-plane"
    os.environ["AGENT_SERVICE_URL"] = f"http://127.0.0.1:{PORT}/agent"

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
    # Mounted FastAPI sub-apps do not automatically execute their own lifespan hooks.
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