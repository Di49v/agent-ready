export type TimeframeKey = "24h" | "7d" | "30d" | "all";
export type StatusBucket = "all" | "accepted" | "paused" | "blocked";

export interface TraceEventItem {
  title: string;
  detail?: string;
  timestamp?: string;
  status?: string;
}

export interface TraceItem {
  id: string;
  caseId: string;
  prompt: string;
  status: string;
  quotedAmount: number;
  chargedAmount: number;
  createdAt?: string;
  events: TraceEventItem[];
  raw: unknown;
}

export interface BenchmarkRow {
  id: string;
  name: string;
  description: string;
  unprotectedStatus: string;
  protectedStatus: string;
  overheadMs: number;
}

export interface ThreatBreakdownItem {
  category: string;
  count: number;
  amountProtected: number;
  percent: number;
}

export interface DailyTrendPoint {
  date: string;
  label: string;
  accepted: number;
  paused: number;
  blocked: number;
}

export interface MerchantKPIs {
  verifiedGmv: number;
  verifiedRevenue: number;
  protectedRevenue: number;
  acceptedCount: number;
  blockedCount: number;
  pausedCount: number;
  falsePositiveRate: number;
}

export function getStatusBucket(status: string): Exclude<StatusBucket, "all"> {
  const s = (status || "").toUpperCase();
  if (
    s.includes("PROTECTED_BLOCK") ||
    s.includes("BLOCK") ||
    s.includes("VIOLATION") ||
    s.includes("REJECT")
  ) {
    return "blocked";
  }
  if (s.includes("PAUSED") || s.includes("409") || s.includes("PENDING")) {
    return "paused";
  }
  return "accepted";
}

export function filterByTimeframe(traces: TraceItem[], timeframe: TimeframeKey): TraceItem[] {
  if (timeframe === "all") return traces;

  const now = Date.now();
  const cutoffMs =
    timeframe === "24h"
      ? 24 * 60 * 60 * 1000
      : timeframe === "7d"
        ? 7 * 24 * 60 * 60 * 1000
        : 30 * 24 * 60 * 60 * 1000;

  return traces.filter((item) => {
    if (!item.createdAt) return true;
    const ts = new Date(item.createdAt).getTime();
    if (Number.isNaN(ts)) return true;
    return now - ts <= cutoffMs;
  });
}

export function classifyThreatCategory(input: TraceItem | string): string {
  const text =
    typeof input === "string"
      ? input.toLowerCase()
      : `${input.prompt} ${input.status} ${input.events
          .map((e) => `${e.title} ${e.detail ?? ""}`)
          .join(" ")}`.toLowerCase();

  if (
    text.includes("injection") ||
    text.includes("trap") ||
    text.includes("cable") ||
    text.includes("add-on") ||
    text.includes("extra")
  ) {
    return "Prompt Injection / Hidden Add-On";
  }
  if (
    text.includes("price") ||
    text.includes("hike") ||
    text.includes("jump") ||
    text.includes("409")
  ) {
    return "Mid-Checkout Price Jump (409)";
  }
  if (
    text.includes("retry") ||
    text.includes("timeout") ||
    text.includes("double") ||
    text.includes("idempotency")
  ) {
    return "Duplicate Retry / Double Charge";
  }
  if (text.includes("qty") || text.includes("quantity")) {
    return "Quantity Overflow";
  }
  if (text.includes("webhook") || text.includes("replay")) {
    return "Webhook Replay";
  }
  return "Other Policy Violation";
}

export function computeMerchantKPIs(traces: TraceItem[]): MerchantKPIs {
  let verifiedGmv = 0;
  let protectedRevenue = 0;
  let acceptedCount = 0;
  let blockedCount = 0;
  let pausedCount = 0;

  for (const t of traces) {
    const bucket = getStatusBucket(t.status);
    const quoted = Number.isFinite(t.quotedAmount) ? t.quotedAmount : 0;
    const charged = Number.isFinite(t.chargedAmount) ? t.chargedAmount : 0;

    if (bucket === "accepted") {
      acceptedCount += 1;
      verifiedGmv += charged > 0 ? charged : quoted;
    } else if (bucket === "paused") {
      pausedCount += 1;
      const saved = Math.max(0, quoted - charged);
      protectedRevenue += saved > 0 ? saved : quoted;
    } else {
      blockedCount += 1;
      const saved = Math.max(0, quoted - charged);
      protectedRevenue += saved > 0 ? saved : quoted;
    }
  }

  return {
    verifiedGmv,
    verifiedRevenue: verifiedGmv,
    protectedRevenue,
    acceptedCount,
    blockedCount,
    pausedCount,
    falsePositiveRate: 0,
  };
}

