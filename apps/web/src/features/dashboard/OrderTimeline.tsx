// OWNER: Teammate 2 — Live Order Traces & JSON Proof Export
"use client";

import { useState } from "react";
import { CheckCircle2, Download, ShieldCheck, XCircle } from "lucide-react";
import type { OrderTrace } from "@/lib/contracts/agentready";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";

export function OrderTimeline({ traces }: { traces: OrderTrace[] }) {
  const [selectedId, setSelectedId] = useState(traces[0]?.case_id ?? "");
  const active = traces.find((t) => t.case_id === selectedId) ?? traces[0];

  if (!active) return null;

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(active, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${active.case_id.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-proof.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <div className="space-y-2.5 lg:col-span-4">
        {traces.map((trace) => {
          const isSelected = trace.case_id === active.case_id;
          return (
            <button
              key={trace.case_id}
              type="button"
              onClick={() => setSelectedId(trace.case_id)}
              className={`w-full cursor-pointer rounded-2xl border p-4 text-left transition ${
                isSelected
                  ? "border-[#7C3AED] bg-[#F5F3FF]"
                  : "border-slate-200 bg-white hover:border-slate-300"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-[#7C3AED]">{trace.case_id}</span>
                <Badge variant={trace.final_status === "VIOLATION_CHARGED" ? "red" : "green"}>
                  {trace.final_status}
                </Badge>
              </div>
              <p className="mt-1 text-sm font-bold text-slate-900">{trace.customer_label}</p>
              <p className="mt-1 font-mono text-[11px] text-slate-500">
                Quoted ${trace.quoted_total} · Charged ${trace.charged_total}
              </p>
            </button>
          );
        })}
      </div>

      <Card variant="dark" className="lg:col-span-8">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <p className="font-mono text-xs font-semibold text-purple-300">
              {active.case_id} · {active.env.toUpperCase()}
            </p>
            <h2 className="mt-0.5 text-lg font-bold text-white">{active.customer_label}</h2>
            <div className="mt-2 flex flex-wrap gap-2 font-mono text-[11px] text-slate-300">
              <span>intent: {active.intent_id}</span>
              {active.order_id && <span>· order: {active.order_id}</span>}
              {active.capture_id && <span>· capture: {active.capture_id}</span>}
              {active.webhook_event_id && <span>· webhook: {active.webhook_event_id}</span>}
            </div>
          </div>

          <button
            type="button"
            onClick={exportJson}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#7C3AED] px-3.5 py-2 text-xs font-semibold text-white hover:bg-purple-600"
          >
            <Download className="h-3.5 w-3.5" />
            Export JSON Proof
          </button>
        </div>

        <div className="mt-4 space-y-2.5">
          {active.events.map((ev) => {
            const isBlock = ev.verdict.startsWith("BLOCKED");
            const isFail = ev.verdict === "UNPROTECTED_BYPASS";
            return (
              <div
                key={ev.event_id}
                className="flex items-start justify-between gap-3 rounded-xl border border-slate-800 bg-[#1E1B3A] p-3.5"
              >
                <div className="flex items-start gap-2.5">
                  {isFail ? (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                  ) : isBlock ? (
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-purple-400" />
                  ) : (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  )}
                  <div>
                    <p className="text-xs font-bold text-white">{ev.title}</p>
                    <p className="mt-0.5 text-xs text-slate-300">{ev.detail}</p>
                  </div>
                </div>
                <span className="shrink-0 font-mono text-[10px] text-slate-400">
                  {ev.timestamp}
                </span>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}