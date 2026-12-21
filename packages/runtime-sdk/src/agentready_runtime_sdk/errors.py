from __future__ import annotations

from agentready_schema import CheckVerdict


class AgentReadyError(Exception):
    def __init__(
        self,
        message: str,
        verdict: CheckVerdict,
        http_status: int = 403,
        details: dict[str, object] | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.verdict = verdict
        self.http_status = http_status
        self.details = details or {}


class BriefVerificationError(AgentReadyError):
    """Raised when a Purchase Brief fails signature verification or is expired."""


class AuthorizationBlockedError(AgentReadyError):
    """Raised by Check 1 when cart/quote violates locked customer rules."""


class ReapprovalRequiredError(AgentReadyError):
    """Raised by Check 1 (HTTP 409) when authoritative price exceeds the locked cap."""

    def __init__(self, message: str, details: dict[str, object]) -> None:
        super().__init__(
            message=message,
            verdict=CheckVerdict.REAPPROVAL_REQUIRED_409,
            http_status=409,
            details=details,
        )


class FinancialGuardError(AgentReadyError):
    """Raised by Check 2 on capture amount mismatch or financial ledger drift."""