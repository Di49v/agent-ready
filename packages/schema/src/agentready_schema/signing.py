from __future__ import annotations

import hashlib
import hmac
import json

from .models import PurchaseBrief


def canonical_brief_payload(brief: PurchaseBrief) -> bytes:
    """Deterministic UTF-8 JSON bytes excluding the signature field."""
    raw = brief.model_dump(mode="json", exclude={"signature"})
    encoded = json.dumps(raw, sort_keys=True, separators=(",", ":"))
    return encoded.encode("utf-8")


def sign_brief(brief: PurchaseBrief, secret: str) -> PurchaseBrief:
    """Return a new frozen PurchaseBrief with a valid HMAC-SHA256 signature."""
    digest = hmac.new(
        secret.encode("utf-8"),
        canonical_brief_payload(brief),
        hashlib.sha256,
    ).hexdigest()
    return brief.model_copy(update={"signature": f"hmac_sha256_{digest}"})


def verify_brief_signature(brief: PurchaseBrief, secret: str) -> bool:
    """Constant-time signature check to prevent forgery or mid-flight edits."""
    if not brief.signature.startswith("hmac_sha256_"):
        return False
    expected = sign_brief(brief, secret).signature
    return hmac.compare_digest(brief.signature, expected)