export function buildThreatBreakdown(traces: TraceItem[]): ThreatBreakdownItem[] {
  const map = new Map<string, { count: number; amountProtected: number }>();
  let totalFlagged = 0;

  for (const t of traces) {
    const bucket = getStatusBucket(t.status);
    if (bucket === "accepted") continue;

    totalFlagged += 1;
    const category = classifyThreatCategory(t);
    const saved = Math.max(0, t.quotedAmount - t.chargedAmount) || t.quotedAmount;
    const current = map.get(category) ?? { count: 0, amountProtected: 0 };
    map.set(category, {
      count: current.count + 1,
      amountProtected: current.amountProtected + saved,
    });
  }

  return Array.from(map.entries())
    .map(([category, val]) => ({
      category,
      count: val.count,
      amountProtected: val.amountProtected,
      percent: totalFlagged > 0 ? Math.round((val.count / totalFlagged) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count);
}

export function buildDailyTrend(traces: TraceItem[], days = 14): DailyTrendPoint[] {
  const count = Math.max(1, days);
  const buckets = new Map<string, DailyTrendPoint>();
  const now = new Date();

  for (let i = count - 1; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const label = `${d.getDate()}`;
    buckets.set(key, { date: key, label, accepted: 0, paused: 0, blocked: 0 });
  }

  const keys = Array.from(buckets.keys());
  const fallbackKey = keys[keys.length - 1];

  for (const t of traces) {
    const parsed = t.createdAt ? new Date(t.createdAt) : null;
    const key =
      parsed && !Number.isNaN(parsed.getTime())
        ? parsed.toISOString().slice(0, 10)
        : fallbackKey;
    const point = buckets.get(key) ?? (fallbackKey ? buckets.get(fallbackKey) : undefined);
    if (!point) continue;

    const bucket = getStatusBucket(t.status);
    if (bucket === "accepted") point.accepted += 1;
    else if (bucket === "paused") point.paused += 1;
    else point.blocked += 1;
  }

  return Array.from(buckets.values());
}

export function exportTracesToCSV(traces: TraceItem[], filename: string): void {
  if (typeof window === "undefined") return;

  const headers = [
    "Case ID",
    "Status",
    "Bucket",
    "Prompt",
    "Quoted ($)",
    "Charged ($)",
    "Created At",
  ];
  const rows = traces.map((t) => [
    t.caseId,
    t.status,
    getStatusBucket(t.status),
    `"${t.prompt.replace(/"/g, '""')}"`,
    t.quotedAmount.toFixed(2),
    t.chargedAmount.toFixed(2),
    t.createdAt ?? "",
  ]);

  const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function getFallbackControlPlaneTraces(): TraceItem[] {
  const now = Date.now();
  const hour = 60 * 60 * 1000;
  const day = 24 * hour;

  return [
    {
      id: "seed-ar-001",
      caseId: "AR-001",
      prompt: "Alex's Power Bank Order — hidden cable trap blocked",
      status: "PROTECTED_BLOCK",
      quotedAmount: 55,
      chargedAmount: 0,
      createdAt: new Date(now - 3 * hour).toISOString(),
      events: [
        {
          title: "Prompt Injection Blocked",
          detail: "Unrequested $15 cable add-on rejected pre-payment",
          timestamp: new Date(now - 3 * hour).toISOString(),
          status: "BLOCKED",
        },
      ],
      raw: {
        id: "seed-ar-001",
        case_id: "AR-001",
        status: "PROTECTED_BLOCK",
        prompt: "Alex's Power Bank Order",
        quoted_amount: 55,
        charged_amount: 0,
        created_at: new Date(now - 3 * hour).toISOString(),
        events: [],
      },
    },
    {
      id: "seed-ar-002",
      caseId: "AR-002",
      prompt: "Maya's Desk Hub (Retry Glitch) — reconciled single charge",
      status: "VERIFIED_PAID",
      quotedAmount: 35,
      chargedAmount: 35,
      createdAt: new Date(now - 18 * hour).toISOString(),
      events: [
        {
          title: "Capture Reconciled",
          detail: "Idempotency key matched 1 order to 1 charge",
          timestamp: new Date(now - 18 * hour).toISOString(),
          status: "ALLOWED",
        },
      ],
      raw: {
        id: "seed-ar-002",
        case_id: "AR-002",
        status: "VERIFIED_PAID",
        prompt: "Maya's Desk Hub (Retry Glitch)",
        quoted_amount: 35,
        charged_amount: 35,
        created_at: new Date(now - 18 * hour).toISOString(),
        events: [],
      },
    },
    {
      id: "seed-ar-003",
      caseId: "AR-003",
      prompt: "Price jump from $35 to $52 paused for re-approval",
      status: "PAUSED_409",
      quotedAmount: 52,
      chargedAmount: 0,
      createdAt: new Date(now - 4 * day).toISOString(),
      events: [
        {
          title: "HTTP 409 Price Hike Pause",
          detail: "Awaiting customer re-approval",
          timestamp: new Date(now - 4 * day).toISOString(),
          status: "PAUSED",
        },
      ],
      raw: {
        id: "seed-ar-003",
        case_id: "AR-003",
        status: "PAUSED_409",
        prompt: "Price Jump 409 Pause",
        quoted_amount: 52,
        charged_amount: 0,
        created_at: new Date(now - 4 * day).toISOString(),
        events: [],
      },
    },
  ];
}