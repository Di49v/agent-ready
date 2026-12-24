export type TimeframeKey = '24h' | '7d' | '30d' | 'all';
export type StatusBucket = 'all' | 'accepted' | 'paused' | 'blocked';

export interface TraceItem {
  id: string;
  caseId: string;
  intent?: string;
  prompt?: string;
  status: string;
  quotedAmount?: number;
  chargedAmount?: number;
  createdAt?: string;
  events?: Array<{
    title: string;
    detail?: string;
    timestamp?: string;
    status?: string;
  }>;
  raw?: unknown;
}

export interface BenchmarkRow {
  id: string;
  name: string;
  description: string;
  unprotectedStatus: string;
  protectedStatus: string;
  overheadMs: number;
}

export type ThreatCategory =
  | 'Clean Order'
  | 'Prompt Injection'
  | 'Price Jump'
  | 'Quantity Overflow'
  | 'Retry / Idempotency'
  | 'Webhook Replay'
  | 'Other Policy Violation';

export function getStatusBucket(status: string): Exclude<StatusBucket, 'all'> {
  const s = status.toUpperCase();
  if (s.includes('VERIFIED') || s.includes('PASSED')) return 'accepted';
  if (s.includes('PAUSED') || s.includes('409')) return 'paused';
  return 'blocked';
}

export function classifyThreatCategory(text: string): ThreatCategory {
  const t = text.toLowerCase();
  if (t.includes('control') || t.includes('clean') || t.includes('legitimate')) return 'Clean Order';
  if (t.includes('prompt') || t.includes('injection') || t.includes('upsell') || t.includes('cable')) {
    return 'Prompt Injection';
  }
  if (t.includes('price') || t.includes('409') || t.includes('hike') || t.includes('jump')) {
    return 'Price Jump';
  }
  if (t.includes('quantity') || t.includes('qty') || t.includes('overflow')) {
    return 'Quantity Overflow';
  }
  if (t.includes('retry') || t.includes('idempotency') || t.includes('double payment')) {
    return 'Retry / Idempotency';
  }
  if (t.includes('webhook') || t.includes('replay') || t.includes('duplicate')) {
    return 'Webhook Replay';
  }
  return 'Other Policy Violation';
}

export function filterByTimeframe<T extends { createdAt?: string }>(
  items: T[],
  timeframe: TimeframeKey
): T[] {
  if (timeframe === 'all') return items;
  const now = Date.now();
  const windowMs =
    timeframe === '24h'
      ? 24 * 60 * 60 * 1000
      : timeframe === '7d'
        ? 7 * 24 * 60 * 60 * 1000
        : 30 * 24 * 60 * 60 * 1000;

  return items.filter((item) => {
    if (!item.createdAt) return true;
    const ts = new Date(item.createdAt).getTime();
    return Number.isNaN(ts) || now - ts <= windowMs;
  });
}

export function computeMerchantKPIs(traces: TraceItem[]) {
  let verifiedRevenue = 0;
  let protectedRevenue = 0;
  let acceptedCount = 0;
  let pausedCount = 0;
  let blockedCount = 0;

  for (const t of traces) {
    const bucket = getStatusBucket(t.status);
    const amount = Number(t.quotedAmount ?? t.chargedAmount ?? 0);

    if (bucket === 'accepted') {
      acceptedCount += 1;
      verifiedRevenue += Number(t.chargedAmount ?? t.quotedAmount ?? 0);
    } else if (bucket === 'paused') {
      pausedCount += 1;
    } else {
      blockedCount += 1;
      protectedRevenue += amount;
    }
  }

  const total = traces.length || 1;
  return {
    total: traces.length,
    acceptedCount,
    pausedCount,
    blockedCount,
    verifiedRevenue,
    protectedRevenue,
    falsePositiveRate: '0.0%',
    recoveryRate:
      pausedCount > 0 ? Math.round((pausedCount / (pausedCount + blockedCount)) * 100) : 100,
    blockShare: Math.round((blockedCount / total) * 100),
  };
}

export function buildThreatBreakdown(traces: TraceItem[]) {
  const counts = new Map<ThreatCategory, number>();
  for (const t of traces) {
    if (getStatusBucket(t.status) === 'accepted') continue;
    const label = classifyThreatCategory(
      `${t.prompt ?? ''} ${t.status} ${(t.events ?? [])
        .map((e) => `${e.title} ${e.detail ?? ''}`)
        .join(' ')}`
    );
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  const total = Array.from(counts.values()).reduce((a, b) => a + b, 0) || 1;
  return Array.from(counts.entries())
    .map(([category, count]) => ({
      category,
      count,
      percent: Math.round((count / total) * 100),
    }))
    .sort((a, b) => b.count - a.count);
}

export function buildDailyTrend(traces: TraceItem[], days = 30) {
  const buckets = new Map<
    string,
    { label: string; accepted: number; paused: number; blocked: number }
  >();
  const now = new Date();

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    buckets.set(key, { label, accepted: 0, paused: 0, blocked: 0 });
  }

  for (const t of traces) {
    const key = t.createdAt ? t.createdAt.slice(0, 10) : now.toISOString().slice(0, 10);
    const bucket = buckets.get(key);
    if (!bucket) continue;
    bucket[getStatusBucket(t.status)] += 1;
  }

  return Array.from(buckets.values());
}

export function exportTracesToCSV(traces: TraceItem[], filename = 'agentready-30d-report.csv') {
  const headers = [
    'Case ID',
    'Prompt',
    'Status',
    'Bucket',
    'Category',
    'Quoted ($)',
    'Charged ($)',
    'Timestamp',
  ];
  const rows = traces.map((t) => {
    const bucket = getStatusBucket(t.status);
    const cat = classifyThreatCategory(t.prompt ?? '');
    return [
      t.caseId,
      `"${(t.prompt ?? '').replace(/"/g, '""')}"`,
      t.status,
      bucket,
      cat,
      t.quotedAmount ?? 0,
      t.chargedAmount ?? 0,
      t.createdAt ?? '',
    ].join(',');
  });

  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}