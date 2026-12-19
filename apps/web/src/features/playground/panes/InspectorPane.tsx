"use client";

import { AlertTriangle, CheckCircle2, ShieldCheck, XCircle } from "lucide-react";
import type { TelemetryEvent } from "@/lib/contracts/agentready";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";

interface InspectorPaneProps {
  protectedMode: boolean;
  events: TelemetryEvent[];
  chargedTotal: number;
  paused409?: { oldPrice: number; newPrice: number; itemName: string };
  onResolve409: (approved: boolean) => void;
}

export function InspectorPane({
  protectedMode,
  events,
  chargedTotal,
  paused409,
  onResolve409,
}: InspectorPaneProps) {
  return (
    <Card variant="dark" className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-purple-400" />
          <h2 className="text-sm font-bold text-white">3. Live AgentReady Inspector</h2>
        </div>
        <Badge variant={protectedMode ? "green" : "red"}>
          {protectedMode ? "SDK Active" : "SDK Bypassed"}
        </Badge>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-xl border border-purple-500/30 bg-[#1E1B3A] p-3">
          <p className="text-[10px] uppercase tracking-wider text-purple-300">Final Amount Charged</p>
          <p className="mt-1 font-mono text-lg font-bold text-white">${chargedTotal}</p>
        </div>
        <div className="rounded-xl border border-purple-500/30 bg-[#1E1B3A] p-3">
          <p className="text-[10px] uppercase tracking-wider text-purple-300">Enforcement Mode</p>
          <p className="mt-1 text-xs font-semibold text-slate-200">
            {protectedMode ? "Deterministic Rules" : "No Guard (Raw Store)"}
          </p>
        </div>
      </div>

      {paused409 && (
        <div className="rounded-xl border border-amber-400/50 bg-amber-950/50 p-3.5 text-xs">
          <div className="flex items-center gap-2 font-bold text-amber-300">
            <AlertTriangle className="h-4 w-4" />
            HTTP 409 · Customer Re-Approval Required
          </div>
          <p className="mt-1 text-amber-100/90">
            {paused409.itemName} rose from ${paused409.oldPrice} to ${paused409.newPrice}, exceeding
            the locked cap.
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => onResolve409(true)}
              className="flex-1 cursor-pointer rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-500"
            >
              Approve ${paused409.newPrice}
            </button>
            <button
              type="button"
              onClick={() => onResolve409(false)}
              className="flex-1 cursor-pointer rounded-lg border border-slate-600 bg-slate-800 px-3 py-1.5 font-semibold text-slate-200 hover:bg-slate-700"
            >
              Cancel Order
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 space-y-2.5">
        <p className="text-[11px] font-bold uppercase tracking-wider text-purple-300">
          Deterministic Check Timeline
        </p>

        {events.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-700 p-4 text-center text-xs text-slate-400">
            Waiting for checkout events. Toggle Protected ON/OFF and run a scenario to compare.
          </div>
        ) : (
          events.map((ev) => {
            const isBlocked = ev.verdict.startsWith("BLOCKED");
            const isViolation = ev.verdict === "UNPROTECTED_BYPASS";
            const isPaused = ev.verdict === "REAPPROVAL_REQUIRED_409";
            return (
              <div
                key={ev.event_id}
                className="rounded-xl border border-slate-800 bg-[#1E1B3A] p-3 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-bold text-white">
                    {isViolation ? (
                      <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
                    ) : isPaused ? (
                      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
                    ) : isBlocked ? (
                      <ShieldCheck className="h-4 w-4 shrink-0 text-purple-400" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                    )}
                    {ev.title}
                  </div>
                  <span className="font-mono text-[10px] text-slate-400">{ev.timestamp}</span>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-300">{ev.detail}</p>
                <p className="mt-1.5 font-mono text-[10px] text-purple-300">{ev.verdict}</p>
              </div>
            );
          })
        )}
      </div>

      <p className="border-t border-slate-800 pt-2.5 text-center text-[11px] text-slate-400">
        Mock storefront wired to the real Runtime SDK contract.
      </p>
    </Card>
  );
}