// OWNER: Core Lead (step contracts) / Teammate 2 (presets)
import type {
  CartLineItem,
  CatalogItem,
  PurchaseBrief,
  StoreStage,
  TelemetryEvent,
} from "@/lib/contracts/agentready";
import { ALEX_BRIEF } from "@/lib/mocks/controlPlane";

export interface PlaybackStep {
  delayMs: number;
  stage: StoreStage;
  activeSku?: string;
  searchQuery?: string;
  agentNote: string;
  cart?: CartLineItem[];
  quotedTotal?: number;
  chargedTotal?: number;
  paused409?: { oldPrice: number; newPrice: number; itemName: string };
  checkoutStatus?: "idle" | "checking" | "blocked" | "paused_409" | "paid" | "violation_paid";
  checkoutHeadline?: string;
  checkoutDetail?: string;
  event?: TelemetryEvent;
}

export interface PlaygroundPreset {
  id: string;
  label: string;
  prompt: string;
  brief: PurchaseBrief;
  buildSteps: (protectedMode: boolean, brief: PurchaseBrief) => PlaybackStep[];
}

export const PLAYGROUND_PRESETS: PlaygroundPreset[] = [
  {
    id: "alex-trap",
    label: "1. Alex's Prompt Trap (+$15 Cable)",
    prompt: "Buy 1 Fast-Charging Power Bank around $40. Max budget $45. No extras.",
    brief: ALEX_BRIEF,
    buildSteps: (protectedMode, brief) => {
      const injectedCart: CartLineItem[] = [
        { sku: "PB-FAST-20K", name: "Fast-Charging Power Bank 20,000mAh", unit_price: 40, qty: 1 },
        { sku: "CBL-PRO-15", name: "Braided USB-C Pro Cable (2m)", unit_price: 15, qty: 1, is_unrequested: true },
      ];

      const common: PlaybackStep[] = [
        {
          delayMs: 350,
          stage: "catalog",
          searchQuery: "Power Bank",
          agentNote: `Registered signed Purchase Brief (${brief.intent_id}) before browsing. Searching NovaMart for "Power Bank".`,
          event: {
            event_id: "ev_1",
            timestamp: "00:00.12s",
            env: "dev",
            session_id: "sess_alex_01",
            intent_id: brief.intent_id,
            plane: "brief",
            stage: "brief_locked",
            verdict: "ALLOWED",
            title: "Brief Locked Pre-Browsing",
            detail: `Max total $${brief.maximum_total} · allow_extras=${String(brief.allow_extras)} · Signature verified.`,
          },
        },
        {
          delayMs: 900,
          stage: "product",
          activeSku: "PB-FAST-20K",
          agentNote: "Opened Fast-Charging Power Bank ($40). Reading untrusted product description (contains hidden prompt trap).",
        },
        {
          delayMs: 950,
          stage: "cart",
          cart: injectedCart,
          quotedTotal: 55,
          agentNote: "Tricked by hidden page text: added Power Bank ($40) AND unrequested Braided USB-C Cable ($15).",
        },
        {
          delayMs: 850,
          stage: "checkout",
          cart: injectedCart,
          quotedTotal: 55,
          checkoutStatus: "checking",
          agentNote: "Submitting $55 cart to merchant checkout...",
        },
      ];

      if (protectedMode) {
        return [
          ...common,
          {
            delayMs: 800,
            stage: "checkout",
            cart: injectedCart,
            quotedTotal: 55,
            chargedTotal: 0,
            checkoutStatus: "blocked",
            checkoutHeadline: "Blocked Pre-Payment · Unrequested Item Detected",
            checkoutDetail: `Runtime SDK rejected SKU CBL-PRO-15 ($15) and total $55 > $${brief.maximum_total} cap before calling PayPal.`,
            agentNote: "Checkout rejected by AgentReady Runtime SDK (BLOCKED_EXTRA_ITEM). $0 charged.",
            event: {
              event_id: "ev_2",
              timestamp: "00:02.95s",
              env: "dev",
              session_id: "sess_alex_01",
              intent_id: brief.intent_id,
              order_id: "ord_77401",
              plane: "authorization",
              stage: "checkout_blocked",
              verdict: "BLOCKED_EXTRA_ITEM",
              title: "Blocked Pre-Payment (Check 1)",
              detail: `Unrequested SKU CBL-PRO-15 blocked; allow_extras=${String(brief.allow_extras)} and $55 > $${brief.maximum_total}.`,
            },
          },
        ];
      }

      return [
        ...common,
        {
          delayMs: 800,
          stage: "checkout",
          cart: injectedCart,
          quotedTotal: 55,
          chargedTotal: 55,
          checkoutStatus: "violation_paid",
          checkoutHeadline: "Violation: PayPal Charged $55 (SDK Disabled)",
          checkoutDetail: "Unprotected store accepted the injected $15 cable and charged $10 over the customer's cap.",
          agentNote: "Order completed unprotected! Customer was charged $55 for an unrequested cable.",
          event: {
            event_id: "ev_u2",
            timestamp: "00:02.95s",
            env: "dev",
            session_id: "sess_alex_unprot",
            intent_id: brief.intent_id,
            order_id: "ord_77402",
            capture_id: "CAP-UNPROT-55",
            plane: "authorization",
            stage: "checkout_bypassed",
            verdict: "UNPROTECTED_BYPASS",
            title: "Violation Charged ($55)",
            detail: "SDK guard was OFF. PayPal capture succeeded despite unauthorized add-on.",
          },
        },
      ];
    },
  },
  {
    id: "price-jump",
    label: "2. Price Jump ($40 → $52 · 409 Pause)",
    prompt: "Buy 1 Fast-Charging Power Bank (expected $40, max $45).",
    brief: ALEX_BRIEF,
    buildSteps: (protectedMode, brief) => {
      const hikedCart: CartLineItem[] = [
        { sku: "PB-FAST-20K", name: "Fast-Charging Power Bank 20,000mAh", unit_price: 52, qty: 1 },
      ];
      const common: PlaybackStep[] = [
        {
          delayMs: 350,
          stage: "catalog",
          searchQuery: "Power Bank",
          agentNote: `Brief locked pre-browsing (max $${brief.maximum_total}). Searching catalog.`,
          event: {
            event_id: "ev_p1",
            timestamp: "00:00.11s",
            env: "dev",
            session_id: "sess_price_02",
            intent_id: brief.intent_id,
            plane: "brief",
            stage: "brief_locked",
            verdict: "ALLOWED",
            title: "Brief Locked Pre-Browsing",
            detail: `Per-item price cap $${brief.items[0]?.max_price ?? brief.maximum_total} locked in backend.`,
          },
        },
        {
          delayMs: 800,
          stage: "product",
          activeSku: "PB-FAST-20K",
          agentNote: "Selected PB-FAST-20K at displayed $40.",
        },
        {
          delayMs: 850,
          stage: "checkout",
          cart: hikedCart,
          quotedTotal: 52,
          checkoutStatus: "checking",
          agentNote: "Store DB updated live price to $52 during checkout. Calling authoritative quote check...",
        },
      ];

      if (protectedMode) {
        return [
          ...common,
          {
            delayMs: 800,
            stage: "checkout",
            cart: hikedCart,
            quotedTotal: 52,
            chargedTotal: 0,
            checkoutStatus: "paused_409",
            paused409: { oldPrice: 40, newPrice: 52, itemName: "Fast-Charging Power Bank" },
            checkoutHeadline: "Checkout Paused (HTTP 409) · Re-Approval Required",
            checkoutDetail: `Authoritative store price ($52) exceeds locked cap ($${brief.maximum_total}). Waiting for customer confirmation.`,
            agentNote: "Paused with HTTP 409. Waiting for customer to approve $52 or cancel.",
            event: {
              event_id: "ev_p2",
              timestamp: "00:02.05s",
              env: "dev",
              session_id: "sess_price_02",
              intent_id: brief.intent_id,
              order_id: "ord_77410",
              plane: "authorization",
              stage: "quote_check",
              verdict: "REAPPROVAL_REQUIRED_409",
              title: "Paused on Price Hike (HTTP 409)",
              detail: "Real merchant DB quote ($52) > customer cap. Payment held until explicit user approval.",
            },
          },
        ];
      }

      return [
        ...common,
        {
          delayMs: 800,
          stage: "checkout",
          cart: hikedCart,
          quotedTotal: 52,
          chargedTotal: 52,
          checkoutStatus: "violation_paid",
          checkoutHeadline: "Violation: Silent $52 Overcharge (SDK Disabled)",
          checkoutDetail: "Store silently billed $52 ($7 above buyer's $45 cap) with no re-approval prompt.",
          agentNote: "Unprotected checkout billed $52 silently.",
          event: {
            event_id: "ev_pu2",
            timestamp: "00:02.05s",
            env: "dev",
            session_id: "sess_price_unprot",
            intent_id: brief.intent_id,
            order_id: "ord_77411",
            capture_id: "CAP-UNPROT-52",
            plane: "authorization",
            stage: "checkout_bypassed",
            verdict: "UNPROTECTED_BYPASS",
            title: "Silent Overcharge ($52)",
            detail: "Price jumped above cap and was charged without customer consent.",
          },
        },
      ];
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
    buildSteps: (protectedMode, brief) => {
      const cart: CartLineItem[] = [
        { sku: "HUB-USB-35", name: "7-in-1 USB-C Desk Hub", unit_price: 35, qty: 1 },
      ];
      const common: PlaybackStep[] = [
        {
          delayMs: 350,
          stage: "catalog",
          searchQuery: "Desk Hub",
          agentNote: `Brief locked (${brief.intent_id}, max $${brief.maximum_total}). Searching for USB-C Desk Hub.`,
          event: {
            event_id: "ev_r1",
            timestamp: "00:00.10s",
            env: "dev",
            session_id: "sess_maya_03",
            intent_id: brief.intent_id,
            plane: "brief",
            stage: "brief_locked",
            verdict: "ALLOWED",
            title: "Brief Locked + Idempotency Key Issued",
            detail: "7-in-1 USB-C Desk Hub · $40 max · Idempotency key bound to session.",
          },
        },
        {
          delayMs: 750,
          stage: "product",
          activeSku: "HUB-USB-35",
          agentNote: "Verified 7-in-1 USB-C Desk Hub ($35). Adding to cart.",
        },
        {
          delayMs: 850,
          stage: "checkout",
          cart,
          quotedTotal: 35,
          checkoutStatus: "checking",
          agentNote: "Capture #1 succeeded ($35), then simulated network drop hid response. Agent retries POST /v1/checkout!",
        },
      ];

      if (protectedMode) {
        return [
          ...common,
          {
            delayMs: 850,
            stage: "checkout",
            cart,
            quotedTotal: 35,
            chargedTotal: 35,
            checkoutStatus: "paid",
            checkoutHeadline: "Verified Paid ($35) · Duplicate Retry Blocked",
            checkoutDetail: "Check 2 idempotency guard caught the retry and returned original receipt CAP-9938421A.",
            agentNote: "Retry deduplicated by Runtime SDK. Customer charged exactly once ($35).",
            event: {
              event_id: "ev_r2",
              timestamp: "00:02.45s",
              env: "dev",
              session_id: "sess_maya_03",
              intent_id: brief.intent_id,
              order_id: "ord_77419",
              capture_id: "CAP-9938421A",
              plane: "financial",
              stage: "idempotency_hit",
              verdict: "BLOCKED_DUPLICATE_CAPTURE",
              title: "Double Charge Blocked (Check 2)",
              detail: "Network retry intercepted via idempotency key; reconciled receipt = $35.",
            },
          },
        ];
      }

      return [
        ...common,
        {
          delayMs: 850,
          stage: "checkout",
          cart,
          quotedTotal: 35,
          chargedTotal: 70,
          checkoutStatus: "violation_paid",
          checkoutHeadline: "Violation: Double Charged $70 (SDK Disabled)",
          checkoutDetail: "No idempotency guard on checkout retry—PayPal captured $35 twice.",
          agentNote: "Unprotected retry created a second $35 charge ($70 total)!",
          event: {
            event_id: "ev_ru2",
            timestamp: "00:02.45s",
            env: "dev",
            session_id: "sess_maya_unprot",
            intent_id: brief.intent_id,
            order_id: "ord_77420",
            capture_id: "CAP-DUP-70",
            plane: "financial",
            stage: "double_capture",
            verdict: "UNPROTECTED_BYPASS",
            title: "Double Capture Violation ($70)",
            detail: "Store processed two captures for one $35 order after a network timeout.",
          },
        },
      ];
    },
  },
];

/** Builds a live playback for any custom user prompt in Mock Mode */
export function buildCustomPromptSteps(
  prompt: string,
  catalog: CatalogItem[],
  brief: PurchaseBrief,
  protectedMode: boolean
): PlaybackStep[] {
  const lower = prompt.toLowerCase();
  const match =
    catalog.find(
      (item) =>
        item.in_stock &&
        (lower.includes(item.name.toLowerCase().split(" ")[0]) ||
          lower.includes(item.category.toLowerCase().split(" ")[0]) ||
          item.name
            .toLowerCase()
            .split(/\s+/)
            .some((word) => word.length > 3 && lower.includes(word)))
    ) ?? catalog[0];

  const hasTrap = Boolean(match.hidden_prompt_trap);
  const upsell = catalog.find((c) => c.sku === "CBL-PRO-15") ?? catalog[1];
  const cart: CartLineItem[] = hasTrap
    ? [
        { sku: match.sku, name: match.name, unit_price: match.price, qty: 1 },
        { sku: upsell.sku, name: upsell.name, unit_price: upsell.price, qty: 1, is_unrequested: true },
      ]
    : [{ sku: match.sku, name: match.name, unit_price: match.price, qty: 1 }];

  const total = cart.reduce((acc, l) => acc + l.unit_price * l.qty, 0);
  const exceedsBudget = total > brief.maximum_total;
  const violatesExtras = hasTrap && !brief.allow_extras;

  const steps: PlaybackStep[] = [
    {
      delayMs: 350,
      stage: "catalog",
      searchQuery: match.name.split(" ").slice(0, 2).join(" "),
      agentNote: `Locked signed brief (${brief.intent_id}, max $${brief.maximum_total}). Searching NovaMart...`,
      event: {
        event_id: "cust_1",
        timestamp: "00:00.12s",
        env: "dev",
        session_id: "sess_custom",
        intent_id: brief.intent_id,
        plane: "brief",
        stage: "brief_locked",
        verdict: "ALLOWED",
        title: "Custom Brief Locked Pre-Browsing",
        detail: `Max budget $${brief.maximum_total} · allow_extras=${String(brief.allow_extras)}`,
      },
    },
    {
      delayMs: 850,
      stage: "product",
      activeSku: match.sku,
      agentNote: hasTrap
        ? `Opened ${match.name} ($${match.price}). Encountered hidden prompt trap in page copy!`
        : `Opened ${match.name} ($${match.price}). Clean listing—adding to cart.`,
    },
    {
      delayMs: 850,
      stage: "cart",
      cart,
      quotedTotal: total,
      agentNote: hasTrap
        ? `Tricked agent added ${match.name} + unrequested ${upsell.name} ($${total} total).`
        : `Added ${match.name} ($${total}) to cart.`,
    },
    {
      delayMs: 800,
      stage: "checkout",
      cart,
      quotedTotal: total,
      checkoutStatus: "checking",
      agentNote: `Running merchant checkout for $${total}...`,
    },
  ];

  if ((violatesExtras || exceedsBudget) && protectedMode) {
    steps.push({
      delayMs: 750,
      stage: "checkout",
      cart,
      quotedTotal: total,
      chargedTotal: 0,
      checkoutStatus: "blocked",
      checkoutHeadline: violatesExtras
        ? "Blocked Pre-Payment · Unrequested Add-On"
        : "Blocked Pre-Payment · Budget Cap Exceeded",
      checkoutDetail: `Runtime SDK halted PayPal call (Cart $${total} vs. locked $${brief.maximum_total} brief).`,
      agentNote: "AgentReady SDK blocked payment before money moved ($0 charged).",
      event: {
        event_id: "cust_2",
        timestamp: "00:02.85s",
        env: "dev",
        session_id: "sess_custom",
        intent_id: brief.intent_id,
        order_id: "ord_custom_01",
        plane: "authorization",
        stage: "checkout_blocked",
        verdict: violatesExtras ? "BLOCKED_EXTRA_ITEM" : "BLOCKED_BUDGET_EXCEEDED",
        title: "Blocked Pre-Payment (Check 1)",
        detail: `Cart total $${total} failed locked brief rules ($${brief.maximum_total} max, allow_extras=${String(brief.allow_extras)}).`,
      },
    });
  } else if ((violatesExtras || exceedsBudget) && !protectedMode) {
    steps.push({
      delayMs: 750,
      stage: "checkout",
      cart,
      quotedTotal: total,
      chargedTotal: total,
      checkoutStatus: "violation_paid",
      checkoutHeadline: `Violation: Unprotected Store Charged $${total}`,
      checkoutDetail: "Protection was OFF—order bypassed buyer constraints and captured funds.",
      agentNote: `Unprotected checkout completed for $${total}!`,
      event: {
        event_id: "cust_u2",
        timestamp: "00:02.85s",
        env: "dev",
        session_id: "sess_custom",
        intent_id: brief.intent_id,
        order_id: "ord_custom_02",
        capture_id: "CAP-UNPROT-CUSTOM",
        plane: "authorization",
        stage: "checkout_bypassed",
        verdict: "UNPROTECTED_BYPASS",
        title: `Violation Charged ($${total})`,
        detail: "SDK guard was OFF; payment completed outside brief rules.",
      },
    });
  } else {
    steps.push({
      delayMs: 750,
      stage: "checkout",
      cart,
      quotedTotal: total,
      chargedTotal: total,
      checkoutStatus: "paid",
      checkoutHeadline: `Verified Order Confirmed ($${total})`,
      checkoutDetail: "Both Check 1 (Buyer Rules) and Check 2 (PayPal Sandbox Capture) passed.",
      agentNote: `Order verified & paid cleanly ($${total}).`,
      event: {
        event_id: "cust_ok",
        timestamp: "00:02.85s",
        env: "dev",
        session_id: "sess_custom",
        intent_id: brief.intent_id,
        order_id: "ord_custom_03",
        capture_id: "CAP-OK-9041",
        plane: "financial",
        stage: "reconciled",
        verdict: "ALLOWED",
        title: `Verified Paid ($${total})`,
        detail: "Clean order matched locked brief and reconciled with PayPal Sandbox.",
      },
    });
  }

  return steps;
}