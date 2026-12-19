"use client";

import { ShieldAlert, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

interface GuardToggleProps {
  enabled: boolean;
  onChange: (next: boolean) => void;
}

export function GuardToggle({ enabled, onChange }: GuardToggleProps) {
  return (
    <div
      role="group"
      aria-label="AgentReady SDK Protection Mode"
      className="inline-flex items-center rounded-full border border-slate-700 bg-[#111022] p-1 text-xs font-semibold"
    >
      <button
        type="button"
        onClick={() => onChange(false)}
        className={cn(
          "flex items-center gap-1.5 rounded-full px-3 py-1.5 transition-colors cursor-pointer",
          !enabled ? "bg-rose-600 text-white" : "text-slate-400 hover:text-slate-200"
        )}
      >
        <ShieldAlert className="h-3.5 w-3.5" />
        Unprotected
      </button>
      <button
        type="button"
        onClick={() => onChange(true)}
        className={cn(
          "flex items-center gap-1.5 rounded-full px-3 py-1.5 transition-colors cursor-pointer",
          enabled ? "bg-emerald-600 text-white" : "text-slate-400 hover:text-slate-200"
        )}
      >
        <ShieldCheck className="h-3.5 w-3.5" />
        Protected: ON
      </button>
    </div>
  );
}