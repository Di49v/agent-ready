// 70/30 Playground Orchestrator (Real Storefront + AI Sidebar)
"use client";

import { useEffect, useRef, useState } from "react";
import { Eye, EyeOff, RotateCcw } from "lucide-react";
import {
  USE_MOCKS,
  fetchOrderTraces,
  reapproveLiveOrder,
  runLiveAgent,
} from "@/lib/api/client";
import type {
  CartLineItem,
  CatalogItem,
  PurchaseBrief,
  StoreStage,
  TelemetryEvent,
} from "@/lib/contracts/agentready";
import { GuardToggle } from "@/components/ui/GuardToggle";
import { buildCustomPromptSteps, PLAYGROUND_PRESETS, type PlaybackStep } from "./presets";
import { StorefrontPane } from "./panes/StorefrontPane";
import { CopilotSidebar } from "./panes/CopilotSidebar";

interface PlaygroundShellProps {
  initialCatalog: CatalogItem[];
}

const STEP_DELAY_MS = 2200;

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException("Playback cancelled", "AbortError"));
      return;
    }

    const timeout = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timeout);
      reject(new DOMException("Playback cancelled", "AbortError"));
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

export function PlaygroundShell({ initialCatalog }: PlaygroundShellProps) {
  const [presetIdx, setPresetIdx] = useState<number | null>(0);
  const [prompt, setPrompt] = useState(PLAYGROUND_PRESETS[0].prompt);
  const [brief, setBrief] = useState<PurchaseBrief>(PLAYGROUND_PRESETS[0].brief);
  const [briefLocked, setBriefLocked] = useState(false);

  const [protectedMode, setProtectedMode] = useState(true);
  const [showTraps, setShowTraps] = useState(true);

  // Storefront UI state
  const [stage, setStage] = useState<StoreStage>("catalog");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [activeSku, setActiveSku] = useState(initialCatalog[0]?.sku ?? "PB-FAST-20K");
  const [cart, setCart] = useState<CartLineItem[]>([]);
  const [quotedTotal, setQuotedTotal] = useState(0);
  const [chargedTotal, setChargedTotal] = useState(0);

  // Playback & Telemetry state
  const [isRunning, setIsRunning] = useState(false);
  const [agentBanner, setAgentBanner] = useState("");
  const [agentNotes, setAgentNotes] = useState<string[]>([]);
  const [events, setEvents] = useState<TelemetryEvent[]>([]);
  const [checkoutStatus, setCheckoutStatus] = useState<
    "idle" | "checking" | "blocked" | "paused_409" | "paid" | "violation_paid"
  >("idle");
  const [checkoutHeadline, setCheckoutHeadline] = useState("");
  const [checkoutDetail, setCheckoutDetail] = useState("");
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  // Update paused409 type to include optional live orderId:
  const [paused409, setPaused409] = useState<
    { oldPrice: number; newPrice: number; itemName: string; orderId?: string } | undefined
  >(undefined);

  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const runControllerRef = useRef<AbortController | null>(null);

  const clearTimers = () => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  };

  const scheduleTimeout = (callback: () => void, delayMs: number) => {
    const timer = setTimeout(() => {
      timersRef.current = timersRef.current.filter((activeTimer) => activeTimer !== timer);
      callback();
    }, delayMs);
    timersRef.current.push(timer);
  };

  useEffect(
    () => () => {
      runControllerRef.current?.abort();
      clearTimers();
    },
    []
  );

  const resetRun = () => {
    runControllerRef.current?.abort();
    runControllerRef.current = null;
    clearTimers();
    setIsRunning(false);
    setBriefLocked(false);
    setStage("catalog");
    setSearchQuery("");
    setSelectedCategory("All");
    setCart([]);
    setQuotedTotal(0);
    setChargedTotal(0);
    setAgentBanner("");
    setAgentNotes([]);
    setEvents([]);
    setCheckoutStatus("idle");
    setCheckoutHeadline("");
    setCheckoutDetail("");
    setPaused409(undefined);
  };

  const runSteps = async (steps: PlaybackStep[], signal: AbortSignal) => {
    try {
      for (let idx = 0; idx < steps.length; idx += 1) {
        const step = steps[idx];
        if (idx > 0) await sleep(Math.max(STEP_DELAY_MS, step.delayMs), signal);
        if (signal.aborted) return;

        setStage(step.stage);
        if (step.searchQuery !== undefined) setSearchQuery(step.searchQuery);
        if (step.activeSku) setActiveSku(step.activeSku);
        if (step.cart) setCart(step.cart);
        if (step.quotedTotal !== undefined) setQuotedTotal(step.quotedTotal);
        if (step.chargedTotal !== undefined) setChargedTotal(step.chargedTotal);
        if (step.checkoutStatus) setCheckoutStatus(step.checkoutStatus);
        if (step.checkoutHeadline) setCheckoutHeadline(step.checkoutHeadline);
        if (step.checkoutDetail) setCheckoutDetail(step.checkoutDetail);
        if (step.paused409) setPaused409(step.paused409);

        setAgentBanner(step.agentNote);
        setAgentNotes((prev) => [...prev, step.agentNote]);
        if (step.event) setEvents((prev) => [...prev, step.event!]);
      }
      if (!signal.aborted) setIsRunning(false);
    } catch (error) {
      if (!signal.aborted) throw error;
    }
  };

  // Wire preset & button handlers to executeRun:
  const handleSelectPreset = (idx: number) => {
    const p = PLAYGROUND_PRESETS[idx];
    setPresetIdx(idx);
    setPrompt(p.prompt);
    setBrief(p.brief);
    void executeRun(p.id, p.prompt, p.brief);
  };

  const handleConfirmAndRun = () => {
    const matchedPreset =
      presetIdx !== null && prompt === PLAYGROUND_PRESETS[presetIdx].prompt
        ? PLAYGROUND_PRESETS[presetIdx].id
        : null;
    if (!matchedPreset) setPresetIdx(null);
    void executeRun(matchedPreset, prompt, brief);
  };

  const handleManualAdd = (item: CatalogItem) => {
    setCart((prev) => {
      const exists = prev.find((l) => l.sku === item.sku);
      const next = exists
        ? prev.map((l) => (l.sku === item.sku ? { ...l, qty: l.qty + 1 } : l))
        : [...prev, { sku: item.sku, name: item.name, unit_price: item.price, qty: 1 }];
      setQuotedTotal(next.reduce((sum, l) => sum + l.unit_price * l.qty, 0));
      return next;
    });
  };

  const handleResolve409 = async (approved: boolean) => {
    if (!paused409) return;
    setPaused409(undefined);
    if (!USE_MOCKS && paused409.orderId && activeSessionId) {
      await reapproveLiveOrder(paused409.orderId, activeSessionId, approved);
      scheduleTimeout(() => void syncLiveTelemetry(activeSessionId), 400);
    }
    if (approved) {
      setChargedTotal(paused409.newPrice);
      setCheckoutStatus("paid");
      setCheckoutHeadline(`Re-Approved & Paid ($${paused409.newPrice})`);
      setCheckoutDetail("Customer explicitly confirmed the new price; PayPal capture completed.");
      setAgentNotes((prev) => [...prev, `Customer approved $${paused409.newPrice}. Order completed.`]);
      setEvents((prev) => [
        ...prev,
        {
          event_id: "ev_409_ok",
          timestamp: "00:05.10s",
          env: "dev",
          session_id: "sess_price_02",
          intent_id: brief.intent_id,
          order_id: "ord_77410",
          capture_id: "CAP-REAPPROVED-52",
          plane: "authorization",
          stage: "reapproved_paid",
          verdict: "ALLOWED",
          title: `Customer Re-Approved $${paused409.newPrice}`,
          detail: "Signed re-approval logged; payment captured safely.",
        },
      ]);
    } else {
      setChargedTotal(0);
      setCheckoutStatus("blocked");
      setCheckoutHeadline("Order Cancelled by Customer ($0 Charged)");
      setCheckoutDetail("No payment capture was attempted after price hike.");
      setAgentNotes((prev) => [...prev, "Customer declined new price. Checkout cancelled ($0)."]);
      setEvents((prev) => [
        ...prev,
        {
          event_id: "ev_409_cancel",
          timestamp: "00:05.10s",
          env: "dev",
          session_id: "sess_price_02",
          intent_id: brief.intent_id,
          order_id: "ord_77410",
          plane: "authorization",
          stage: "cancelled_by_user",
          verdict: "BLOCKED_BUDGET_EXCEEDED",
          title: "Cancelled After 409 Pause",
          detail: "Customer declined $52 price; $0 charged.",
        },
      ]);
    }
  };

  const syncLiveTelemetry = async (sessionId: string) => {
    if (USE_MOCKS) return;
    try {
      const traces = await fetchOrderTraces();
      const matched = traces.find((t) => t.session_id === sessionId);
      if (matched) setEvents(matched.events);
    } catch {
      // Control Plane telemetry is fail-open
    }
  };

  const executeRun = async (
    scenarioId: string | null,
    currentPrompt: string,
    currentBrief: PurchaseBrief
  ) => {
    resetRun();
    const controller = new AbortController();
    runControllerRef.current = controller;
    setBriefLocked(true);
    setIsRunning(true);

    if (USE_MOCKS) {
      if (scenarioId) {
        const found = PLAYGROUND_PRESETS.find((p) => p.id === scenarioId);
        if (found) {
          void runSteps(found.buildSteps(protectedMode, currentBrief), controller.signal);
          return;
        }
      }
      void runSteps(
        buildCustomPromptSteps(currentPrompt, initialCatalog, currentBrief, protectedMode),
        controller.signal
      );
      return;
    }

    // Live FastAPI + LangGraph execution
    setAgentBanner("Contacting LangGraph agent & merchant backend...");

    try {
      const data = await runLiveAgent({
        prompt: currentPrompt,
        brief: currentBrief,
        protected_mode: protectedMode,
        scenario_id: scenarioId,
      });
      if (controller.signal.aborted) return;
      setActiveSessionId(data.session_id);
      void runSteps(data.steps as PlaybackStep[], controller.signal);
      // Pull persisted SDK events from Control Plane (:8002) into the right-sidebar SDK Logs tab
      scheduleTimeout(() => void syncLiveTelemetry(data.session_id), 2800);
    } catch (err) {
      if (controller.signal.aborted) return;
      setIsRunning(false);
      setAgentBanner(
        err instanceof Error ? err.message : "Backend unreachable — check ports 8001/8002/8003."
      );
    }
  };


  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6">
      {/* Slim Demo Control Bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-bold text-slate-700">Live Presets:</span>
          {PLAYGROUND_PRESETS.map((p, idx) => (
            <button
              key={p.id}
              type="button"
              onClick={() => handleSelectPreset(idx)}
              className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition ${
                presetIdx === idx
                  ? "border-[#7C3AED] bg-[#F5F3FF] text-[#7C3AED]"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowTraps((s) => !s)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#7C3AED] hover:text-[#7C3AED]"
          >
            {showTraps ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {showTraps ? "Hide Traps" : "X-Ray Traps"}
          </button>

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
            className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* 70% Storefront (Left) + 30% AI Copilot Sidebar (Right) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <StorefrontPane
            catalog={initialCatalog}
            stage={stage}
            onStageChange={setStage}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            selectedCategory={selectedCategory}
            onCategoryChange={setSelectedCategory}
            activeSku={activeSku}
            onSelectProduct={(sku) => {
              setActiveSku(sku);
              setStage("product");
            }}
            showTraps={showTraps}
            isAgentRunning={isRunning}
            agentBanner={agentBanner}
            cart={cart}
            onManualAdd={handleManualAdd}
            quotedTotal={quotedTotal}
            chargedTotal={chargedTotal}
            protectedMode={protectedMode}
            checkoutStatus={checkoutStatus}
            checkoutHeadline={checkoutHeadline}
            checkoutDetail={checkoutDetail}
            paused409={paused409}
            onResolve409={handleResolve409}
          />
        </div>

        <div className="lg:col-span-4">
          <CopilotSidebar
            prompt={prompt}
            onPromptChange={(val) => {
              setPrompt(val);
              setPresetIdx(null);
            }}
            brief={brief}
            briefLocked={briefLocked}
            onUpdateBriefCap={(maxTotal, allowExtras) =>
              setBrief((prev) => ({
                ...prev,
                maximum_total: maxTotal,
                allow_extras: allowExtras,
                items: prev.items.map((it) => ({ ...it, max_price: maxTotal })),
              }))
            }
            onConfirmAndRun={handleConfirmAndRun}
            agentNotes={agentNotes}
            events={events}
            isRunning={isRunning}
          />
        </div>
      </div>
    </div>
  );
}