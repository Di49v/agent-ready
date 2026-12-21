export const TRUST_GAP_STATS = [
  {
    value: "72%",
    label: "Merchants say AI shopping will outpace store readiness",
    source: "Checkout.com, 2026",
  },
  {
    value: "16–86%",
    label: "AI agents followed hidden traps planted on webpages",
    source: "WASP, 2025",
  },
  {
    value: "67%",
    label: "Want fraud protection; 43% want spending caps",
    source: "Synchrony & Oxford, 2026",
  },
  {
    value: "$36.9B → $46.1B",
    label: "Global chargebacks projected by 2029",
    source: "Mastercard/Datos; Bain",
  },
];

export const TEN_THREATS = [
  "Hidden prompt injection",
  "Wrong quantity",
  "Wrong product swap",
  "Duplicate checkout",
  "Out-of-order webhook",
  "Extra unrequested item",
  "Over-budget price jump",
  "Dropped payment response",
  "Duplicate webhook",
  "Partial refund mismatch",
];

export const ROLE_BENEFITS = {
  customers: [
    "Hand AI agents a shopping list with a strict spending cap.",
    "Block unrequested items triggered by tricky product listings.",
    "Prevent duplicate charges during sudden network glitches.",
  ],
  merchants: [
    "Catch checkout bugs in staging before real shoppers hit them.",
    "Cut down wrong shipments and costly manual refunds.",
    "Inspect one unified order timeline across every retry and webhook.",
  ],
  providers: [
    "Stop unauthorized orders before money moves.",
    "Reduce gateway chargebacks and refund disputes.",
    "Scale AI-powered agentic payments with lower fraud risk.",
  ],
} as const;

export interface PricingPlan {
  id: string;
  name: string;
  badge?: string;
  monthlyPrice: number;
  includedOrders: number;
  includedRuns: number;
  extraOrderCost: number;
  extraRunCost: number;
  description: string;
  highlights: string[];
}

// Confirm INR (₹) currency with your team before live deployment
export const PRICING_PLANS: PricingPlan[] = [
  {
    id: "runtime-sdk",
    name: "Runtime SDK Only",
    monthlyPrice: 2499,
    includedOrders: 5000,
    includedRuns: 0,
    extraOrderCost: 0.5,
    extraRunCost: 0,
    description:
      "Live purchase-brief & checkout protection; structured logs sent to your own server.",
    highlights: [
      "5,000 agent orders/mo",
      "₹0.50 per extra order",
      "Works even if dashboard is offline",
    ],
  },
  {
    id: "test-kit",
    name: "Test Kit Only",
    monthlyPrice: 2499,
    includedOrders: 0,
    includedRuns: 500,
    extraOrderCost: 0,
    extraRunCost: 4,
    description:
      "Staging CLI & CI/CD adversarial/chaos test suite (BYOK LLM key) + JSON reports.",
    highlights: [
      "500 staging runs/mo",
      "₹4 per extra run",
      "Isolated from live shoppers",
    ],
  },
  {
    id: "bundle",
    name: "SDK + Test Kit Bundle",
    badge: "Save 20%",
    monthlyPrice: 3999,
    includedOrders: 10000,
    includedRuns: 1000,
    extraOrderCost: 0.45,
    extraRunCost: 0,
    description: "Both kits with shared event rules and self-managed logs.",
    highlights: [
      "10,000 orders + 1,000 runs/mo",
      "₹0.45 per extra order",
      "Shared event format",
    ],
  },
  {
    id: "complete",
    name: "Complete Suite",
    badge: "Best Value",
    monthlyPrice: 6999,
    includedOrders: 15000,
    includedRuns: 2000,
    extraOrderCost: 0.4,
    extraRunCost: 0,
    description:
      "Runtime SDK + Test Kit + Control Plane dashboard for growing teams.",
    highlights: [
      "15,000 orders + 2,000 runs/mo",
      "5 seats included",
      "Dev/Staging/Prod keys & 90-day proof",
    ],
  },
];