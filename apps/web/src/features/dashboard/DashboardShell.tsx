"use client";

import { useMemo, useState } from "react";
import { Activity, Download, KeyRound, RefreshCw, ShieldCheck } from "lucide-react";
import { fetchBenchmarkResults, fetchOrderTraces } from "@/lib/api/client";
import type {
  ApiKeyRecord,
  BenchmarkScenarioResult,
  OrderTrace,
} from "@/lib/contracts/agentready";
import MerchantOverview from "@/components/control-plane/MerchantOverview";
import GroupedBenchmarkTable from "@/components/control-plane/GroupedBenchmarkTable";
import {
  type BenchmarkRow,
  type StatusBucket,
  type TimeframeKey,
  type TraceItem,
  exportTracesToCSV,
  filterByTimeframe,
  getFallbackControlPlaneTraces,
  getStatusBucket,
} from "@/lib/controlPlaneAnalytics";
import { OrderTimeline } from "./OrderTimeline";
import { BenchmarkTable } from "./BenchmarkTable";
import { ApiKeysPanel } from "./ApiKeysPanel";

interface DashboardShellProps {
  traces: OrderTrace[];
  benchmarks: BenchmarkScenarioResult[];
  apiKeys: ApiKeyRecord[];
}

const TIMEFRAMES: Array<{ key: TimeframeKey; label: string }> = [
  { key: "24h", label: "24h" },
  { key: "7d", label: "7d" },
  { key: "30d", label: "Last 30 days" },
  { key: "all", label: "All" },
];

function normalizeFastApiStatus(rec: Record<string, unknown>, rawEvents: unknown[]): string {
  const candidates = [
    rec.status,
    rec.state,
    rec.outcome,
    rec.verdict,
    rec.decision,
    rec.final_verdict,
    rec.guard_verdict,
  ]
    .map((v) => (typeof v === "string" ? v.trim().toUpperCase() : ""))
    .filter(Boolean);

  const eventText = rawEvents
    .map((ev) => {
      const e = (ev ?? {}) as Record<string, unknown>;
      return `${String(e.verdict ?? "")} ${String(e.status ?? "")} ${String(e.code ?? "")}`;
    })
    .join(" ")
    .toUpperCase();

  const combined = `${candidates.join(" ")} ${eventText}`;

  if (
    combined.includes("409") ||
    combined.includes("PAUSED") ||
    combined.includes("REAPPROVAL") ||
    combined.includes("PENDING_APPROVAL")
  ) {
    return "PAUSED_409";
  }

  if (
    combined.includes("PROTECTED_BLOCK") ||
    combined.includes("BLOCK") ||
    combined.includes("VIOLATION") ||
    combined.includes("DENIED") ||
    combined.includes("REJECT") ||
    combined.includes("INJECTION") ||
    combined.includes("OVERFLOW") ||
    combined.includes("REPLAY")
  ) {
    return "PROTECTED_BLOCK";
  }

  return candidates[0] || "VERIFIED_PAID";
}

function mapOrderTraceToItem(trace: OrderTrace, index: number): TraceItem {
  const rec = trace as unknown as Record<string, unknown>;
  const rawEvents = Array.isArray(rec.events) ? rec.events : [];
  const caseId = String(
    rec.case_id ?? rec.caseId ?? rec.order_id ?? rec.id ?? `AR-${index + 1}`
  );
  const status = normalizeFastApiStatus(rec, rawEvents);
  const prompt = String(
    rec.prompt ?? rec.intent ?? rec.summary ?? rec.description ?? "Checkout intent"
  );
  const quotedAmount = Number(
    rec.quoted_amount ?? rec.quotedAmount ?? rec.quoted_total ?? rec.expected_amount ?? 0
  );
  const chargedAmount = Number(
    rec.charged_amount ?? rec.chargedAmount ?? rec.charged_total ?? rec.amount ?? 0
  );
  const createdAt =
    typeof (rec.created_at ?? rec.createdAt ?? rec.timestamp) === "string"
      ? String(rec.created_at ?? rec.createdAt ?? rec.timestamp)
      : undefined;

  const events = rawEvents.map((ev) => {
    const e = (ev ?? {}) as Record<string, unknown>;
    return {
      title: String(e.title ?? e.step ?? e.event ?? "Guard check"),
      detail: e.detail ? String(e.detail) : undefined,
      timestamp: e.timestamp ? String(e.timestamp) : undefined,
      status: e.verdict ? String(e.verdict) : e.status ? String(e.status) : undefined,
    };
  });

  return {
    id: String(rec.id ?? caseId),
    caseId,
    prompt,
    status,
    quotedAmount: Number.isFinite(quotedAmount) ? quotedAmount : 0,
    chargedAmount: Number.isFinite(chargedAmount) ? chargedAmount : 0,
    createdAt,
    events,
    raw: trace,
  };
}

function mapBenchmarkToRow(row: BenchmarkScenarioResult, index: number): BenchmarkRow {
  const rec = row as unknown as Record<string, unknown>;
  const overheadRaw = Number(
    rec.overhead_ms ?? rec.overheadMs ?? rec.sdk_overhead_ms ?? rec.latency_ms ?? 0
  );
  return {
    id: String(rec.id ?? rec.scenario_id ?? `SCN-${index + 1}`),
    name: String(rec.name ?? rec.scenario ?? rec.title ?? `Scenario ${index + 1}`),
    description: String(rec.description ?? rec.detail ?? ""),
    unprotectedStatus: String(
      rec.unprotected_status ??
        rec.unprotectedStatus ??
        rec.baseline_status ??
        "FAILED_VIOLATION"
    ),
    protectedStatus: String(
      rec.protected_status ??
        rec.protectedStatus ??
        rec.guarded_status ??
        "BLOCKED_SAFELY"
    ),
    overheadMs: Number.isFinite(overheadRaw) ? overheadRaw : 0,
  };
}

