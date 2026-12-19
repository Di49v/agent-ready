// OWNER: Teammate 1 — Expand Hero & How-It-Works sections inside features/marketing/
import Link from "next/link";
import { ArrowRight, ShieldCheck, Terminal } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { PricingSection } from "@/features/marketing/PricingSection";

export default function HomePage() {
  return (
    <div>
      <section className="border-b border-slate-100 bg-gradient-to-b from-[#F5F3FF]/70 to-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <Badge variant="purple">Merchant-Side Safety for Agentic Commerce</Badge>
          <h1 className="mt-4 max-w-3xl text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
            Lock the Customer&apos;s Rules First.{" "}
            <span className="text-[#7C3AED]">Verify Every AI Checkout.</span>
          </h1>
          <p className="mt-4 max-w-2xl text-base text-slate-600">
            Payment rails verify whether a card succeeded—not whether an AI shopping agent obeyed
            the buyer&apos;s instructions. AgentReady enforces deterministic rules inside your
            merchant backend before money moves.
          </p>

          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              href="/playground"
              className="inline-flex items-center gap-2 rounded-xl bg-[#7C3AED] px-5 py-3 text-sm font-semibold text-white hover:bg-purple-700"
            >
              Launch Live Playground
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              View Control Plane
            </Link>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3">
            <Card variant="light">
              <ShieldCheck className="h-5 w-5 text-[#7C3AED]" />
              <h3 className="mt-2.5 text-sm font-bold text-slate-900">Runtime SDK (Live Guard)</h3>
              <p className="mt-1 text-xs text-slate-600">
                Locks signed Purchase Briefs pre-browsing, blocks unrequested add-ons, pauses on
                price hikes (409), and stops double charges.
              </p>
            </Card>
            <Card variant="light">
              <Terminal className="h-5 w-5 text-[#7C3AED]" />
              <h3 className="mt-2.5 text-sm font-bold text-slate-900">Test Kit (Staging CLI)</h3>
              <p className="mt-1 text-xs text-slate-600">
                Fires seeded prompt traps, price mutations, dropped responses, and duplicate
                webhooks against staging before launch.
              </p>
            </Card>
            <Card variant="light">
              <ShieldCheck className="h-5 w-5 text-[#7C3AED]" />
              <h3 className="mt-2.5 text-sm font-bold text-slate-900">Control Plane (Audit Proof)</h3>
              <p className="mt-1 text-xs text-slate-600">
                Links intent, order, capture, and webhook IDs into one verifiable timeline with
                JSON proof exports.
              </p>
            </Card>
          </div>
        </div>
      </section>

      <PricingSection />
    </div>
  );
}