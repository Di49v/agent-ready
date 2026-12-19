// OWNER: Teammate 1 — Modular INR Pricing Tiers & Volume Scaling Strip
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";

const PLANS = [
  {
    name: "Runtime SDK Only",
    price: "₹2,499",
    limit: "5,000 agent orders/mo",
    overage: "₹0.50 / extra order",
    points: [
      "Pre-browsing Purchase Brief lock",
      "Check 1 (intent) + Check 2 (idempotency)",
      "Structured logs sent to your own server",
    ],
    featured: false,
  },
  {
    name: "Test Kit Only",
    price: "₹2,499",
    limit: "500 staging runs/mo",
    overage: "₹4 / extra run",
    points: [
      "Staging CLI & CI/CD attack suite (BYOK)",
      "Prompt traps, price jumps & webhook chaos",
      "Automated vulnerable vs. protected JSON reports",
    ],
    featured: false,
  },
  {
    name: "SDK + Test Kit Bundle",
    price: "₹3,999",
    limit: "10,000 orders + 1,000 runs/mo",
    overage: "₹0.45 / extra order",
    points: [
      "Both kits with shared event schema (Save 20%)",
      "Every bug caught in staging monitored live",
      "Self-managed log storage",
    ],
    featured: false,
  },
  {
    name: "Complete Suite",
    price: "₹6,999",
    limit: "15,000 orders + 2,000 runs/mo",
    overage: "₹0.40 / extra order",
    points: [
      "Runtime SDK + Test Kit + Hosted Control Plane",
      "Dev / Staging / Live keys & 5 team seats",
      "Visual order timelines & 90-day JSON proof",
    ],
    featured: true,
  },
];

export function PricingSection() {
  return (
    <section id="pricing" className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
      <div className="mb-8 flex flex-col justify-between gap-3 md:flex-row md:items-end">
        <div>
          <Badge variant="purple">Hybrid Modular Pricing (INR)</Badge>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900">
            Pay Only for Agent-Initiated Orders—Never Total Store Traffic
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Start free in the public Playground or run a 30-day full staging trial. Soft overages never block live checkout.
          </p>
        </div>
        <Link
          href="/playground"
          className="text-xs font-bold text-[#7C3AED] hover:underline"
        >
          Try Free Public Playground →
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        {PLANS.map((plan) => (
          <Card
            key={plan.name}
            variant={plan.featured ? "purple" : "surface"}
            className="flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">{plan.name}</h3>
                {plan.featured && <Badge variant="purple">Best Value</Badge>}
              </div>
              <p className="mt-3 text-2xl font-extrabold text-slate-900">
                {plan.price}
                <span className="text-xs font-medium text-slate-500"> / mo</span>
              </p>
              <p className="mt-1 text-xs font-semibold text-[#7C3AED]">{plan.limit}</p>
              <ul className="mt-4 space-y-2 text-xs text-slate-600">
                {plan.points.map((pt) => (
                  <li key={pt}>• {pt}</li>
                ))}
              </ul>
            </div>
            <p className="mt-5 border-t border-slate-200 pt-3 text-[11px] text-slate-500">
              Soft overage: <strong className="text-slate-700">{plan.overage}</strong>
            </p>
          </Card>
        ))}
      </div>

      <div className="mt-5 rounded-2xl border border-slate-200 bg-[#111022] px-5 py-3.5 text-center text-xs text-slate-200">
        <strong className="text-purple-300">Higher Volume Scaling:</strong> Growth (75k agent orders/mo · 180-day retention):{" "}
        <strong>₹19,999/mo</strong> &nbsp;|&nbsp; Enterprise (250k+ orders · custom SLA &amp; self-hosted option):{" "}
        <strong>Starts at ₹59,999/mo</strong>
      </div>
    </section>
  );
}