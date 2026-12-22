from __future__ import annotations

import os
from dataclasses import dataclass
from uuid import uuid4

import httpx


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
    Real PayPal Sandbox Orders v2 integration (OAuth2 + Order Create).
    Falls back cleanly to LocalPaymentSimulator if sandbox credentials are missing.
    """

    def __init__(self) -> None:
        self.client_id = os.getenv("PAYPAL_CLIENT_ID", "")
        self.client_secret = os.getenv("PAYPAL_CLIENT_SECRET", "")
        self.base_url = os.getenv("PAYPAL_BASE_URL", "https://api-m.sandbox.paypal.com").rstrip("/")
        self._fallback = LocalPaymentSimulator()

    def _is_configured(self) -> bool:
        return (
            bool(self.client_id)
            and bool(self.client_secret)
            and not self.client_id.startswith("your_")
        )

    def _get_access_token(self) -> str:
        with httpx.Client(timeout=8.0) as client:
            resp = client.post(
                f"{self.base_url}/v1/oauth2/token",
                auth=(self.client_id, self.client_secret),
                data={"grant_type": "client_credentials"},
            )
            resp.raise_for_status()
            return resp.json()["access_token"]

    def capture(self, order_id: str, amount: float) -> PaymentCaptureResult:
        if not self._is_configured():
            return self._fallback.capture(order_id, amount)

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
                            "amount": {"currency_code": "USD", "value": f"{amount:.2f}"},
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


def build_payment_rail():
    mode = os.getenv("PAYMENT_MODE", "simulator").lower()
    if mode == "paypal_sandbox":
        return PayPalSandboxRail()
    return LocalPaymentSimulator()