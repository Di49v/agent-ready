from __future__ import annotations

import threading
from typing import Any

import httpx

from agentready_schema import TelemetryEvent

SENSITIVE_KEYS = frozenset(
    {
        "authorization",
        "api_key",
        "card_number",
        "cvv",
        "pan",
        "password",
        "secret",
        "token",
        "paypal_secret",
    }
)


def redact_sensitive(obj: Any) -> Any:
    """Recursively strip secrets before telemetry leaves the merchant backend."""
    if isinstance(obj, dict):
        cleaned: dict[str, Any] = {}
        for k, v in obj.items():
            if any(bad in k.lower() for bad in SENSITIVE_KEYS):
                cleaned[k] = "[REDACTED]"
            else:
                cleaned[k] = redact_sensitive(v)
        return cleaned
    if isinstance(obj, list):
        return [redact_sensitive(item) for item in obj]
    return obj


class TelemetryEmitter:
    """
    Fail-open event emitter:
    - Always stores sanitized events in an in-memory buffer for local inspection/tests.
    - Optionally forwards asynchronously to the Control Plane without ever blocking checkout.
    """

    def __init__(
        self,
        control_plane_url: str | None = None,
        api_key: str | None = None,
        timeout_sec: float = 1.5,
    ) -> None:
        self.control_plane_url = control_plane_url.rstrip("/") if control_plane_url else None
        self.api_key = api_key
        self.timeout_sec = timeout_sec
        self.buffer: list[TelemetryEvent] = []
        self._lock = threading.Lock()

    def emit(self, event: TelemetryEvent) -> TelemetryEvent:
        safe_event = event.model_copy(
            update={"metadata": redact_sensitive(event.metadata)}
        )
        with self._lock:
            self.buffer.append(safe_event)

        if self.control_plane_url:
            thread = threading.Thread(
                target=self._post_fail_open,
                args=(safe_event,),
                daemon=True,
            )
            thread.start()
        return safe_event

    def _post_fail_open(self, event: TelemetryEvent) -> None:
        if not self.control_plane_url:
            return
        headers = {"Content-Type": "application/json"}
        if self.api_key:
            headers["X-AgentReady-Key"] = self.api_key
        try:
            with httpx.Client(timeout=self.timeout_sec) as client:
                client.post(
                    f"{self.control_plane_url}/v1/events",
                    json=event.model_dump(mode="json"),
                    headers=headers,
                )
        except Exception:
            # Strict fail-open telemetry: Control Plane outage never interrupts live checkout
            return