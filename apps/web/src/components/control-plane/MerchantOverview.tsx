'use client';

import React from 'react';
import {
  StatusBucket,
  TraceItem,
  buildDailyTrend,
  buildThreatBreakdown,
  computeMerchantKPIs,
} from '@/lib/controlPlaneAnalytics';

interface MerchantOverviewProps {
  traces: TraceItem[];
  activeBucket: StatusBucket;
  onSelectBucket: (bucket: StatusBucket) => void;
  timeframeLabel: string;
}

export default function MerchantOverview({
  traces,
  activeBucket,
  onSelectBucket,
  timeframeLabel,
}: MerchantOverviewProps) {
  const kpi = computeMerchantKPIs(traces);
  const breakdown = buildThreatBreakdown(traces);
  const daily = buildDailyTrend(traces, 30);
  const maxDaily = Math.max(1, ...daily.map((d) => d.accepted + d.paused + d.blocked));

  const cards: Array<{
    key: StatusBucket;
    title: string;
    value: string;
    sub: string;
    accent: string;
    ring: string;
  }> = [
    {
      key: 'all',
      title: 'Verified GMV',
      value: `$${kpi.verifiedRevenue.toLocaleString('en-US', { maximumFractionDigits: 0 })}`,
      sub: `${kpi.acceptedCount} accepted checkouts (${timeframeLabel})`,
      accent: 'text-slate-900',
      ring: 'border-slate-300',
    },
    {
      key: 'blocked',
      title: 'Protected Revenue',
      value: `$${kpi.protectedRevenue.toLocaleString('en-US', { maximumFractionDigits: 0 })}`,
      sub: `${kpi.blockedCount} attacks blocked pre-payment`,
      accent: 'text-rose-600',
      ring: 'border-rose-400',
    },
    {
      key: 'accepted',
      title: 'False-Positive Rate',
      value: `${kpi.falsePositiveRate.toFixed(1)}%`,
      sub: 'Clean orders passed without friction',
      accent: 'text-emerald-600',
      ring: 'border-emerald-400',
    },
    {
      key: 'paused',
      title: 'Paused (HTTP 409)',
      value: `${kpi.pausedCount}`,
      sub: 'Awaiting customer re-approval',
      accent: 'text-amber-600',
      ring: 'border-amber-400',
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => {
          const isSelected = activeBucket === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => onSelectBucket(card.key)}
              className={`rounded-xl border bg-white p-4 text-left shadow-sm transition hover:shadow ${
                isSelected ? `${card.ring} ring-2 ring-indigo-100` : 'border-slate-200'
              }`}
            >
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                {card.title}
              </p>
              <p className={`mt-1 text-2xl font-bold ${card.accent}`}>{card.value}</p>
              <p className="mt-1 text-xs text-slate-500">{card.sub}</p>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:col-span-2">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Checkout Activity &amp; Blocked Attacks
              </h3>
              <p className="text-xs text-slate-500">Daily breakdown ({timeframeLabel})</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-600">
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Accepted
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" /> Paused (409)
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" /> Blocked
              </span>
            </div>
          </div>

          <div className="flex h-36 items-end gap-1 pt-2">
            {daily.map((d, idx) => {
              const total = d.accepted + d.paused + d.blocked;
              const accH = (d.accepted / maxDaily) * 100;
              const pauseH = (d.paused / maxDaily) * 100;
              const blkH = (d.blocked / maxDaily) * 100;
              return (
                <div
                  key={d.date}
                  className="group flex flex-1 flex-col items-center gap-1"
                  title={`${d.date}: ${d.accepted} accepted, ${d.paused} paused, ${d.blocked} blocked`}
                >
                  <div className="flex h-28 w-full flex-col justify-end overflow-hidden rounded-t bg-slate-50">
                    {total > 0 && (
                      <>
                        <div style={{ height: `${blkH}%` }} className="w-full bg-rose-500" />
                        <div style={{ height: `${pauseH}%` }} className="w-full bg-amber-400" />
                        <div style={{ height: `${accH}%` }} className="w-full bg-emerald-500" />
                      </>
                    )}
                  </div>
                  <span className="truncate text-[10px] text-slate-400">
                    {idx % 5 === 0 ? d.label : ''}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900">Top Threats Caught</h3>
          <p className="mb-3 text-xs text-slate-500">By attack category ({timeframeLabel})</p>

          {breakdown.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">
              No blocked or paused attacks in this timeframe.
            </p>
          ) : (
            <div className="space-y-3">
              {breakdown.map((item) => (
                <div key={item.category}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{item.category}</span>
                    <span className="text-slate-500">
                      {item.count} ({item.percent}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-indigo-500"
                      style={{ width: `${item.percent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}