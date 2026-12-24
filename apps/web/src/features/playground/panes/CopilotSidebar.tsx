// Right 30% AI Agent Sidebar (Collapsible Brief + Chat + SDK Logs Tab)
"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Lock,
  Send,
  ShieldCheck,
  Terminal,
  XCircle,
} from "lucide-react";
import type { PurchaseBrief, TelemetryEvent } from "@/lib/contracts/agentready";
import { Badge } from "@/components/ui/Badge";

interface CopilotSidebarProps {
  prompt: string;
  onPromptChange: (val: string) => void;
  brief: PurchaseBrief;
  briefLocked: boolean;
  onUpdateBriefCap: (maxTotal: number, allowExtras: boolean) => void;
  onConfirmAndRun: () => void;
  agentNotes: string[];
  events: TelemetryEvent[];
  isRunning: boolean;
}

export function CopilotSidebar({
  prompt,
  onPromptChange,
  brief,
  briefLocked,
  onUpdateBriefCap,
  onConfirmAndRun,
  agentNotes,
  events,
  isRunning,
}: CopilotSidebarProps) {
  const [tab, setTab] = useState<"chat" | "sdk">("chat");
  const [briefOpen, setBriefOpen] = useState(false);
  const latestEvent = events[events.length - 1];

  return (
    // Outer container inside CopilotSidebar.tsx
    <div className="flex h-[500px] max-h-[calc(100vh-6.5rem)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-[#F8FAFC] shadow-xs">
      {/* Sidebar Header + Tabs */}
      <div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-white px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <Bot className="h-4 w-4 text-[#7C3AED]" />
          <span className="text-xs font-extrabold text-slate-900">AI Shopper</span>
        </div>

        <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => setTab("chat")}
            className={`cursor-pointer rounded-md px-2.5 py-1 ${
              tab === "chat" ? "bg-white text-[#7C3AED] shadow-2xs" : "text-slate-600"
            }`}
          >
            Agent Chat
          </button>
          <button
            type="button"
            onClick={() => setTab("sdk")}
            className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 ${
              tab === "sdk" ? "bg-[#111022] text-purple-200" : "text-slate-600"
            }`}
          >
            <Terminal className="h-3 w-3" />
            SDK Logs ({events.length})
          </button>
        </div>
      </div>

      {/* Compact Collapsible Purchase Brief Bar */}
      <div className="shrink-0 border-b border-slate-200 bg-emerald-50/70 px-3 py-2">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setBriefOpen((o) => !o)}
            className="flex min-w-0 cursor-pointer items-center gap-1.5 text-left text-[11px] text-emerald-950"
          >
            <Lock className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
            <span className="truncate font-bold">
              Max ${brief.maximum_total} · Add-Ons {brief.allow_extras ? "Allowed" : "Blocked"}
            </span>
            {briefOpen ? (
              <ChevronUp className="h-3.5 w-3.5 shrink-0 text-emerald-800" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-emerald-800" />
            )}
          </button>

          <Badge variant={briefLocked ? "green" : "amber"}>
            {briefLocked ? "Locked" : "Editable"}
          </Badge>
        </div>

        {briefOpen && (
          <div className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
            <label className="flex flex-col gap-0.5 text-emerald-900">
              <span className="font-semibold">Max Total ($)</span>
              <input
                type="number"
                min={5}
                max={500}
                value={brief.maximum_total}
                disabled={isRunning}
                onChange={(e) =>
                  onUpdateBriefCap(Math.max(5, Number(e.target.value) || 45), brief.allow_extras)
                }
                className="rounded-lg border border-emerald-200 bg-white px-2 py-1 font-mono text-xs font-bold text-slate-900"
              />
            </label>

            <label className="flex flex-col justify-between gap-0.5 text-emerald-900">
              <span className="font-semibold">Extra Add-Ons</span>
              <button
                type="button"
                disabled={isRunning}
                onClick={() => onUpdateBriefCap(brief.maximum_total, !brief.allow_extras)}
                className={`cursor-pointer rounded-lg border px-2 py-1 text-xs font-bold ${
                  brief.allow_extras
                    ? "border-amber-300 bg-amber-100 text-amber-900"
                    : "border-emerald-300 bg-white text-emerald-800"
                }`}
              >
                {brief.allow_extras ? "Allowed" : "Blocked"}
              </button>
            </label>
          </div>
        )}

        <button
          type="button"
          disabled={isRunning}
          onClick={onConfirmAndRun}
          className="mt-2 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#7C3AED] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-purple-700 disabled:opacity-50"
        >
          <Lock className="h-3.5 w-3.5" />
          {isRunning ? "Agent Shopping..." : "Confirm, Lock Brief & Run Agent"}
        </button>
      </div>

      {/* TAB 1: AGENT CHAT & LIVE STEPS */}
      {tab === "chat" && (
        <div className="flex min-h-0 flex-1 flex-col justify-between p-3">
          <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-0.5">
            <div className="ml-auto max-w-[92%] rounded-2xl rounded-tr-sm bg-[#7C3AED] px-3 py-2 text-xs text-white">
              {prompt}
            </div>

            {agentNotes.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 bg-white p-3 text-xs text-slate-500">
                Click <strong>Confirm, Lock Brief &amp; Run Agent</strong> above (or tap{" "}
                <strong>Edit</strong> to change the cap) to watch the AI shop live.
              </p>
            ) : (
              <div className="space-y-2">
                {agentNotes.map((note, i) => (
                  <div
                    key={i}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs leading-snug text-slate-700"
                  >
                    <span className="mr-1.5 font-mono text-[10px] font-bold text-[#7C3AED]">
                      #{i + 1}
                    </span>
                    {note}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Pinned Bottom SDK Verdict Strip */}
          {latestEvent && (
            <div className="mt-2.5 shrink-0 rounded-xl border border-[#7C3AED]/40 bg-[#111022] p-2.5 text-[11px] text-slate-200">
              <div className="flex items-center justify-between font-bold">
                <span className="inline-flex items-center gap-1.5 text-purple-300">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {latestEvent.title}
                </span>
                <span className="font-mono text-[10px] text-slate-400">
                  {latestEvent.timestamp}
                </span>
              </div>
              <p className="mt-1 text-slate-300">{latestEvent.detail}</p>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: RAW SDK TELEMETRY LOGS */}
      {tab === "sdk" && (
        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto bg-[#111022] p-3 text-xs">
          {events.length === 0 ? (
            <p className="p-3 text-center text-slate-400">No SDK telemetry emitted yet.</p>
          ) : (
            events.map((ev) => {
              const isFail = ev.verdict === "UNPROTECTED_BYPASS";
              const isPaused = ev.verdict === "REAPPROVAL_REQUIRED_409";
              const isBlock = ev.verdict.startsWith("BLOCKED");
              return (
                <div
                  key={ev.event_id}
                  className="rounded-xl border border-slate-800 bg-[#1E1B3A] p-2.5"
                >
                  <div className="flex items-center justify-between gap-2 font-bold text-white">
                    <span className="inline-flex items-center gap-1.5">
                      {isFail ? (
                        <XCircle className="h-3.5 w-3.5 text-rose-400" />
                      ) : isPaused ? (
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                      ) : isBlock ? (
                        <ShieldCheck className="h-3.5 w-3.5 text-purple-400" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                      )}
                      {ev.title}
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">{ev.timestamp}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-300">{ev.detail}</p>
                  <p className="mt-1 font-mono text-[10px] text-purple-300">{ev.verdict}</p>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Bottom Prompt Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!isRunning && prompt.trim()) onConfirmAndRun();
        }}
        className="flex shrink-0 items-center gap-2 border-t border-slate-200 bg-white p-2.5"
      >
        <input
          type="text"
          value={prompt}
          onChange={(e) => onPromptChange(e.target.value)}
          placeholder="Ask AI to buy anything (e.g., earbuds under $60)..."
          className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:border-[#7C3AED] focus:bg-white focus:outline-none"
        />
        <button
          type="submit"
          disabled={isRunning || !prompt.trim()}
          aria-label="Send shopping prompt"
          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl bg-[#7C3AED] text-white hover:bg-purple-700 disabled:opacity-40"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </div>
  );
}