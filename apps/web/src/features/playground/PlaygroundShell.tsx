// OWNER: Teammate 2 — Main 3-Pane Playground Orchestrator
"use client";

import { useState } from "react";
import { RotateCcw } from "lucide-react";
import type { CartLineItem, CatalogItem, TelemetryEvent } from "@/lib/contracts/agentready";
import { GuardToggle } from "@/components/ui/GuardToggle";
import { PLAYGROUND_PRESETS } from "./presets";
import { ShopperPane } from "./panes/ShopperPane";
import { StorePane } from "./panes/StorePane";
import { InspectorPane } from "./panes/InspectorPane";

interface PlaygroundShellProps {
  initialCatalog: CatalogItem[];
}

export function PlaygroundShell({ initialCatalog }: PlaygroundShellProps) {
  const [presetIdx, setPresetIdx] = useState(0);
  const preset = PLAYGROUND_PRESETS[presetIdx];

  const [prompt, setPrompt] = useState(preset.prompt);
  const [protectedMode, setProtectedMode] = useState(true);
  const [showTraps, setShowTraps] = useState(true);

  const [cart, setCart] = useState<CartLineItem[]>([]);
  const [quotedTotal, setQuotedTotal] = useState(0);
  const [chargedTotal, setChargedTotal] = useState(0);
  const [agentLog, setAgentLog] = useState<string[]>([]);
  const [events, setEvents] = useState<TelemetryEvent[]>([]);
  const [paused409, setPaused409] = useState<
    { oldPrice: number; newPrice: number; itemName: string } | undefined
  >(undefined);

  const resetRun = () => {
    setCart([]);
    setQuotedTotal(0);
    setChargedTotal(0);
    setAgentLog([]);
    setEvents([]);
    setPaused409(undefined);
  };

  const selectPreset = (idx: number) => {
    setPresetIdx(idx);
    setPrompt(PLAYGROUND_PRESETS[idx].prompt);
    resetRun();
  };

  const handleRun = () => {
    const result = preset.run(protectedMode);
    setCart(result.cart);
    setQuotedTotal(result.quotedTotal);
    setChargedTotal(result.chargedTotal);
    setAgentLog(result.agentLog);
    setEvents(result.events);
    setPaused409(result.paused409);
  };

  const handleResolve409 = (approved: boolean) => {
    if (!paused409) return;
    setPaused409(undefined);
    if (approved) {
      setChargedTotal(paused409.newPrice);
      setEvents((prev) => [
        ...prev,
        {
          event_id: "sim_409_ok",
          timestamp: "00:04.200",
          env: "dev",
          session_id: "sess_live_02",
          intent_id: preset.brief.intent_id,
          order_id: "ord_sim_910",
          capture_id: "CAP-REAPPROVED-52",
          plane: "authorization",
          stage: "reapproved_paid",
          verdict: "ALLOWED",
          title: `Customer Re-Approved $${paused409.newPrice}`,
          detail: "Signed re-approval recorded; PayPal capture completed safely.",
        },
      ]);
    } else {
      setChargedTotal(0);
      setEvents((prev) => [
        ...prev,
        {
          event_id: "sim_409_cancel",
          timestamp: "00:04.200",
          env: "dev",
          session_id: "sess_live_02",
          intent_id: preset.brief.intent_id,
          order_id: "ord_sim_910",
          plane: "authorization",
          stage: "cancelled_by_user",
          verdict: "BLOCKED_BUDGET_EXCEEDED",
          title: "Order Cancelled by Customer ($0 Charged)",
          detail: "No payment capture was attempted.",
        },
      ]);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            AgentReady <span className="text-[#7C3AED]">Playground</span>
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Mock demo store &amp; AI shopper wired to test Unprotected vs. Protected checkouts side by side.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <GuardToggle
            enabled={protectedMode}
            onChange={(next) => {
              setProtectedMode(next);
              resetRun();
            }}
          />
          <button
            type="button"
            onClick={resetRun}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-slate-500">Demo Presets:</span>
        {PLAYGROUND_PRESETS.map((item, idx) => (
          <button
            key={item.id}
            type="button"
            onClick={() => selectPreset(idx)}
            className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition ${
              idx === presetIdx
                ? "border-[#7C3AED] bg-[#F5F3FF] text-[#7C3AED]"
                : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <ShopperPane
          prompt={prompt}
          onPromptChange={setPrompt}
          brief={preset.brief}
          agentLog={agentLog}
          onRun={handleRun}
        />
        <StorePane
          catalog={initialCatalog}
          showTraps={showTraps}
          onToggleTraps={() => setShowTraps((s) => !s)}
          cart={cart}
          quotedTotal={quotedTotal}
        />
        <InspectorPane
          protectedMode={protectedMode}
          events={events}
          chargedTotal={chargedTotal}
          paused409={paused409}
          onResolve409={handleResolve409}
        />
      </div>
    </div>
  );
}