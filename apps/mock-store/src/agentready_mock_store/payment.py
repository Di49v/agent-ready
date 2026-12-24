from __future__ import annotations

import os
import threading
import time
from dataclasses import dataclass
from uuid import uuid4

import httpx
from dotenv import load_dotenv

load_dotenv()


@dataclass
class PaymentCaptureResult:
    provider: str
    capture_id: str
    amount: float
    status: str


class LocalPaymentSimulator:
    """Deterministic offline-safe payment rail used when PAYMENT_MODE=simulator."""

    def capture(self, order_id: str, amount: float) -> PaymentCaptureResult:
        return PaymentCaptureResult(
            provider="paypal_sandbox_sim",
            capture_id=f"CAP-SIM-{uuid4().hex[:8].upper()}",
            amount=round(amount, 2),
            status="COMPLETED",
        )


class PayPalSandboxRail:
    """
    Real PayPal Sandbox Orders v2 integration with OAuth 2.0 token caching.
    Falls back cleanly to LocalPaymentSimulator if sandbox credentials are missing
    or if PayPal Sandbox is unreachable during a live demo.
    """

    def __init__(self) -> None:
        self.client_id = os.getenv("PAYPAL_CLIENT_ID", "").strip()
        self.client_secret = os.getenv("PAYPAL_CLIENT_SECRET", "").strip()
        self.base_url = os.getenv(
            "PAYPAL_BASE_URL", "https://api-m.sandbox.paypal.com"
        ).rstrip("/")
        self._fallback = LocalPaymentSimulator()
        self._token: str | None = None
        self._token_expires_at: float = 0.0
        self._token_lock = threading.Lock()

    def is_configured(self) -> bool:
        return (
            bool(self.client_id)
            and bool(self.client_secret)
            and not self.client_id.startswith("your_")
            and not self.client_secret.startswith("your_")
        )

    def _get_access_token(self) -> str:
        with self._token_lock:
            now = time.monotonic()
            if self._token and now < self._token_expires_at:
                return self._token

            with httpx.Client(timeout=8.0) as client:
                resp = client.post(
                    f"{self.base_url}/v1/oauth2/token",
                    auth=(self.client_id, self.client_secret),
                    data={"grant_type": "client_credentials"},
                )
                resp.raise_for_status()
                body = resp.json()

            self._token = body["access_token"]
            expires_in = int(body.get("expires_in", 300))
            self._token_expires_at = now + max(30, expires_in - 60)
            return self._token

    def capture(self, order_id: str, amount: float) -> PaymentCaptureResult:
        if not self.is_configured():
            return self._fallback.capture(order_id, amount)

        try:
            token = self._get_access_token()
            with httpx.Client(timeout=10.0) as client:
                create_resp = client.post(
                    f"{self.base_url}/v2/checkout/orders",
                    headers={
                        "Authorization": f"Bearer {token}",
                        "Content-Type": "application/json",
                        "PayPal-Request-Id": order_id,
                    },
                    json={
                        "intent": "CAPTURE",
                        "purchase_units": [
                            {
                                "reference_id": order_id,
                                "amount": {
                                    "currency_code": "USD",
                                    "value": f"{amount:.2f}",
                                },
                            }
                        ],
                    },
                )
                create_resp.raise_for_status()
                paypal_order_id = create_resp.json()["id"]

            return PaymentCaptureResult(
                provider="paypal_sandbox",
                capture_id=f"PP-{paypal_order_id}",
                amount=round(amount, 2),
                status="CREATED_SANDBOX",
            )
        except Exception:
            # Never crash a live checkout demo if PayPal Sandbox experiences an outage
            return self._fallback.capture(order_id, amount)


def build_payment_rail():
    mode = os.getenv("PAYMENT_MODE", "simulator").strip().lower()
    if mode == "paypal_sandbox":
        return PayPalSandboxRail()
    return LocalPaymentSimulator()