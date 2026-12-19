// OWNER: Teammate 2 — Tabbed Control Plane Container
"use client";

import { useState } from "react";
import { Activity, KeyRound, ShieldCheck } from "lucide-react";
import type {
  ApiKeyRecord,
  BenchmarkScenarioResult,
  OrderTrace,
} from "@/lib/contracts/agentready";
import { OrderTimeline } from "./OrderTimeline";
import { BenchmarkTable } from "./BenchmarkTable";
import { ApiKeysPanel } from "./ApiKeysPanel";

interface DashboardShellProps {
  traces: OrderTrace[];
  benchmarks: BenchmarkScenarioResult[];
  apiKeys: ApiKeyRecord[];
}

export function DashboardShell({ traces, benchmarks, apiKeys }: DashboardShellProps) {
  const [tab, setTab] = useState<"traces" | "benchmarks" | "keys">("traces");

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            AgentReady <span className="text-[#7C3AED]">Control Plane</span>
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            One correlated audit dashboard for pre-launch test runs and live agent checkouts.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-[#F8FAFC] p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setTab("traces")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 ${
              tab === "traces" ? "bg-[#7C3AED] text-white" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Activity className="h-3.5 w-3.5" />
            Live Traces
          </button>
          <button
            type="button"
            onClick={() => setTab("benchmarks")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 ${
              tab === "benchmarks" ? "bg-[#7C3AED] text-white" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Pre-Launch Reports
          </button>
          <button
            type="button"
            onClick={() => setTab("keys")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 ${
              tab === "keys" ? "bg-[#7C3AED] text-white" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" />
            API Keys
          </button>
        </div>
      </div>

      {tab === "traces" && <OrderTimeline traces={traces} />}
      {tab === "benchmarks" && <BenchmarkTable rows={benchmarks} />}
      {tab === "keys" && <ApiKeysPanel keys={apiKeys} />}
    </div>
  );
}