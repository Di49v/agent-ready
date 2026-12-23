from __future__ import annotations

import queue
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
    Ordered, fail-open async event emitter:
    - Always stores sanitized events in an in-memory buffer for local inspection/tests.
    - Uses a single FIFO background worker + keep-alive HTTP client so events arrive at
      the Control Plane in exact chronological order without slowing down checkout.
    """

    def __init__(
        self,
        control_plane_url: str | None = None,
        api_key: str | None = None,
        timeout_sec: float = 5.0,
        max_queue_size: int = 1000,
    ) -> None:
        self.control_plane_url = control_plane_url.rstrip("/") if control_plane_url else None
        self.api_key = api_key
        self.timeout_sec = timeout_sec
        self.buffer: list[TelemetryEvent] = []
        self._lock = threading.Lock()
        self._queue: queue.Queue[TelemetryEvent] = queue.Queue(maxsize=max_queue_size)

        if self.control_plane_url:
            worker = threading.Thread(target=self._worker_loop, daemon=True)
            worker.start()

    def emit(self, event: TelemetryEvent) -> TelemetryEvent:
        safe_event = event.model_copy(
            update={"metadata": redact_sensitive(event.metadata)}
        )
        with self._lock:
            self.buffer.append(safe_event)

        if self.control_plane_url:
            try:
                self._queue.put_nowait(safe_event)
            except queue.Full:
                # Fail-open: drop oldest telemetry overflow rather than blocking checkout
                pass
        return safe_event

    def _worker_loop(self) -> None:
        assert self.control_plane_url is not None
        headers = {"Content-Type": "application/json"}
        if self.api_key:
            headers["X-AgentReady-Key"] = self.api_key

        with httpx.Client(timeout=self.timeout_sec) as client:
            while True:
                event = self._queue.get()
                try:
                    client.post(
                        f"{self.control_plane_url}/v1/events",
                        json=event.model_dump(mode="json"),
                        headers=headers,
                    )
                except Exception:
                    # Strict fail-open telemetry: Control Plane outage never interrupts checkout
                    pass
                finally:
                    self._queue.task_done()