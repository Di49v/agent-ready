// Opt-in 6-step spotlight tour explaining NovaMart, the external AI shopper, and AgentReady SDK/Test Kit
"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Sparkles, X } from "lucide-react";

export interface TourStep {
  target: string;
  title: string;
  body: string;
  tip?: string;
}

const SAMPLE_PROMPT = "Buy a Casio vintage watch under $35, no extras";

const TOUR_STEPS: TourStep[] = [
  {
    target: "storefront",
    title: "1. Imagine This Is Your Store",
    body: "NovaMart is a demo merchant store with real products and checkout. In production, this is your own store—where AgentReady's Runtime SDK runs inside your backend right before payment.",
  },
  {
    target: "agent-command",
    title: "2. External AI Shoppers Visiting You",
    body: "You don't build this panel—it simulates a customer's external AI shopping agent visiting your site. Type any shopping request here to watch an AI browse, read product pages, and try to buy.",
  },
  {
    target: "purchase-brief",
    title: "3. Buyer Rules Locked Before Browsing",
    body: "Before the AI reads any product page, the customer's budget cap and 'no extras' rules are signed and locked in your backend. Even if the AI gets tricked later, it cannot change these rules.",
  },
  {
    target: "presets-bar",
    title: "4. Test Real Attacks & Edge Cases",
    body: "Use X-Ray Traps to expose hidden prompt injections planted on product pages, or run the 3 presets to test prompt traps, sudden price jumps (HTTP 409), and network-drop double charges.",
  },
  {
    target: "guard-toggle",
    title: "5. Toggle the Runtime SDK Live",
    body: "This switch turns AgentReady's Runtime SDK on or off inside the store backend. Run Unprotected to watch an extra item or overcharge slip through—then flip Protected: ON to stop it at $0 before PayPal is called.",
  },
  {
    target: "sdk-logs-tab",
    title: "6. Live Audit Proof & Pre-Launch Test Kit",
    body: "Every block, pause, and verified payment appears here and syncs to the Control Plane dashboard. Before going live, merchants run our Test Kit CLI in staging to catch these exact bugs first.",
    tip: `Try it yourself: submit "${SAMPLE_PROMPT}" in the AI Shopper command box to watch live discovery and budget enforcement in action.`,
  },
];

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface PlaygroundTourProps {
  open: boolean;
  onClose: () => void;
  onTrySamplePrompt: (samplePrompt: string) => void;
}

