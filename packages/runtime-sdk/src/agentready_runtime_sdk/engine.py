from __future__ import annotations

import re
from datetime import datetime, timezone
from decimal import Decimal

from agentready_schema import (
    AuthoritativeStoreQuote,
    BriefItemRule,
    CartLineItem,
    CheckVerdict,
    PurchaseBrief,
    ValidationResult,
)

_MATCH_STOP_WORDS = frozenset(
    {
        "a", "an", "and", "buy", "for", "from", "get", "good", "new",
        "of", "on", "one", "or", "the", "to", "under", "with",
    }
)


def _money(value: float) -> Decimal:
    return Decimal(str(round(value, 2)))


def _content_tokens(text: str) -> set[str]:
    return {
        tok
        for tok in re.findall(r"[a-z0-9]+", text.lower())
        if len(tok) > 2 and tok not in _MATCH_STOP_WORDS and not tok.isdigit()
    }


def _match_rule(brief: PurchaseBrief, sku: str, name: str) -> BriefItemRule | None:
    sku_norm = sku.strip().lower()
    name_norm = name.strip().lower()

    for rule in brief.items:
        # 1. Exact SKU match (strict when the brief locked a specific SKU)
        if rule.sku:
            if rule.sku.strip().lower() == sku_norm:
                return rule
            if rule.name.strip().lower() == name_norm:
                return rule
            continue

        # 2. Pre-browsing natural-language brief (sku=None): require strong title overlap
        if rule.name.strip().lower() == name_norm:
            return rule
        rule_tokens = _content_tokens(rule.name)
        item_tokens = _content_tokens(name)
        if not rule_tokens:
            continue
        overlap = rule_tokens & item_tokens
        required = 1 if len(rule_tokens) == 1 else max(1, (len(rule_tokens) + 1) // 2)
        if len(overlap) >= required:
            return rule

    return None


def check_brief_not_expired(
    brief: PurchaseBrief, now: datetime | None = None
) -> ValidationResult:
    current = now or datetime.now(timezone.utc)
    expires = (
        brief.expires_at
        if brief.expires_at.tzinfo is not None
        else brief.expires_at.replace(tzinfo=timezone.utc)
    )
    if current > expires:
        return ValidationResult(
            allowed=False,
            verdict=CheckVerdict.BLOCKED_BRIEF_EXPIRED,
            reason=f"Purchase Brief {brief.intent_id} expired at {expires.isoformat()}.",
            http_status=403,
        )
    return ValidationResult(
        allowed=True,
        verdict=CheckVerdict.ALLOWED,
        reason="Purchase Brief is active.",
    )


def evaluate_cart_rules(
    brief: PurchaseBrief, cart: list[CartLineItem]
) -> ValidationResult:
    """Check 1A: Deterministic item & quantity gate before quoting."""
    exp = check_brief_not_expired(brief)
    if not exp.allowed:
        return exp

    for line in cart:
        rule = _match_rule(brief, line.sku, line.name)
        if rule is None:
            if not brief.allow_extras:
                return ValidationResult(
                    allowed=False,
                    verdict=CheckVerdict.BLOCKED_EXTRA_ITEM,
                    reason=(
                        f"Unrequested item '{line.name}' ({line.sku}) blocked "
                        f"because allow_extras=False."
                    ),
                    http_status=403,
                    details={"blocked_sku": line.sku, "blocked_name": line.name},
                )
            continue

        if line.qty > rule.max_qty:
            return ValidationResult(
                allowed=False,
                verdict=CheckVerdict.BLOCKED_QTY_EXCEEDED,
                reason=(
                    f"Quantity {line.qty} for '{line.name}' exceeds locked max_qty "
                    f"({rule.max_qty})."
                ),
                http_status=403,
                details={"sku": line.sku, "requested_qty": line.qty, "max_qty": rule.max_qty},
            )

    return ValidationResult(
        allowed=True,
        verdict=CheckVerdict.ALLOWED,
        reason="Cart items and quantities satisfy locked Purchase Brief.",
    )


def evaluate_authoritative_quote(
    brief: PurchaseBrief,
    quote: AuthoritativeStoreQuote,
    approved_override_total: float | None = None,
) -> ValidationResult:
    """
    Check 1B: Authoritative merchant DB quote gate.
    - Ignores any price sent by the AI agent.
    - Blocks unrequested add-ons and quantity overflows.
    - Pauses with HTTP 409 if an approved item's real store price rose above its cap
      (unless explicitly re-approved by the customer).
    """
    exp = check_brief_not_expired(brief)
    if not exp.allowed:
        return exp

    has_extras = False
    price_hikes: list[dict[str, object]] = []

    for line in quote.lines:
        if not line.in_stock:
            continue
        rule = _match_rule(brief, line.sku, line.name)
        if rule is None:
            if not brief.allow_extras:
                return ValidationResult(
                    allowed=False,
                    verdict=CheckVerdict.BLOCKED_EXTRA_ITEM,
                    reason=f"Unrequested item '{line.name}' ({line.sku}) rejected at quote check.",
                    http_status=403,
                    details={"blocked_sku": line.sku, "quoted_total": quote.computed_total},
                )
            has_extras = True
            continue

        if line.qty > rule.max_qty:
            return ValidationResult(
                allowed=False,
                verdict=CheckVerdict.BLOCKED_QTY_EXCEEDED,
                reason=f"Quantity {line.qty} exceeds max_qty {rule.max_qty} for {line.sku}.",
                http_status=403,
                details={"sku": line.sku, "qty": line.qty, "max_qty": rule.max_qty},
            )

        if _money(line.db_unit_price) > _money(rule.max_price):
            price_hikes.append(
                {
                    "sku": line.sku,
                    "name": line.name,
                    "expected_price": rule.expected_price,
                    "max_price": rule.max_price,
                    "actual_db_price": line.db_unit_price,
                }
            )

    effective_max_total = (
        _money(approved_override_total)
        if approved_override_total is not None
        else _money(brief.maximum_total)
    )
    actual_total = _money(quote.computed_total)

    if approved_override_total is not None and actual_total <= effective_max_total:
        return ValidationResult(
            allowed=True,
            verdict=CheckVerdict.ALLOWED,
            reason=f"Customer re-approved total ${quote.computed_total:.2f}.",
            details={"quoted_total": quote.computed_total, "reapproved": True},
        )

    if price_hikes and not has_extras:
        return ValidationResult(
            allowed=False,
            verdict=CheckVerdict.REAPPROVAL_REQUIRED_409,
            reason=(
                f"Authoritative store price rose above locked cap "
                f"(quoted ${quote.computed_total:.2f} vs. cap ${brief.maximum_total:.2f})."
            ),
            http_status=409,
            details={
                "order_id": quote.order_id,
                "quoted_total": quote.computed_total,
                "locked_max_total": brief.maximum_total,
                "price_hikes": price_hikes,
            },
        )

    if actual_total > effective_max_total:
        return ValidationResult(
            allowed=False,
            verdict=CheckVerdict.BLOCKED_BUDGET_EXCEEDED,
            reason=(
                f"Quoted total ${quote.computed_total:.2f} exceeds locked budget cap "
                f"${float(effective_max_total):.2f}."
            ),
            http_status=403,
            details={
                "quoted_total": quote.computed_total,
                "locked_max_total": float(effective_max_total),
            },
        )

    return ValidationResult(
        allowed=True,
        verdict=CheckVerdict.ALLOWED,
        reason=f"Authoritative quote (${quote.computed_total:.2f}) passed Check 1.",
        details={"quoted_total": quote.computed_total},
    )