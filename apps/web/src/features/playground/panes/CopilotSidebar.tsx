// Right 30% AI Agent Sidebar (Prominent Top Command Input + Brief Lock + Chat & SDK Logs)
"use client";

import type { RefObject } from "react";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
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
  activeTab: "chat" | "sdk";
  onTabChange: (tab: "chat" | "sdk") => void;
  promptInputRef?: RefObject<HTMLInputElement | null>;
  highlightPrompt?: boolean;
}

function formatLogTime(ts: string): string {
  if (!ts.includes("T")) return ts;
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return ts;
  return d.toISOString().slice(11, 19) + "Z";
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
  activeTab,
  onTabChange,
  promptInputRef,
  highlightPrompt = false,
}: CopilotSidebarProps) {
  const latestEvent = events[events.length - 1];

  return (
    <div className="flex h-[680px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-[#F8FAFC] shadow-xs">
      {/* Sidebar Header + Tabs */}
      <div className="flex items-center justify-between border-b border-slate-200 bg-white px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <Bot className="h-4 w-4 text-[#7C3AED]" />
          <div>
            <span className="block text-xs font-extrabold leading-none text-slate-900">
              AI Shopper
            </span>
            <span className="text-[10px] text-slate-400">Simulated customer agent</span>
          </div>
        </div>

        <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => onTabChange("chat")}
            className={`cursor-pointer rounded-md px-2.5 py-1 ${
              activeTab === "chat" ? "bg-white text-[#7C3AED] shadow-2xs" : "text-slate-600"
            }`}
          >
            Agent Chat
          </button>
          <button
            type="button"
            data-tour="sdk-logs-tab"
            onClick={() => onTabChange("sdk")}
            className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 ${
              activeTab === "sdk" ? "bg-[#111022] text-purple-200" : "text-slate-600"
            }`}
          >
            <Terminal className="h-3 w-3" />
            SDK Logs ({events.length})
          </button>
        </div>
      </div>

      {/* PROMINENT TOP COMMAND INPUT (Always visible above the fold — zero scrolling) */}
      <form
        data-tour="agent-command"
        onSubmit={(e) => {
          e.preventDefault();
          if (!isRunning && prompt.trim()) onConfirmAndRun();
        }}
        className={`border-b border-slate-200 bg-white p-3 transition ${
          highlightPrompt ? "bg-purple-50/70 ring-2 ring-inset ring-[#7C3AED]" : ""
        }`}
      >
        <div className="mb-1.5 flex items-center justify-between">
          <label
            htmlFor="agent-prompt-input"
            className="text-[11px] font-bold text-slate-800"
          >
            Command the AI Shopper
          </label>
          <span className="text-[10px] font-medium text-slate-400">Press Enter to run</span>
        </div>

        <div className="flex items-center gap-1.5">
          <input
            id="agent-prompt-input"
            ref={promptInputRef}
            type="text"
            value={prompt}
            disabled={isRunning}
            onChange={(e) => onPromptChange(e.target.value)}
            placeholder="e.g., Buy a Casio vintage watch under $35, no extras"
            className="min-w-0 flex-1 rounded-xl border border-purple-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#7C3AED] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/15 disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={isRunning || !prompt.trim()}
            aria-label="Run AI shopping command"
            className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-xl bg-[#7C3AED] px-3 text-xs font-bold text-white transition hover:bg-purple-700 disabled:opacity-40"
          >
            <Send className="h-3.5 w-3.5" />
            Run
          </button>
        </div>
      </form>

      {/* Compact Purchase Brief Lock Card */}
      <div
        data-tour="purchase-brief"
        className="border-b border-slate-200 bg-emerald-50/70 px-3 py-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-950">
            <Lock className="h-3.5 w-3.5 text-emerald-700" />
            Purchase Brief
          </span>
          <Badge variant={briefLocked ? "green" : "amber"}>
            {briefLocked ? "Signed & Locked" : "Editable"}
          </Badge>
        </div>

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

        <button
          type="button"
          disabled={isRunning || !prompt.trim()}
          onClick={onConfirmAndRun}
          className="mt-2 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#7C3AED] disabled:opacity-50"
        >
          <Lock className="h-3.5 w-3.5" />
          {isRunning ? "Agent Shopping..." : "Confirm, Lock Brief & Run Agent"}
        </button>
      </div>

      {/* TAB 1: AGENT CHAT & LIVE STEPS */}
      {activeTab === "chat" && (
        <div className="flex min-h-0 flex-1 flex-col justify-between p-3.5">
          <div className="space-y-2.5 overflow-y-auto pr-0.5">
            {prompt.trim() && (
              <div className="ml-auto max-w-[92%] rounded-2xl rounded-tr-sm bg-[#7C3AED] px-3 py-2 text-xs text-white">
                {prompt}
              </div>
            )}

            {agentNotes.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 bg-white p-3 text-xs leading-relaxed text-slate-500">
                Type any shopping request above (e.g.,{" "}
                <span className="font-semibold text-slate-700">
                  &ldquo;Buy a Casio vintage watch under $35, no extras&rdquo;
                </span>
                ) and press <strong>Run</strong> to watch the AI browse NovaMart live.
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
            <div className="mt-3 shrink-0 rounded-xl border border-[#7C3AED]/40 bg-[#111022] p-2.5 text-[11px] text-slate-200">
              <div className="flex items-center justify-between gap-2 font-bold">
                <span className="inline-flex items-center gap-1.5 text-purple-300">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{latestEvent.title}</span>
                </span>
                <span className="shrink-0 whitespace-nowrap font-mono text-[10px] text-slate-400">
                  {formatLogTime(latestEvent.timestamp)}
                </span>
              </div>
              <p className="mt-1 text-slate-300">{latestEvent.detail}</p>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: RAW SDK TELEMETRY LOGS */}
      {activeTab === "sdk" && (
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
                  <div className="flex items-start justify-between gap-2 font-bold text-white">
                    <span className="inline-flex items-center gap-1.5 leading-snug">
                      {isFail ? (
                        <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                      ) : isPaused ? (
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                      ) : isBlock ? (
                        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-purple-400" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      )}
                      {ev.title}
                    </span>
                    <span className="shrink-0 whitespace-nowrap font-mono text-[10px] text-slate-400">
                      {formatLogTime(ev.timestamp)}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-300">{ev.detail}</p>
                  <p className="mt-1 font-mono text-[10px] text-purple-300">{ev.verdict}</p>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}