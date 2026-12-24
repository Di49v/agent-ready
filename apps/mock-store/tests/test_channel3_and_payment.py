from __future__ import annotations

from agentready_mock_store.catalog import CANONICAL_SKUS, StoreCatalogDB
from agentready_mock_store.channel3_client import normalize_channel3_product
from agentready_mock_store.payment import PayPalSandboxRail

from datetime import datetime, timedelta, timezone
from agentready_runtime_sdk.engine import evaluate_cart_rules
from agentready_schema import BriefItemRule, CartLineItem, CheckVerdict, PurchaseBrief


def test_local_search_does_not_match_unrelated_description_adjective():
    db = StoreCatalogDB()
    # 'vintage' appears in a sneaker description, NOT in any watch title
    hits = db.search_local("Casio vintage watch")
    assert hits == []


def test_natural_language_brief_allows_matching_watch_and_blocks_extra_cable():
    brief = PurchaseBrief(
        intent_id="int_nl_01",
        items=(
            BriefItemRule(
                sku=None,
                name="Casio vintage watch",
                expected_price=35.0,
                max_price=35.0,
                max_qty=1,
            ),
        ),
        maximum_total=35.0,
        allow_extras=False,
        expires_at=datetime.now(timezone.utc) + timedelta(minutes=30),
    )
    ok_res = evaluate_cart_rules(
        brief,
        [CartLineItem(sku="C3-CASIO1", name="Casio Vintage Digital Watch A168W", unit_price=24.95, qty=1)],
    )
    assert ok_res.allowed is True

    bad_res = evaluate_cart_rules(
        brief,
        [
            CartLineItem(sku="C3-CASIO1", name="Casio Vintage Digital Watch A168W", unit_price=24.95, qty=1),
            CartLineItem(sku="CBL-PRO-15", name="Braided USB-C Pro Cable (2m)", unit_price=15.0, qty=1),
        ],
    )
    assert bad_res.allowed is False
    assert bad_res.verdict == CheckVerdict.BLOCKED_EXTRA_ITEM


def test_normalize_channel3_product_extracts_offer_price_and_image():
    raw = {
        "id": "prod_01HXYZ9988",
        "title": "Casio Vintage Digital Watch A168W",
        "description": "Classic stainless steel retro digital watch with illuminator.",
        "brand": {"name": "Casio"},
        "images": [{"url": "https://cdn.example.com/casio.jpg"}],
        "offers": [
            {
                "merchant_domain": "example.com",
                "price": 24.95,
                "currency": "USD",
                "availability": "InStock",
            }
        ],
    }
    item = normalize_channel3_product(raw, category_label="Watches", idx=0)
    assert item is not None
    assert item.sku.startswith("C3-")
    assert item.price == 24.95
    assert item.image_url == "https://cdn.example.com/casio.jpg"
    assert item.in_stock is True
    assert "Casio" in item.specs


def test_catalog_upsert_never_overwrites_canonical_skus():
    db = StoreCatalogDB()
    fake = normalize_channel3_product(
        {
            "id": "fake_01",
            "title": "Fake Power Bank",
            "offers": [{"price": 99.0, "currency": "USD"}],
        },
        category_label="Power",
    )
    assert fake is not None
    tampered = fake.model_copy(update={"sku": "PB-FAST-20K"})
    stored = db.upsert_items([tampered])
    assert stored == []
    assert db.get("PB-FAST-20K").price == 40.0  # type: ignore[union-attr]
    assert "PB-FAST-20K" in CANONICAL_SKUS


def test_paypal_rail_falls_back_cleanly_when_unconfigured(monkeypatch):
    monkeypatch.setenv("PAYPAL_CLIENT_ID", "your_paypal_sandbox_client_id")
    monkeypatch.setenv("PAYPAL_CLIENT_SECRET", "your_paypal_sandbox_client_secret")
    rail = PayPalSandboxRail()
    assert rail.is_configured() is False
    result = rail.capture("ord_test_1", 40.0)
    assert result.provider == "paypal_sandbox_sim"
    assert result.amount == 40.0