export function DashboardShell({
  traces: initialTraces,
  benchmarks: initialBenchmarks,
  apiKeys,
}: DashboardShellProps) {
  const [tab, setTab] = useState<"traces" | "benchmarks" | "keys">("traces");
  const [traces, setTraces] = useState<OrderTrace[]>(initialTraces);
  const [benchmarks, setBenchmarks] =
    useState<BenchmarkScenarioResult[]>(initialBenchmarks);
  const [timeframe, setTimeframe] = useState<TimeframeKey>("30d");
  const [statusBucket, setStatusBucket] = useState<StatusBucket>("all");
  const [useGroupedBenchmarks, setUseGroupedBenchmarks] = useState(true);
  const [showSampleIfEmpty, setShowSampleIfEmpty] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const [nextTraces, nextBenchmarks] = await Promise.all([
        fetchOrderTraces(),
        fetchBenchmarkResults(),
      ]);
      setTraces(nextTraces);
      setBenchmarks(nextBenchmarks);
    } finally {
      setRefreshing(false);
    }
  };

  const realMappedTraces = useMemo(
    () => traces.map((t, i) => mapOrderTraceToItem(t, i)),
    [traces]
  );

  const hasRealStats = useMemo(
    () =>
      realMappedTraces.some(
        (item) =>
          item.quotedAmount > 0 || item.chargedAmount > 0 || item.events.length > 0
      ),
    [realMappedTraces]
  );

  const usingSampleData = showSampleIfEmpty && !hasRealStats;

  const mappedTraces = useMemo(
    () => (usingSampleData ? getFallbackControlPlaneTraces() : realMappedTraces),
    [usingSampleData, realMappedTraces]
  );

  const timeFilteredMapped = useMemo(
    () => filterByTimeframe(mappedTraces, timeframe),
    [mappedTraces, timeframe]
  );

  const bucketFilteredMapped = useMemo(() => {
    if (statusBucket === "all") return timeFilteredMapped;
    return timeFilteredMapped.filter(
      (item) => getStatusBucket(item.status) === statusBucket
    );
  }, [timeFilteredMapped, statusBucket]);

  const bucketFilteredRawTraces = useMemo(
    () => bucketFilteredMapped.map((item) => item.raw as OrderTrace),
    [bucketFilteredMapped]
  );

  const mappedBenchmarks = useMemo(
    () => benchmarks.map((b, i) => mapBenchmarkToRow(b, i)),
    [benchmarks]
  );

  const timeframeLabel =
    TIMEFRAMES.find((t) => t.key === timeframe)?.label ?? "Last 30 days";

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            AgentReady <span className="text-[#7C3AED]">Control Plane</span>
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            One correlated audit dashboard for pre-launch test runs and live agent checkouts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-[#F8FAFC] p-1 text-xs font-semibold">
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf.key}
                type="button"
                onClick={() => setTimeframe(tf.key)}
                className={`cursor-pointer rounded-lg px-2.5 py-1.5 ${
                  timeframe === tf.key
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tf.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowSampleIfEmpty((prev) => !prev)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold ${
              usingSampleData
                ? "border-amber-300 bg-amber-50 text-amber-800"
                : "border-slate-200 bg-white text-slate-700 hover:border-[#7C3AED] hover:text-[#7C3AED]"
            }`}
          >
            {usingSampleData ? "Sample Stats: ON" : "Live Stats"}
          </button>

          <button
            type="button"
            onClick={() =>
              exportTracesToCSV(
                bucketFilteredMapped,
                `agentready-${timeframe}-report.csv`
              )
            }
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-[#7C3AED] hover:text-[#7C3AED]"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>

          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={refreshing}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-[#7C3AED] hover:text-[#7C3AED] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </button>

          <div className="inline-flex rounded-xl border border-slate-200 bg-[#F8FAFC] p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setTab("traces")}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 ${
                tab === "traces"
                  ? "bg-[#7C3AED] text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Activity className="h-3.5 w-3.5" />
              Live Traces ({timeFilteredMapped.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("benchmarks")}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 ${
                tab === "benchmarks"
                  ? "bg-[#7C3AED] text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Pre-Launch Reports
            </button>
            <button
              type="button"
              onClick={() => setTab("keys")}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 ${
                tab === "keys"
                  ? "bg-[#7C3AED] text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              API Keys
            </button>
          </div>
        </div>
      </div>

      {tab === "traces" && (
        <div className="space-y-6">
          <MerchantOverview
            traces={timeFilteredMapped}
            activeBucket={statusBucket}
            onSelectBucket={setStatusBucket}
            timeframeLabel={timeframeLabel}
          />
          <OrderTimeline traces={bucketFilteredRawTraces} />
        </div>
      )}

      {tab === "benchmarks" && (
        <div className="space-y-3">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setUseGroupedBenchmarks((prev) => !prev)}
              className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#7C3AED]"
            >
              {useGroupedBenchmarks ? "Switch to Raw Table" : "Switch to Grouped View"}
            </button>
          </div>
          {useGroupedBenchmarks ? (
            <GroupedBenchmarkTable rows={mappedBenchmarks} />
          ) : (
            <BenchmarkTable rows={benchmarks} />
          )}
        </div>
      )}

      {tab === "keys" && <ApiKeysPanel keys={apiKeys} />}
    </div>
  );
}