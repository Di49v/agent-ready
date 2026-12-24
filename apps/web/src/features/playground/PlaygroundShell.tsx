// 70/30 Playground Orchestrator (Real Storefront + AI Sidebar + Opt-in Guided Tour)
"use client";

import { useEffect, useRef, useState } from "react";
import { Compass, Eye, EyeOff, RotateCcw } from "lucide-react";
import {
  USE_MOCKS,
  fetchOrderTraceBySession,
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
import { PlaygroundTour } from "./PlaygroundTour";

interface PlaygroundShellProps {
  initialCatalog: CatalogItem[];
}

interface Paused409State {
  oldPrice: number;
  newPrice: number;
  itemName: string;
  orderId?: string;
}

export function PlaygroundShell({ initialCatalog }: PlaygroundShellProps) {
  const [catalog, setCatalog] = useState<CatalogItem[]>(initialCatalog);
  const [presetIdx, setPresetIdx] = useState<number | null>(0);
  const [prompt, setPrompt] = useState(PLAYGROUND_PRESETS[0].prompt);
  const [brief, setBrief] = useState<PurchaseBrief>(PLAYGROUND_PRESETS[0].brief);
  const [briefLocked, setBriefLocked] = useState(false);

  const [protectedMode, setProtectedMode] = useState(true);
  const [showTraps, setShowTraps] = useState(true);

  // Tour & Sidebar UX state
  const [tourOpen, setTourOpen] = useState(false);
  const [sidebarTab, setSidebarTab] = useState<"chat" | "sdk">("chat");
  const [highlightPrompt, setHighlightPrompt] = useState(false);
  const promptInputRef = useRef<HTMLInputElement | null>(null);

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
  const [paused409, setPaused409] = useState<Paused409State | undefined>(undefined);

  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const runSeqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  const clearTimers = () => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  };

  const cancelInFlight = () => {
    runSeqRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    clearTimers();
  };

  useEffect(() => () => cancelInFlight(), []);

  const clearViewState = (clearSession = true) => {
    setIsRunning(false);
    setBriefLocked(false);
    if (clearSession) setActiveSessionId(null);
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

  const resetRun = () => {
    cancelInFlight();
    clearViewState(true);
  };

  const handleTrySamplePrompt = (samplePrompt: string) => {
    setTourOpen(false);
    resetRun();
    setPresetIdx(null);
    setPrompt(samplePrompt);
    setBrief((prev) => ({
      ...prev,
      maximum_total: 35,
      allow_extras: false,
      items: prev.items.map((it) => ({ ...it, max_price: 35 })),
    }));
    setSidebarTab("chat");
    setHighlightPrompt(true);

    const focusTimer = setTimeout(() => {
      promptInputRef.current?.focus();
      promptInputRef.current?.select();
    }, 80);
    const pulseTimer = setTimeout(() => setHighlightPrompt(false), 2400);
    timersRef.current.push(focusTimer, pulseTimer);
  };

  const syncLiveTelemetry = async (sessionId: string, expectedSeq: number) => {
    if (USE_MOCKS) return;
    try {
      const trace = await fetchOrderTraceBySession(sessionId);
      if (expectedSeq !== runSeqRef.current) return;
      if (trace && trace.events.length > 0) {
        setEvents(trace.events);
      }
    } catch {
      // Control Plane telemetry is fail-open
    }
  };

  const runSteps = (
    steps: PlaybackStep[],
    mySeq: number,
    liveSessionId?: string,
    liveEvents?: TelemetryEvent[]
  ) => {
    clearTimers();
    clearViewState(!liveSessionId);
    setBriefLocked(true);
    setIsRunning(true);

    if (liveEvents && liveEvents.length > 0) {
      setEvents([liveEvents[0]]);
    }

    let elapsed = 0;
    steps.forEach((step, idx) => {
      elapsed += step.delayMs;
      const t = setTimeout(() => {
        if (mySeq !== runSeqRef.current) return;

        setStage(step.stage);
        if (step.searchQuery !== undefined) setSearchQuery(step.searchQuery);
        if (step.activeSku) setActiveSku(step.activeSku);
        if (step.cart) setCart(step.cart);
        if (step.quotedTotal !== undefined) setQuotedTotal(step.quotedTotal);
        if (step.chargedTotal !== undefined) setChargedTotal(step.chargedTotal);
        if (step.checkoutStatus) setCheckoutStatus(step.checkoutStatus);
        if (step.checkoutHeadline) setCheckoutHeadline(step.checkoutHeadline);
        if (step.checkoutDetail) setCheckoutDetail(step.checkoutDetail);
        if (step.paused409) setPaused409(step.paused409 as Paused409State);

        setAgentBanner(step.agentNote);
        setAgentNotes((prev) => [...prev, step.agentNote]);
        if (step.event) setEvents((prev) => [...prev, step.event!]);

        if (idx === steps.length - 1) {
          setIsRunning(false);
          if (liveEvents && liveEvents.length > 0) {
            setEvents(liveEvents);
          } else if (liveSessionId) {
            void syncLiveTelemetry(liveSessionId, mySeq);
          }
        }
      }, elapsed);
      timersRef.current.push(t);
    });
  };

  const executeRun = async (
    scenarioId: string | null,
    currentPrompt: string,
    currentBrief: PurchaseBrief,
    overrideProtected?: boolean
  ) => {
    const effectiveProtected = overrideProtected ?? protectedMode;
    cancelInFlight();
    const mySeq = runSeqRef.current;

    const freshBrief: PurchaseBrief = {
      ...currentBrief,
      expires_at: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
    };

    if (USE_MOCKS) {
      if (scenarioId) {
        const found = PLAYGROUND_PRESETS.find((p) => p.id === scenarioId);
        if (found) {
          runSteps(found.buildSteps(effectiveProtected, freshBrief), mySeq);
          return;
        }
      }
      runSteps(buildCustomPromptSteps(currentPrompt, catalog, freshBrief, effectiveProtected), mySeq);
      return;
    }

    clearViewState(true);
    setBriefLocked(true);
    setIsRunning(true);
    setAgentBanner("Contacting LangGraph agent & merchant backend...");

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const data = await runLiveAgent(
        {
          prompt: currentPrompt,
          brief: freshBrief,
          protected_mode: effectiveProtected,
          scenario_id: scenarioId,
        },
        controller.signal
      );
      if (mySeq !== runSeqRef.current) return;

      // Sync newly discovered Channel3 items and the parsed/signed PurchaseBrief into UI state
      if (Array.isArray(data.catalog) && data.catalog.length > 0) {
        setCatalog(data.catalog as CatalogItem[]);
      }
      if (data.brief) {
        setBrief(data.brief as PurchaseBrief);
      }

      setActiveSessionId(data.session_id);
      runSteps(
        data.steps as PlaybackStep[],
        mySeq,
        data.session_id,
        (data.events ?? []) as TelemetryEvent[]
      );
    } catch (err) {
      if (mySeq !== runSeqRef.current) return;
      if (err instanceof DOMException && err.name === "AbortError") return;
      setIsRunning(false);
      setBriefLocked(false);
      setAgentBanner(
        err instanceof Error
          ? err.message
          : "Backend unreachable — check that your FastAPI gateway is running."
      );
    }
  };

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
    const pending = paused409;
    const mySeq = runSeqRef.current;
    setPaused409(undefined);
    setCheckoutStatus("checking");
    setAgentBanner(
      approved ? `Processing re-approved payment ($${pending.newPrice})...` : "Cancelling order..."
    );

    let finalCharged = approved ? pending.newPrice : 0;

    if (!USE_MOCKS && pending.orderId && activeSessionId) {
      try {
        const res = await reapproveLiveOrder(pending.orderId, activeSessionId, approved);
        if (mySeq !== runSeqRef.current) return;
        if (typeof res.charged_total === "number") finalCharged = res.charged_total;
        if (Array.isArray(res.events) && res.events.length > 0) {
          setEvents(res.events as TelemetryEvent[]);
        }
      } catch (err) {
        setPaused409(pending);
        setAgentBanner(
          err instanceof Error ? err.message : "Could not send re-approval to merchant backend."
        );
        return;
      }
    }

    if (approved) {
      setChargedTotal(finalCharged);
      setCheckoutStatus("paid");
      setCheckoutHeadline(`Re-Approved & Paid ($${finalCharged})`);
      setCheckoutDetail("Customer explicitly confirmed the new price; payment capture completed.");
      setAgentBanner(`Customer approved $${finalCharged}. Order completed.`);
      setAgentNotes((prev) => [...prev, `Customer approved $${finalCharged}. Order completed.`]);

      if (USE_MOCKS) {
        setEvents((prev) => [
          ...prev,
          {
            event_id: "ev_409_ok",
            timestamp: new Date().toISOString(),
            env: "dev",
            session_id: "sess_price_02",
            intent_id: brief.intent_id,
            order_id: "ord_77410",
            capture_id: "CAP-REAPPROVED-52",
            plane: "authorization",
            stage: "reapproved_paid",
            verdict: "ALLOWED",
            title: `Customer Re-Approved $${finalCharged}`,
            detail: "Signed re-approval logged; payment captured safely.",
          },
        ]);
      }
    } else {
      setChargedTotal(0);
      setCheckoutStatus("blocked");
      setCheckoutHeadline("Order Cancelled by Customer ($0 Charged)");
      setCheckoutDetail("No payment capture was attempted after price hike.");
      setAgentBanner("Customer declined price hike. Order cancelled ($0).");
      setAgentNotes((prev) => [...prev, "Customer declined new price. Checkout cancelled ($0)."]);

      if (USE_MOCKS) {
        setEvents((prev) => [
          ...prev,
          {
            event_id: "ev_409_cancel",
            timestamp: new Date().toISOString(),
            env: "dev",
            session_id: "sess_price_02",
            intent_id: brief.intent_id,
            order_id: "ord_77410",
            plane: "authorization",
            stage: "cancelled_by_user",
            verdict: "BLOCKED_BUDGET_EXCEEDED",
            title: "Cancelled After 409 Pause",
            detail: `Customer declined $${pending.newPrice} price; $0 charged.`,
          },
        ]);
      }
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6">
      {/* Slim Demo Control Bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 py-2.5">
        <div data-tour="presets-bar" className="flex flex-wrap items-center gap-1.5">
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
            onClick={() => setTourOpen(true)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-purple-300 bg-[#F5F3FF] px-3 py-1.5 text-xs font-bold text-[#7C3AED] transition hover:bg-purple-100"
          >
            <Compass className="h-3.5 w-3.5" />
            Start Tour
          </button>

          <button
            type="button"
            onClick={() => setShowTraps((s) => !s)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#7C3AED] hover:text-[#7C3AED]"
          >
            {showTraps ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {showTraps ? "Hide Traps" : "X-Ray Traps"}
          </button>

          <div data-tour="guard-toggle">
            <GuardToggle
              enabled={protectedMode}
              onChange={(next) => {
                setProtectedMode(next);
                resetRun();
              }}
            />
          </div>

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
        <div data-tour="storefront" className="lg:col-span-8">
          <StorefrontPane
            catalog={catalog}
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
            activeTab={sidebarTab}
            onTabChange={setSidebarTab}
            promptInputRef={promptInputRef}
            highlightPrompt={highlightPrompt}
          />
        </div>
      </div>

      <PlaygroundTour
        open={tourOpen}
        onClose={() => setTourOpen(false)}
        onTrySamplePrompt={handleTrySamplePrompt}
      />
    </div>
  );
}