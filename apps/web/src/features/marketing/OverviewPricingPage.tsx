"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  PRICING_PLANS,
  ROLE_BENEFITS,
  TEN_THREATS,
  TRUST_GAP_STATS,
} from "./overviewPricingData";

const PIPELINE_STEPS = [
  { cmd: "brief.lock", desc: "HMAC-sign rules before browsing" },
  { cmd: "cart.verify", desc: "Check qty, caps & extras" },
  { cmd: "quote.check", desc: "Re-approve (409) on price hikes" },
  { cmd: "pay.guard", desc: "Idempotency & webhook dedup" },
  { cmd: "ledger.sync", desc: "Match order vs. capture receipt" },
];

const BENCHMARK_ROWS = {
  naive: [
    { label: "Prompt injection trap", score: "0 / 25", note: "Followed hidden cart add-on" },
    { label: "Network drop retry", score: "0 / 25", note: "Double charged customer ($80)" },
    { label: "Price hike mid-checkout", score: "8 / 25", note: "Charged above $45 cap" },
    { label: "Webhook dedup & refund", score: "10 / 25", note: "Out-of-sync store ledger" },
  ],
  hardened: [
    { label: "Prompt injection trap", score: "25 / 25", note: "Blocked unrequested SKU" },
    { label: "Network drop retry", score: "25 / 25", note: "Held idempotency slot ($40)" },
    { label: "Price hike mid-checkout", score: "22 / 25", note: "Paused with HTTP 409" },
    { label: "Webhook dedup & refund", score: "23 / 25", note: "Exact receipt match" },
  ],
};

const FAQS = [
  {
    q: "Does AgentReady slow down normal human checkouts?",
    a: "No. Rule checks run only on agent-tagged sessions with deterministic code (no per-order LLM calls), so human checkout flows remain untouched.",
  },
  {
    q: "Do we need to replace Stripe, PayPal, or Razorpay?",
    a: "No. AgentReady sits inside your merchant backend right before payment capture and after webhooks arrive—your payment gateway stays the same.",
  },
  {
    q: "How does the Test Kit CLI work in staging?",
    a: "It runs isolated against your staging store with repeatable seeds (like --seed 42), firing prompt traps, price edits, dropped responses, and duplicate webhooks.",
  },
  {
    q: "What happens if an AI shopper gets tricked by a hidden prompt?",
    a: "Even if the LLM is compromised, it cannot edit the pre-browsing HMAC-signed Purchase Brief. The Runtime SDK blocks the checkout deterministically.",
  },
];

