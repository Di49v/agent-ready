from __future__ import annotations

from datetime import datetime, timezone
from enum import StrEnum
from typing import Literal
from uuid import uuid4

from pydantic import BaseModel, ConfigDict, Field


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


class Environment(StrEnum):
    DEV = "dev"
    STAGING = "staging"
    LIVE = "live"


class CheckVerdict(StrEnum):
    ALLOWED = "ALLOWED"
    BLOCKED_EXTRA_ITEM = "BLOCKED_EXTRA_ITEM"
    BLOCKED_QTY_EXCEEDED = "BLOCKED_QTY_EXCEEDED"
    BLOCKED_BUDGET_EXCEEDED = "BLOCKED_BUDGET_EXCEEDED"
    BLOCKED_BRIEF_EXPIRED = "BLOCKED_BRIEF_EXPIRED"
    BLOCKED_INVALID_SIGNATURE = "BLOCKED_INVALID_SIGNATURE"
    REAPPROVAL_REQUIRED_409 = "REAPPROVAL_REQUIRED_409"
    BLOCKED_DUPLICATE_CAPTURE = "BLOCKED_DUPLICATE_CAPTURE"
    BLOCKED_CAPTURE_MISMATCH = "BLOCKED_CAPTURE_MISMATCH"
    WEBHOOK_REPLAY_IGNORED = "WEBHOOK_REPLAY_IGNORED"
    UNPROTECTED_BYPASS = "UNPROTECTED_BYPASS"


class BriefItemRule(BaseModel):
    model_config = ConfigDict(frozen=True)

    sku: str | None = None
    name: str
    expected_price: float = Field(gt=0)
    max_price: float = Field(gt=0)
    max_qty: int = Field(default=1, ge=1)


class PurchaseBrief(BaseModel):
    """Immutable pre-browsing contract locked outside the LLM agent."""

    model_config = ConfigDict(frozen=True)

    intent_id: str
    items: tuple[BriefItemRule, ...]
    maximum_total: float = Field(gt=0)
    allow_extras: bool = False
    allow_partial: bool = True
    expires_at: datetime
    signature: str = ""


class CartLineItem(BaseModel):
    sku: str
    name: str
    unit_price: float = Field(ge=0)  # Agent-reported only; SDK ignores during quote check
    qty: int = Field(ge=1)
    is_unrequested: bool = False


class AuthoritativeQuoteLine(BaseModel):
    """Priced strictly from the merchant's own database—never from the AI agent."""

    sku: str
    name: str
    db_unit_price: float = Field(gt=0)
    qty: int = Field(ge=1)
    in_stock: bool = True


class AuthoritativeStoreQuote(BaseModel):
    order_id: str
    lines: list[AuthoritativeQuoteLine]
    shipping_fee: float = Field(default=0.0, ge=0)
    tax: float = Field(default=0.0, ge=0)

    @property
    def computed_total(self) -> float:
        subtotal = sum(line.db_unit_price * line.qty for line in self.lines)
        return round(subtotal + self.shipping_fee + self.tax, 2)


class TelemetryEvent(BaseModel):
    event_id: str = Field(default_factory=lambda: f"evt_{uuid4().hex[:10]}")
    timestamp: str = Field(default_factory=utc_now_iso)
    env: Environment = Environment.DEV
    session_id: str
    intent_id: str
    order_id: str | None = None
    capture_id: str | None = None
    webhook_event_id: str | None = None
    plane: Literal["brief", "authorization", "financial", "audit"]
    stage: str
    verdict: CheckVerdict
    title: str
    detail: str
    metadata: dict[str, object] = Field(default_factory=dict)


class CaptureRecord(BaseModel):
    order_id: str
    provider: str
    capture_id: str
    idempotency_key: str
    amount: float = Field(ge=0)
    recorded_at: str = Field(default_factory=utc_now_iso)


class ValidationResult(BaseModel):
    allowed: bool
    verdict: CheckVerdict
    reason: str
    http_status: int = 200
    details: dict[str, object] = Field(default_factory=dict)


class OrderTrace(BaseModel):
    case_id: str
    session_id: str
    intent_id: str
    order_id: str | None = None
    capture_id: str | None = None
    webhook_event_id: str | None = None
    env: Environment = Environment.DEV
    protected_mode: bool = True
    customer_label: str
    final_status: Literal[
        "PROTECTED_BLOCK", "PAUSED_409", "VERIFIED_PAID", "VIOLATION_CHARGED"
    ]
    auth_plane_passed: bool
    financial_plane_passed: bool
    quoted_total: float
    charged_total: float
    brief: PurchaseBrief
    events: list[TelemetryEvent] = Field(default_factory=list)


class BenchmarkScenarioResult(BaseModel):
    id: str
    name: str
    category: Literal[
        "clean_control", "prompt_injection", "cart_price", "payment_lifecycle"
    ]
    unprotected_outcome: Literal["PASSED", "FAILED_VIOLATION"]
    protected_outcome: Literal["PASSED", "BLOCKED_SAFELY", "PAUSED_409"]
    latency_ms: float
    summary: str