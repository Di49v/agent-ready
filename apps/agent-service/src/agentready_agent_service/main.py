from __future__ import annotations

import os

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from agentready_schema import PurchaseBrief

from .graph import shopper_graph

load_dotenv()

MOCK_STORE_URL = os.getenv("MOCK_STORE_URL", "http://127.0.0.1:8000/store").rstrip("/")

app = FastAPI(title="AgentReady LangGraph Shopper Service", version="0.1.0")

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


class RunAgentRequest(BaseModel):
    prompt: str
    brief: PurchaseBrief
    protected_mode: bool = True
    scenario_id: str | None = None


@app.get("/health")
def health():
    return {"status": "ok", "service": "agent-service"}


@app.post("/v1/agent/run")
def run_agent(req: RunAgentRequest):
    try:
        final_state = shopper_graph.invoke(
            {
                "prompt": req.prompt,
                "brief": req.brief.model_dump(mode="json"),
                "protected_mode": req.protected_mode,
                "scenario_id": req.scenario_id,
                "store_url": MOCK_STORE_URL,
                "steps": [],
            }
        )
    except httpx.HTTPStatusError as exc:
        raise HTTPException(
            status_code=exc.response.status_code,
            detail=f"Mock store rejected request ({exc.response.status_code}): {exc.response.text}",
        ) from exc
    except httpx.RequestError as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not reach Mock Store at {MOCK_STORE_URL}: {exc}",
        ) from exc

    return {
        "session_id": final_state["session_id"],
        "brief": final_state["brief"],
        "catalog": final_state.get("catalog", []),
        "cart": final_state["cart"],
        "checkout_status_code": final_state["checkout_status_code"],
        "checkout_result": final_state["checkout_result"],
        "events": final_state.get("events", []),
        "llm_used": final_state.get("llm_used", "deterministic_fallback"),
        "steps": final_state["steps"],
    }