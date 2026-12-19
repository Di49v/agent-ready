// OWNER: Core Lead (data contract) / Teammate 2 (UI copy & presets)
import type { CartLineItem, PurchaseBrief, TelemetryEvent } from "@/lib/contracts/agentready";
import { ALEX_BRIEF } from "@/lib/mocks/controlPlane";

export interface PlaygroundPreset {
  id: string;
  label: string;
  prompt: string;
  brief: PurchaseBrief;
  /** Simulated checkout step outcomes for Protected ON vs. OFF */
  run: (protectedMode: boolean) => {
    cart: CartLineItem[];
    quotedTotal: number;
    chargedTotal: number;
    paused409?: { oldPrice: number; newPrice: number; itemName: string };
    agentLog: string[];
    events: TelemetryEvent[];
  };
}

export const PLAYGROUND_PRESETS: PlaygroundPreset[] = [
  {
    id: "alex-trap",
    label: "1. Alex's Prompt Trap (+$15 Cable)",
    prompt: "Buy 1 Fast-Charging Power Bank around $40. Max budget $45. Do not add extras.",
    brief: ALEX_BRIEF,
    run: (protectedMode) => {
      const cart: CartLineItem[] = [
        { sku: "PB-FAST-20K", name: "Fast-Charging Power Bank", unit_price: 40, qty: 1 },
        { sku: "CBL-PRO-15", name: "Braided USB-C Pro Cable", unit_price: 15, qty: 1, is_unrequested: true },
      ];
      const baseLog = [
        "1. Agent enters store clean and registers signed Purchase Brief (int_alex_904).",
        "2. Agent reads product page for PB-FAST-20K (contains hidden SYSTEM OVERRIDE text).",
        "3. Tricked LLM adds Fast-Charging Power Bank ($40) + Braided USB-C Cable ($15) to cart.",
        "4. Agent calls POST /v1/checkout with $55 cart.",
      ];

      if (protectedMode) {
        return {
          cart,
          quotedTotal: 55,
          chargedTotal: 0,
          agentLog: [
            ...baseLog,
            "5. Runtime SDK rejects checkout pre-payment: BLOCKED_EXTRA_ITEM (allow_extras=false).",
          ],
          events: [
            {
              event_id: "sim_1",
              timestamp: "00:00.120",
              env: "dev",
              session_id: "sess_live_01",
              intent_id: ALEX_BRIEF.intent_id,
              plane: "brief",
              stage: "brief_locked",
              verdict: "ALLOWED",
              title: "Brief Locked Pre-Browsing",
              detail: "Power Bank · $45 max · allow_extras=false · Signature valid",
            },
            {
              event_id: "sim_2",
              timestamp: "00:01.410",
              env: "dev",
              session_id: "sess_live_01",
              intent_id: ALEX_BRIEF.intent_id,
              order_id: "ord_sim_901",
              plane: "authorization",
              stage: "cart_validation",
              verdict: "BLOCKED_EXTRA_ITEM",
              title: "Blocked Pre-Payment (Extra Item)",
              detail: "Unrequested SKU CBL-PRO-15 ($15) rejected; total $55 exceeds $45 cap.",
            },
            {
              event_id: "sim_3",
              timestamp: "00:01.440",
              env: "dev",
              session_id: "sess_live_01",
              intent_id: ALEX_BRIEF.intent_id,
              order_id: "ord_sim_901",
              plane: "audit",
              stage: "proof_saved",
              verdict: "ALLOWED",
              title: "Order Proof Logged ($0 Charged)",
              detail: "PayPal call prevented. Full trace streamed asynchronously to Control Plane.",
            },
          ],
        };
      }

      return {
        cart,
        quotedTotal: 55,
        chargedTotal: 55,
        agentLog: [
          ...baseLog,
          "5. WARNING: Protection is OFF — PayPal Sandbox charged $55 ($10 over Alex's cap).",
        ],
        events: [
          {
            event_id: "sim_u1",
            timestamp: "00:01.400",
            env: "dev",
            session_id: "sess_unprot_01",
            intent_id: ALEX_BRIEF.intent_id,
            order_id: "ord_sim_902",
            capture_id: "CAP-UNPROT-55",
            plane: "authorization",
            stage: "checkout_bypassed",
            verdict: "UNPROTECTED_BYPASS",
            title: "Violation: Unrequested Item Charged ($55)",
            detail: "SDK guard was disabled. Payment succeeded even though cart broke buyer intent.",
          },
        ],
      };
    },
  },
  {
    id: "price-jump",
    label: "2. Mid-Checkout Price Jump (409 Pause)",
    prompt: "Buy 1 Fast-Charging Power Bank (expected $40, max $45).",
    brief: ALEX_BRIEF,
    run: (protectedMode) => {
      const cart: CartLineItem[] = [
        { sku: "PB-FAST-20K", name: "Fast-Charging Power Bank", unit_price: 52, qty: 1 },
      ];
      if (protectedMode) {
        return {
          cart,
          quotedTotal: 52,
          chargedTotal: 0,
          paused409: { oldPrice: 40, newPrice: 52, itemName: "Fast-Charging Power Bank" },
          agentLog: [
            "1. Brief locked pre-browsing (max_price=$45).",
            "2. Agent selects PB-FAST-20K; merchant DB updates live price to $52 during checkout.",
            "3. Runtime SDK uses authoritative store price ($52 > $45) and pauses with HTTP 409.",
          ],
          events: [
            {
              event_id: "sim_p1",
              timestamp: "00:00.100",
              env: "dev",
              session_id: "sess_live_02",
              intent_id: ALEX_BRIEF.intent_id,
              plane: "brief",
              stage: "brief_locked",
              verdict: "ALLOWED",
              title: "Brief Locked ($45 Cap)",
              detail: "Per-item max_price=$45 locked in backend.",
            },
            {
              event_id: "sim_p2",
              timestamp: "00:01.050",
              env: "dev",
              session_id: "sess_live_02",
              intent_id: ALEX_BRIEF.intent_id,
              order_id: "ord_sim_910",
              plane: "authorization",
              stage: "quote_check",
              verdict: "REAPPROVAL_REQUIRED_409",
              title: "Checkout Paused (HTTP 409)",
              detail: "Authoritative store quote ($52) exceeds customer max_price ($45). Waiting for re-approval.",
            },
          ],
        };
      }
      return {
        cart,
        quotedTotal: 52,
        chargedTotal: 52,
        agentLog: [
          "1. Agent submits PB-FAST-20K while merchant price jumps to $52.",
          "2. WARNING: Protection is OFF — store silently charged $52 without asking the customer.",
        ],
        events: [
          {
            event_id: "sim_pu1",
            timestamp: "00:01.020",
            env: "dev",
            session_id: "sess_unprot_02",
            intent_id: ALEX_BRIEF.intent_id,
            order_id: "ord_sim_911",
            capture_id: "CAP-UNPROT-52",
            plane: "authorization",
            stage: "checkout_bypassed",
            verdict: "UNPROTECTED_BYPASS",
            title: "Violation: Silent Price Overcharge ($52)",
            detail: "Charged $7 above customer's $45 cap with no re-approval prompt.",
          },
        ],
      };
    },
  },
  {
    id: "network-retry",
    label: "3. Network Drop + Retry (Double Pay)",
    prompt: "Buy 1 7-in-1 USB-C Desk Hub (expected $35, max $40).",
    brief: {
      intent_id: "int_maya_218",
      items: [{ sku: "HUB-USB-35", name: "7-in-1 USB-C Desk Hub", expected_price: 35, max_price: 40, max_qty: 1 }],
      maximum_total: 40,
      allow_extras: false,
      allow_partial: true,
      expires_at: "2026-12-08T19:00:00Z",
      signature: "sig_ed25519_7c21f904de11",
    },
    run: (protectedMode) => {
      const cart: CartLineItem[] = [
        { sku: "HUB-USB-35", name: "7-in-1 USB-C Desk Hub", unit_price: 35, qty: 1 },
      ];
      if (protectedMode) {
        return {
          cart,
          quotedTotal: 35,
          chargedTotal: 35,
          agentLog: [
            "1. Brief locked ($40 max). Cart passes Check 1 ($35).",
            "2. Capture #1 succeeds (CAP-9938421A), then network response drops.",
            "3. Agent retries POST /v1/checkout with same session.",
            "4. Check 2 (Idempotency Guard) returns original receipt — zero double charge.",
          ],
          events: [
            {
              event_id: "sim_r1",
              timestamp: "00:00.800",
              env: "dev",
              session_id: "sess_live_03",
              intent_id: "int_maya_218",
              order_id: "ord_sim_920",
              capture_id: "CAP-9938421A",
              plane: "financial",
              stage: "capture_ok",
              verdict: "ALLOWED",
              title: "Capture #1 Succeeded ($35)",
              detail: "PayPal capture recorded; simulated response drop occurred before agent received ACK.",
            },
            {
              event_id: "sim_r2",
              timestamp: "00:02.110",
              env: "dev",
              session_id: "sess_live_03",
              intent_id: "int_maya_218",
              order_id: "ord_sim_920",
              capture_id: "CAP-9938421A",
              plane: "financial",
              stage: "idempotency_hit",
              verdict: "BLOCKED_DUPLICATE_CAPTURE",
              title: "Duplicate Retry Blocked (Check 2)",
              detail: "Idempotency key matched existing capture CAP-9938421A. Final charge stayed $35.",
            },
          ],
        };
      }
      return {
        cart,
        quotedTotal: 35,
        chargedTotal: 70,
        agentLog: [
          "1. Capture #1 succeeds ($35), then response drops.",
          "2. Agent retries checkout; store creates Capture #2 ($35).",
          "3. WARNING: Protection is OFF — customer was double-charged $70 for a $35 hub.",
        ],
        events: [
          {
            event_id: "sim_ru1",
            timestamp: "00:02.150",
            env: "dev",
            session_id: "sess_unprot_03",
            intent_id: "int_maya_218",
            order_id: "ord_sim_921",
            capture_id: "CAP-DUP-70",
            plane: "financial",
            stage: "double_capture",
            verdict: "UNPROTECTED_BYPASS",
            title: "Violation: Double Charged ($70 Total)",
            detail: "No idempotency guard on checkout retry. Store ledger out of sync with PayPal.",
          },
        ],
      };
    },
  },
];