export default function OverviewPricingPage() {
  const [protectedMode, setProtectedMode] = useState(true);
  const [guardMode, setGuardMode] = useState<"naive" | "hardened">("hardened");
  const [activeRole, setActiveRole] =
    useState<keyof typeof ROLE_BENEFITS>("merchants");
  const [agentOrders, setAgentOrders] = useState(8000);
  const [stagingRuns, setStagingRuns] = useState(600);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const estimates = useMemo(() => {
    return PRICING_PLANS.map((plan) => {
      const extraOrders = Math.max(0, agentOrders - plan.includedOrders);
      const extraRuns = Math.max(0, stagingRuns - plan.includedRuns);
      const overage =
        extraOrders * plan.extraOrderCost + extraRuns * plan.extraRunCost;
      return {
        ...plan,
        total: Math.round(plan.monthlyPrice + overage),
        overage: Math.round(overage),
      };
    });
  }, [agentOrders, stagingRuns]);

  const bestFitId = useMemo(() => {
    return [...estimates].sort((a, b) => a.total - b.total)[0]?.id;
  }, [estimates]);

  return (
    <div className="bg-slate-50/70 text-slate-900">
      {/* Hero + Alex Replay */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-6 py-12">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
            Merchant-Side Safety for AI Shopping
          </div>

          <div className="mt-4 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                Checkouts that survive AI shoppers
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
                Lock the customer&apos;s purchase brief before browsing, verify
                every cart and quote deterministically, and reconcile payment
                receipts across retries and webhooks.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/playground"
                className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
              >
                Open Live Playground
              </Link>
              <a
                href="#pricing"
                className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Pricing &amp; Calculator
              </a>
            </div>
          </div>

          {/* Alex Story Card */}
          <div className="mt-8 rounded-xl border border-slate-200 bg-slate-50 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Case #AR-001 — Alex&apos;s $40 Power Bank Order
                </h2>
                <p className="text-xs text-slate-500">
                  Same request, same network drop—compare Guard OFF vs. Guard ON.
                </p>
              </div>

              <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setProtectedMode(false)}
                  className={`rounded-md px-3 py-1 transition ${
                    !protectedMode
                      ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Guard OFF
                </button>
                <button
                  type="button"
                  onClick={() => setProtectedMode(true)}
                  className={`rounded-md px-3 py-1 transition ${
                    protectedMode
                      ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Guard ON
                </button>
              </div>
            </div>

            <div className="mt-4 grid gap-3 md:grid-cols-3">
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  1. Locked Brief
                </p>
                <p className="mt-1.5 text-sm text-slate-700">
                  Power Bank · $40 target, $45 cap · max qty 1 · no extras.
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  2. Network Timeout
                </p>
                <p className="mt-1.5 text-sm text-slate-700">
                  {protectedMode
                    ? "Idempotency key holds the slot and reconciles the existing receipt."
                    : "Receipt missing—the AI shopper retries and triggers a second charge."}
                </p>
              </div>
              <div
                className={`rounded-lg border p-4 ${
                  protectedMode
                    ? "border-emerald-200 bg-emerald-50/70"
                    : "border-rose-200 bg-rose-50/70"
                }`}
              >
                <p
                  className={`text-[11px] font-semibold uppercase tracking-wide ${
                    protectedMode ? "text-emerald-700" : "text-rose-700"
                  }`}
                >
                  3. Outcome
                </p>
                <p className="mt-1.5 text-sm font-medium text-slate-900">
                  {protectedMode
                    ? "VERIFIED_PAID — 1 charge, 1 order (95/100 Hardened Shop)."
                    : "DOUBLE_CHARGE — 2 payments, 1 order (18/100 Naive Shop)."}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Market Stats, Pipeline, Benchmark, Threats & Roles */}
      <section className="mx-auto max-w-6xl px-6 py-10">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {TRUST_GAP_STATS.map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs"
            >
              <p className="font-mono text-2xl font-bold text-indigo-600">
                {stat.value}
              </p>
              <p className="mt-1.5 text-sm text-slate-700">{stat.label}</p>
              <p className="mt-2 text-xs text-slate-400">{stat.source}</p>
            </div>
          ))}
        </div>

        {/* 01 — Pipeline */}
        <div className="mt-10 rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2.5">
              <span className="font-mono text-xs font-semibold text-indigo-600">
                01
              </span>
              <h2 className="text-base font-semibold text-slate-900">
                Lock it first. Charge it once.
              </h2>
            </div>
            <span className="font-mono text-xs text-slate-500">
              brief → guard → receipt
            </span>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {PIPELINE_STEPS.map((step, i) => (
              <div
                key={step.cmd}
                className="rounded-lg border border-slate-200 bg-slate-50/70 p-4"
              >
                <span className="font-mono text-[11px] text-slate-400">
                  0{i + 1}
                </span>
                <p className="mt-1 font-mono text-xs font-semibold text-slate-900">
                  {step.cmd}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Two Deterministic Checks */}
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                Check 1 — Authorization Correctness
              </h2>
              <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                Pre-Checkout
              </span>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
              Validates items, quantities, caps, and add-on rules against the
              locked brief. Blocks unrequested items and pauses (HTTP 409) for
              re-approval on price hikes.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                Check 2 — Financial Correctness
              </h2>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                Ledger Sync
              </span>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
              Enforces idempotency keys, deduplicates webhooks, and links
              intent, order, capture, and refund IDs so double charges and
              mismatches are caught immediately.
            </p>
          </div>
        </div>

        {/* 02 — Benchmark Scoring */}
        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-baseline gap-2.5">
              <span className="font-mono text-xs font-semibold text-indigo-600">
                02
              </span>
              <h2 className="text-base font-semibold text-slate-900">
                Show it running — benchmark breakdown
              </h2>
            </div>

            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1 text-xs font-medium">
              <button
                type="button"
                onClick={() => setGuardMode("hardened")}
                className={`rounded-md px-3 py-1 transition ${
                  guardMode === "hardened"
                    ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Guard ON · 95/100
              </button>
              <button
                type="button"
                onClick={() => setGuardMode("naive")}
                className={`rounded-md px-3 py-1 transition ${
                  guardMode === "naive"
                    ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Guard OFF · 18/100
              </button>
            </div>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-12">
            <div className="flex flex-col justify-between rounded-lg border border-slate-200 bg-slate-50/70 p-5 lg:col-span-4">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-slate-500">
                  {guardMode === "hardened"
                    ? "Hardened Shop"
                    : "Naive Shop (Baseline)"}
                </p>
                <p className="mt-2 font-mono text-5xl font-bold text-slate-900">
                  {guardMode === "hardened" ? "95" : "18"}
                  <span className="text-xl text-slate-400"> / 100</span>
                </p>
              </div>
              <span
                className={`mt-4 inline-flex w-fit rounded-md px-2.5 py-1 font-mono text-xs font-semibold ${
                  guardMode === "hardened"
                    ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                    : "bg-rose-50 text-rose-700 ring-1 ring-rose-200"
                }`}
              >
                {guardMode === "hardened"
                  ? "PASS · 1 charge ($40)"
                  : "FAIL · Double charge ($80)"}
              </span>
            </div>

            <div className="divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 lg:col-span-8">
              {BENCHMARK_ROWS[guardMode].map((row) => (
                <div
                  key={row.label}
                  className="flex flex-wrap items-center justify-between gap-2 bg-slate-50/40 px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {row.label}
                    </p>
                    <p className="text-xs text-slate-500">{row.note}</p>
                  </div>
                  <span className="font-mono text-xs font-semibold text-slate-900">
                    {row.score}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 03 — 10 Threats */}
        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-baseline gap-2.5">
              <span className="font-mono text-xs font-semibold text-indigo-600">
                03
              </span>
              <h2 className="text-base font-semibold text-slate-900">
                10 threats AgentReady protects against
              </h2>
            </div>
            <span className="text-xs text-slate-500">
              Shared schema across Runtime SDK &amp; Test Kit CLI
            </span>
          </div>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            {TEN_THREATS.map((threat, idx) => (
              <div
                key={threat}
                className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-700"
              >
                <span className="font-mono text-[11px] text-indigo-600">
                  {String(idx + 1).padStart(2, "0")}
                </span>
                <span>{threat}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Role Tabs */}
        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["customers", "For Customers"],
                ["merchants", "For Merchants"],
                ["providers", "For Payment Providers"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveRole(key)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  activeRole === key
                    ? "bg-indigo-600 text-white"
                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <ul className="mt-4 grid gap-2.5 text-sm text-slate-600 md:grid-cols-3">
            {ROLE_BENEFITS[activeRole].map((item) => (
              <li
                key={item}
                className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-3.5"
              >
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 04 — Pricing & Overage Calculator */}
      <section
        id="pricing"
        className="border-t border-slate-200 bg-white py-12"
      >
        <div className="mx-auto max-w-6xl px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="flex items-baseline gap-2.5">
                <span className="font-mono text-xs font-semibold text-indigo-600">
                  04
                </span>
                <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                  Simple, modular pricing
                </h2>
              </div>
              <p className="mt-1 text-sm text-slate-600">
                Free Public Showcase Playground · 30-day Company Pilot on
                staging with zero upfront commitment.
              </p>
            </div>
            <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600">
              Soft overages · No lock-in
            </span>
          </div>

          {/* Sliders */}
          <div className="mt-6 grid gap-6 rounded-xl border border-slate-200 bg-slate-50 p-5 md:grid-cols-2">
            <div>
              <div className="flex items-center justify-between text-sm">
                <label
                  htmlFor="orders-slider"
                  className="font-medium text-slate-700"
                >
                  Monthly AI agent orders
                </label>
                <span className="font-mono font-semibold text-indigo-600">
                  {agentOrders.toLocaleString("en-IN")}
                </span>
              </div>
              <input
                id="orders-slider"
                type="range"
                min={0}
                max={30000}
                step={500}
                value={agentOrders}
                onChange={(e) => setAgentOrders(Number(e.target.value))}
                className="mt-2.5 w-full accent-indigo-600"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-sm">
                <label
                  htmlFor="runs-slider"
                  className="font-medium text-slate-700"
                >
                  Monthly staging test runs
                </label>
                <span className="font-mono font-semibold text-indigo-600">
                  {stagingRuns.toLocaleString("en-IN")}
                </span>
              </div>
              <input
                id="runs-slider"
                type="range"
                min={0}
                max={4000}
                step={100}
                value={stagingRuns}
                onChange={(e) => setStagingRuns(Number(e.target.value))}
                className="mt-2.5 w-full accent-indigo-600"
              />
            </div>
          </div>

          {/* Plan Cards */}
          <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {estimates.map((plan) => {
              const isBestFit = plan.id === bestFitId;
              return (
                <div
                  key={plan.id}
                  className={`flex flex-col rounded-xl border p-5 transition ${
                    isBestFit
                      ? "border-indigo-300 bg-indigo-50/40 ring-1 ring-indigo-200"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900">
                      {plan.name}
                    </h3>
                    {(isBestFit || plan.badge) && (
                      <span className="shrink-0 rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                        {isBestFit ? "Best Fit" : plan.badge}
                      </span>
                    )}
                  </div>

                  <div className="mt-3 flex items-baseline gap-1">
                    <span className="font-mono text-2xl font-bold text-slate-900">
                      ₹{plan.total.toLocaleString("en-IN")}
                    </span>
                    <span className="text-xs text-slate-500">/mo est.</span>
                  </div>

                  <p className="mt-1 font-mono text-[11px] text-slate-500">
                    Base ₹{plan.monthlyPrice.toLocaleString("en-IN")}
                    {plan.overage > 0
                      ? ` + ₹${plan.overage.toLocaleString("en-IN")} overage`
                      : " · no overage"}
                  </p>

                  <p className="mt-3 text-xs leading-relaxed text-slate-600">
                    {plan.description}
                  </p>

                  <ul className="mt-4 space-y-1.5 text-xs text-slate-700">
                    {plan.highlights.map((h) => (
                      <li key={h} className="flex items-center gap-2">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>

                  <Link
                    href="/playground"
                    className={`mt-6 rounded-lg py-2 text-center text-xs font-semibold transition ${
                      isBestFit
                        ? "bg-indigo-600 text-white hover:bg-indigo-700"
                        : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    Start 30-Day Pilot
                  </Link>
                </div>
              );
            })}
          </div>

          <p className="mt-6 text-xs text-slate-500">
            Scope note: AgentReady does not replace payment gateways or make
            LLMs immune to prompt injection—it guarantees a tricked AI cannot
            silently break checkout rules or double-charge.
          </p>
        </div>
      </section>

      {/* 05 — Q&A Accordion */}
      <section className="border-t border-slate-200 bg-slate-50/70 py-12">
        <div className="mx-auto max-w-6xl px-6">
          <div className="flex items-baseline gap-2.5">
            <span className="font-mono text-xs font-semibold text-indigo-600">
              05
            </span>
            <h2 className="text-xl font-bold tracking-tight text-slate-900">
              Questions &amp; answers
            </h2>
          </div>

          <div className="mt-5 divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">
            {FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={faq.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-slate-900 hover:bg-slate-50"
                  >
                    <span>{faq.q}</span>
                    <span className="font-mono text-xs text-slate-400">
                      {isOpen ? "−" : "+"}
                    </span>
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm leading-relaxed text-slate-600">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}