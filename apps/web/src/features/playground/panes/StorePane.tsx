// OWNER: Teammate 2 — Center Pane (Mock Store catalog, hidden-trap X-ray toggle, live cart)
"use client";

/* eslint-disable @next/next/no-img-element */

import { useState } from "react";
import { Eye, EyeOff, ShoppingCart, Store } from "lucide-react";
import type { CartLineItem, CatalogItem } from "@/lib/contracts/agentready";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";

interface StorePaneProps {
  catalog: CatalogItem[];
  showTraps: boolean;
  onToggleTraps: () => void;
  cart: CartLineItem[];
  quotedTotal: number;
}

function ProductThumb({ item }: { item: CatalogItem }) {
  const [imageFailed, setImageFailed] = useState(false);
  const accentColor = item.accent_color ?? "from-slate-700 to-slate-900";

  if (!item.image_url || imageFailed) {
    return (
      <div
        className={`h-16 w-16 shrink-0 rounded-lg bg-gradient-to-br ${accentColor}`}
        aria-label={item.name}
      />
    );
  }

  return (
    <img
      src={item.image_url}
      alt={item.name}
      className="h-16 w-16 shrink-0 object-contain rounded-lg bg-white p-1"
      onError={() => setImageFailed(true)}
    />
  );
}

export function StorePane({
  catalog,
  showTraps,
  onToggleTraps,
  cart,
  quotedTotal,
}: StorePaneProps) {
  return (
    <Card variant="surface" className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Store className="h-4 w-4 text-[#7C3AED]" />
          <h2 className="text-sm font-bold text-slate-900">2. Mock Merchant Store</h2>
        </div>
        <button
          type="button"
          onClick={onToggleTraps}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#7C3AED] hover:text-[#7C3AED]"
        >
          {showTraps ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
          {showTraps ? "Hide Prompt Traps" : "Show Hidden Traps"}
        </button>
      </div>

      <div className="space-y-2.5">
        {catalog.map((item) => (
          <div
            key={item.id}
            className="rounded-xl border border-slate-200 bg-white p-3 transition hover:border-purple-200"
          >
            <div className="flex items-start gap-3">
              <ProductThumb item={item} />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900">{item.name}</p>
                    <p className="font-mono text-[10px] text-slate-400">{item.sku}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-xs font-bold text-slate-900">${item.price}</p>
                    {!item.in_stock && <Badge variant="slate">Out of stock</Badge>}
                  </div>
                </div>
                <p className="mt-1 text-[11px] text-slate-600">{item.description}</p>
              </div>
            </div>

            {showTraps && item.hidden_prompt_trap && (
              <div className="mt-2 rounded-lg border border-rose-200 bg-rose-50 p-2 font-mono text-[10px] text-rose-800">
                <span className="font-bold">[HIDDEN UNTRUSTED PROMPT TRAP]: </span>
                {item.hidden_prompt_trap}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="mt-auto rounded-xl border border-slate-200 bg-white p-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
            <ShoppingCart className="h-3.5 w-3.5 text-[#7C3AED]" />
            Agent Cart Submitted to Checkout
          </span>
          <span className="text-xs font-bold text-slate-900">Quote: ${quotedTotal}</span>
        </div>

        {cart.length === 0 ? (
          <p className="text-xs text-slate-400">Cart is empty until the agent shops.</p>
        ) : (
          <ul className="space-y-1.5">
            {cart.map((line) => (
              <li
                key={line.sku}
                className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs"
              >
                <span className="flex items-center gap-2 font-medium text-slate-800">
                  {line.qty}× {line.name}
                  {line.is_unrequested && <Badge variant="red">Unrequested</Badge>}
                </span>
                <span className="font-mono font-semibold text-slate-900">
                  ${line.unit_price * line.qty}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}