export function PlaygroundTour({
  open,
  onClose,
  onTrySamplePrompt,
}: PlaygroundTourProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [viewport, setViewport] = useState({ width: 1280, height: 800 });

  const step = TOUR_STEPS[stepIdx];
  const isFirst = stepIdx === 0;
  const isLast = stepIdx === TOUR_STEPS.length - 1;

  const measureTarget = useCallback(() => {
    if (!open) return;
    setViewport({ width: window.innerWidth, height: window.innerHeight });
    const el = document.querySelector(`[data-tour="${TOUR_STEPS[stepIdx].target}"]`);
    if (!el) {
      setRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    setRect({
      top: r.top,
      left: r.left,
      width: r.width,
      height: r.height,
    });
  }, [open, stepIdx]);

  // Reset to step 0 whenever the tour opens
  useEffect(() => {
    if (open) setStepIdx(0);
  }, [open]);

  // Scroll target gently into view and keep spotlight synced on resize/scroll
  useEffect(() => {
    if (!open) return;
    const el = document.querySelector(`[data-tour="${TOUR_STEPS[stepIdx].target}"]`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
    }
    measureTarget();
    const settleTimer = setTimeout(measureTarget, 260);

    window.addEventListener("resize", measureTarget);
    window.addEventListener("scroll", measureTarget, true);
    return () => {
      clearTimeout(settleTimer);
      window.removeEventListener("resize", measureTarget);
      window.removeEventListener("scroll", measureTarget, true);
    };
  }, [open, stepIdx, measureTarget]);

  // Keyboard navigation (Left / Right / Esc)
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowRight") {
        if (stepIdx < TOUR_STEPS.length - 1) setStepIdx((i) => i + 1);
      } else if (e.key === "ArrowLeft") {
        if (stepIdx > 0) setStepIdx((i) => i - 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, stepIdx, onClose]);

  if (!open) return null;

  const pad = 8;
  const spot = rect
    ? {
        x: Math.max(4, rect.left - pad),
        y: Math.max(4, rect.top - pad),
        w: Math.min(viewport.width - 8, rect.width + pad * 2),
        h: Math.min(viewport.height - 8, rect.height + pad * 2),
      }
    : null;

  // Smart tooltip positioning clamped strictly inside the viewport
  const cardWidth = Math.min(360, viewport.width - 32);
  const estCardHeight = step.tip ? 265 : 210;
  const isMobile = viewport.width < 640;

  let cardStyle: React.CSSProperties;
  if (isMobile || !spot) {
    cardStyle = {
      left: "50%",
      bottom: 16,
      width: cardWidth,
      transform: "translateX(-50%)",
    };
  } else {
    const spaceBelow = viewport.height - (spot.y + spot.h);
    const spaceAbove = spot.y;
    const spaceRight = viewport.width - (spot.x + spot.w);
    const spaceLeft = spot.x;

    let top = spot.y + spot.h + 14;
    let left = spot.x + spot.w / 2 - cardWidth / 2;

    if (spaceBelow >= estCardHeight + 20) {
      top = spot.y + spot.h + 14;
    } else if (spaceAbove >= estCardHeight + 20) {
      top = spot.y - estCardHeight - 14;
    } else if (spaceRight >= cardWidth + 24) {
      left = spot.x + spot.w + 16;
      top = spot.y + 16;
    } else if (spaceLeft >= cardWidth + 24) {
      left = spot.x - cardWidth - 16;
      top = spot.y + 16;
    } else {
      top = Math.max(16, viewport.height - estCardHeight - 16);
    }

    left = Math.max(16, Math.min(viewport.width - cardWidth - 16, left));
    top = Math.max(16, Math.min(viewport.height - estCardHeight - 16, top));

    cardStyle = { top, left, width: cardWidth };
  }

  return (
    <div
      className="fixed inset-0 z-50"
      role="dialog"
      aria-modal="true"
      aria-label="Live Playground Guided Tour"
    >
      {/* Dimmed Backdrop with Crisp Spotlight Cutout */}
      <svg
        className="fixed inset-0 h-full w-full cursor-pointer"
        onClick={onClose}
        aria-hidden="true"
      >
        <defs>
          <mask id="agentready-tour-mask">
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            {spot && (
              <rect
                x={spot.x}
                y={spot.y}
                width={spot.w}
                height={spot.h}
                rx={16}
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="rgba(15, 23, 42, 0.62)"
          mask="url(#agentready-tour-mask)"
        />
      </svg>

      {/* Highlight Border Ring */}
      {spot && (
        <div
          className="pointer-events-none fixed rounded-2xl border-2 border-[#A78BFA] shadow-[0_0_0_4px_rgba(124,58,237,0.28)] transition-all duration-200"
          style={{
            top: spot.y,
            left: spot.x,
            width: spot.w,
            height: spot.h,
          }}
        />
      )}

      {/* Floating Tour Card */}
      <div
        className="fixed z-10 rounded-2xl border border-purple-200 bg-white p-4 shadow-2xl transition-all duration-200"
        style={cardStyle}
      >
        <div className="flex items-start justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F3FF] px-2.5 py-0.5 text-[11px] font-bold text-[#7C3AED]">
            <Sparkles className="h-3 w-3" />
            Step {stepIdx + 1} of {TOUR_STEPS.length}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close tour"
            className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <h3 className="mt-2.5 text-sm font-extrabold text-slate-900">{step.title}</h3>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{step.body}</p>

        {step.tip && (
          <div className="mt-3 rounded-xl border border-purple-200 bg-[#F5F3FF] p-2.5 text-[11px] leading-relaxed text-purple-950">
            {step.tip}
          </div>
        )}

        {/* Progress Dots + Navigation */}
        <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <div className="flex items-center gap-1.5">
            {TOUR_STEPS.map((s, idx) => (
              <button
                key={s.target}
                type="button"
                aria-label={`Go to step ${idx + 1}`}
                onClick={() => setStepIdx(idx)}
                className={`h-1.5 cursor-pointer rounded-full transition-all ${
                  idx === stepIdx ? "w-5 bg-[#7C3AED]" : "w-1.5 bg-slate-200 hover:bg-slate-300"
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {!isFirst && (
              <button
                type="button"
                onClick={() => setStepIdx((i) => i - 1)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </button>
            )}

            {!isLast ? (
              <button
                type="button"
                onClick={() => setStepIdx((i) => i + 1)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#7C3AED] px-3 py-1.5 text-xs font-bold text-white hover:bg-purple-700"
              >
                Next
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Done
                </button>
                <button
                  type="button"
                  onClick={() => onTrySamplePrompt(SAMPLE_PROMPT)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#7C3AED] px-3 py-1.5 text-xs font-bold text-white hover:bg-purple-700"
                >
                  Load Prompt &amp; Try It
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}