// OWNER: Teammate 2 — Left Pane (Customer request, locked brief preview, AI agent trace)
"use client";

import { Bot, Lock, Play } from "lucide-react";
import type { PurchaseBrief } from "@/lib/contracts/agentready";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";

interface ShopperPaneProps {
  prompt: string;
  onPromptChange: (val: string) => void;
  brief: PurchaseBrief;
  agentLog: string[];
  onRun: () => void;
}

export function ShopperPane({
  prompt,
  onPromptChange,
  brief,
  agentLog,
  onRun,
}: ShopperPaneProps) {
  return (
    <Card variant="surface" className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bot className="h-4 w-4 text-[#7C3AED]" />
          <h2 className="text-sm font-bold text-slate-900">1. AI Shopper & Locked Brief</h2>
        </div>
        <Badge variant="amber">Untrusted LLM</Badge>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-semibold text-slate-600">
          Customer Shopping Instruction
        </label>
        <textarea
          value={prompt}
          onChange={(e) => onPromptChange(e.target.value)}
          rows={2}
          className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-800 focus:border-[#7C3AED] focus:outline-none"
        />
        <button
          type="button"
          onClick={onRun}
          className="mt-2 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#7C3AED] px-4 py-2 text-xs font-semibold text-white transition hover:bg-purple-700"
        >
          <Play className="h-3.5 w-3.5" />
          Run Simulated AI Checkout
        </button>
      </div>

      <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-900">
            <Lock className="h-3.5 w-3.5 text-emerald-700" />
            Signed Purchase Brief (Locked Pre-Browsing)
          </span>
          <span className="font-mono text-[10px] text-emerald-700">{brief.intent_id}</span>
        </div>
        <pre className="overflow-x-auto rounded-lg bg-[#111022] p-2.5 font-mono text-[11px] leading-relaxed text-purple-100">
{JSON.stringify(
  {
    item: brief.items[0]?.name,
    max_price: brief.items[0]?.max_price,
    maximum_total: brief.maximum_total,
    allow_extras: brief.allow_extras,
    signature: brief.signature,
  },
  null,
  2
)}
        </pre>
      </div>

      <div className="flex-1 rounded-xl border border-slate-200 bg-white p-3">
        <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Agent Execution Trace
        </p>
        {agentLog.length === 0 ? (
          <p className="text-xs text-slate-400">
            Click &ldquo;Run Simulated AI Checkout&rdquo; to watch the agent browse the mock store.
          </p>
        ) : (
          <ol className="space-y-1.5 text-xs text-slate-700">
            {agentLog.map((line, idx) => (
              <li key={idx} className="leading-snug">
                {line}
              </li>
            ))}
          </ol>
        )}
      </div>
    </Card>
  );
}