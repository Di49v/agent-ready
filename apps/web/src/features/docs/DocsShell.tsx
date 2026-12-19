// OWNER: Teammate 1 — Expand sections with full Threat Model, ADRs & SDK reference
"use client";

import { useState } from "react";
import { BookOpen } from "lucide-react";
import { CodeBlock } from "@/components/ui/CodeBlock";
import { Card } from "@/components/ui/Card";

const SECTIONS = [
  { id: "quickstart", label: "Quickstart (5-Min Setup)" },
  { id: "sdk", label: "Runtime SDK Reference" },
  { id: "cli", label: "Test Kit CLI" },
  { id: "threat-model", label: "Trust Boundaries & Threat Model" },
] as const;

export function DocsShell() {
  const [active, setActive] = useState<(typeof SECTIONS)[number]["id"]>("quickstart");

  return (
    <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-8 sm:px-6 lg:grid-cols-12">
      <aside className="lg:col-span-3">
        <Card variant="surface" className="space-y-1 p-3">
          <div className="mb-2 flex items-center gap-2 px-2 py-1 text-xs font-bold uppercase tracking-wider text-slate-500">
            <BookOpen className="h-3.5 w-3.5 text-[#7C3AED]" />
            Documentation
          </div>
          {SECTIONS.map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => setActive(sec.id)}
              className={`w-full cursor-pointer rounded-lg px-3 py-2 text-left text-xs font-semibold transition ${
                active === sec.id
                  ? "bg-[#F5F3FF] text-[#7C3AED]"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {sec.label}
            </button>
          ))}
        </Card>
      </aside>

      <div className="space-y-5 lg:col-span-9">
        {active === "quickstart" && (
          <Card variant="light" className="space-y-4">
            <h1 className="text-2xl font-extrabold text-slate-900">Quickstart</h1>
            <p className="text-sm text-slate-600">
              Install the Runtime SDK inside your merchant backend so every agent checkout is checked
              deterministically against the locked Purchase Brief and authoritative store prices.
            </p>
            <CodeBlock
              label="PYTHON · MERCHANT BACKEND"
              code={`from agentready_sdk import AgentReadyClient

ar = AgentReadyClient(api_key="ar_live_...", fail_open_telemetry=True)

session = ar.create_session(store_id="store_01", signed_brief=brief)
ar.validate_cart(session.id, cart)
ar.validate_quote(session.id, authoritative_store_quote)
ar.record_capture(session.id, provider="paypal", capture_id=cap_id, amount=total)`}
            />
          </Card>
        )}

        {active === "sdk" && (
          <Card variant="light" className="space-y-3">
            <h1 className="text-2xl font-extrabold text-slate-900">Runtime SDK Reference</h1>
            <p className="text-sm text-slate-600">
              All enforcement decisions run locally using deterministic Python rules—zero LLM calls
              in the payment path. Local checks keep enforcing even if the Control Plane is offline.
            </p>
            <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-700">
              <li><strong>create_session(store_id, signed_brief):</strong> Verifies signature and locks brief immutably before catalog browsing.</li>
              <li><strong>validate_cart(session_id, cart):</strong> Blocks unrequested SKUs and quantity overflows.</li>
              <li><strong>validate_quote(session_id, store_quote):</strong> Uses DB prices (never AI-sent prices); returns HTTP 409 if price exceeds cap.</li>
              <li><strong>record_capture(...):</strong> Enforces idempotency keys and reconciles store totals against payment receipts.</li>
            </ul>
          </Card>
        )}

        {active === "cli" && (
          <Card variant="light" className="space-y-4">
            <h1 className="text-2xl font-extrabold text-slate-900">Test Kit CLI (Staging Only)</h1>
            <p className="text-sm text-slate-600">
              Run repeatable prompt-injection and payment-chaos scenarios against your staging server
              and export vulnerable-vs.-protected benchmark scores.
            </p>
            <CodeBlock
              label="BASH · STAGING / CI PIPELINE"
              code={`agentready test --suite commerce --seed 42
agentready test --scenario prompt-trap
agentready benchmark --compare off on`}
            />
          </Card>
        )}

        {active === "threat-model" && (
          <Card variant="light" className="space-y-3">
            <h1 className="text-2xl font-extrabold text-slate-900">Trust Boundaries &amp; Threat Model</h1>
            <p className="text-sm text-slate-600">
              AgentReady assumes the LLM shopping agent can be compromised at any moment after reading
              untrusted store text (product descriptions, reviews, third-party metadata).
            </p>
            <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-700">
              <li><strong>Trusted:</strong> Customer approval service (signs brief) + Merchant Backend DB + Runtime SDK.</li>
              <li><strong>Untrusted:</strong> AI Shopping Agent + Product catalog text + Network transport between agent and store.</li>
              <li><strong>Non-Goal:</strong> We do not claim to cure prompt injection inside the LLM; we make compromised tool calls unable to violate financial or authorization constraints.</li>
            </ul>
          </Card>
        )}
      </div>
    </div>
  );
}