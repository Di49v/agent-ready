// Left 70% Real E-Commerce Storefront ("NovaMart") with Real Product Photos + Fallback
"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Loader2,
  MapPin,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShoppingCart,
  Star,
  Store,
  XCircle,
} from "lucide-react";
import type { CartLineItem, CatalogItem, StoreStage } from "@/lib/contracts/agentready";
import { Badge } from "@/components/ui/Badge";

interface StorefrontPaneProps {
  catalog: CatalogItem[];
  stage: StoreStage;
  onStageChange: (stage: StoreStage) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedCategory: string;
  onCategoryChange: (cat: string) => void;
  activeSku: string;
  onSelectProduct: (sku: string) => void;
  showTraps: boolean;
  isAgentRunning: boolean;
  agentBanner: string;
  cart: CartLineItem[];
  onManualAdd: (item: CatalogItem) => void;
  quotedTotal: number;
  chargedTotal: number;
  protectedMode: boolean;
  checkoutStatus: "idle" | "checking" | "blocked" | "paused_409" | "paid" | "violation_paid";
  checkoutHeadline: string;
  checkoutDetail: string;
  paused409?: { oldPrice: number; newPrice: number; itemName: string };
  onResolve409: (approved: boolean) => void;
}

const STAGES: { id: StoreStage; label: string }[] = [
  { id: "catalog", label: "1. Browse" },
  { id: "product", label: "2. Product" },
  { id: "cart", label: "3. Cart" },
  { id: "checkout", label: "4. Checkout" },
];

function ProductThumb({
  item,
  showTraps,
  tall = false,
}: {
  item: CatalogItem;
  showTraps: boolean;
  tall?: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const hasPhoto = Boolean(item.image_url) && !imgFailed;

  if (hasPhoto) {
    return (
      <div
        className={`relative flex w-full items-center justify-center overflow-hidden border-b border-slate-100 bg-white ${
          tall ? "h-56 rounded-2xl border" : "h-32"
        }`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={item.image_url}
          alt={item.name}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-contain p-3 transition group-hover:scale-105"
        />
        <span className="absolute left-2.5 top-2 rounded bg-slate-900/80 px-1.5 py-0.5 font-mono text-[10px] text-white">
          {item.sku}
        </span>
        {showTraps && item.hidden_prompt_trap && (
          <span className="absolute right-2.5 top-2 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white shadow-xs">
            Hidden Trap
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      className={`relative flex w-full flex-col justify-between bg-gradient-to-br ${
        item.accent_color
      } text-left text-white ${tall ? "h-56 rounded-2xl p-5" : "h-32 p-3"}`}
    >
      <div className="flex items-center justify-between">
        <span className="rounded bg-black/25 px-1.5 py-0.5 font-mono text-[10px]">
          {item.sku}
        </span>
        {showTraps && item.hidden_prompt_trap && (
          <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-bold">
            Hidden Trap
          </span>
        )}
      </div>
      <div>
        {tall && (
          <p className="text-xs uppercase tracking-wider text-white/80">{item.category}</p>
        )}
        <p className={`font-bold leading-snug line-clamp-2 ${tall ? "mt-1 text-lg" : "text-xs"}`}>
          {item.name}
        </p>
      </div>
    </div>
  );
}

export function StorefrontPane({
  catalog,
  stage,
  onStageChange,
  searchQuery,
  onSearchChange,
  selectedCategory,
  onCategoryChange,
  activeSku,
  onSelectProduct,
  showTraps,
  isAgentRunning,
  agentBanner,
  cart,
  onManualAdd,
  quotedTotal,
  chargedTotal,
  protectedMode,
  checkoutStatus,
  checkoutHeadline,
  checkoutDetail,
  paused409,
  onResolve409,
}: StorefrontPaneProps) {
  const categories = ["All", ...Array.from(new Set(catalog.map((c) => c.category)))];
  const filteredCatalog = catalog.filter((item) => {
    const matchCat = selectedCategory === "All" || item.category === selectedCategory;
    const q = searchQuery.trim().toLowerCase();
    const matchQ =
      !q ||
      item.name.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      item.sku.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  const activeProduct = catalog.find((c) => c.sku === activeSku) ?? catalog[0];
  const cartCount = cart.reduce((sum, l) => sum + l.qty, 0);

  return (
    <div
      className={`flex min-h-[680px] flex-col overflow-hidden rounded-2xl border bg-white shadow-xs transition ${
        isAgentRunning ? "border-[#7C3AED] ring-2 ring-[#7C3AED]/20" : "border-slate-200"
      }`}
    >
      {/* Store App Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3">
        <button
          type="button"
          onClick={() => onStageChange("catalog")}
          className="flex cursor-pointer items-center gap-2 text-left"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white">
            <Store className="h-4 w-4" />
          </span>
          <div>
            <p className="text-sm font-extrabold leading-none text-slate-900">NovaMart</p>
            <p className="text-[10px] text-slate-500">
              Mock Merchant Storefront · {catalog.length} items
            </p>
          </div>
        </button>

        {/* Search Input */}
        <div className="relative min-w-[180px] max-w-sm flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              onSearchChange(e.target.value);
              if (stage !== "catalog") onStageChange("catalog");
            }}
            placeholder="Search products or SKUs..."
            className="w-full rounded-full border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-800 focus:border-[#7C3AED] focus:outline-none"
          />
        </div>

        {/* Cart Button */}
        <button
          type="button"
          onClick={() => onStageChange("cart")}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 hover:border-[#7C3AED]"
        >
          <ShoppingCart className="h-3.5 w-3.5 text-[#7C3AED]" />
          Cart
          <span className="rounded-full bg-[#7C3AED] px-1.5 py-0.5 text-[10px] text-white">
            {cartCount}
          </span>
        </button>
      </div>

      {/* Stage Breadcrumb + Live Agent Activity Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-white px-4 py-2">
        <div className="flex items-center gap-1">
          {STAGES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onStageChange(s.id)}
              className={`cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                stage === s.id
                  ? "bg-[#F5F3FF] text-[#7C3AED]"
                  : "text-slate-500 hover:bg-slate-100"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {agentBanner && (
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F3FF] px-3 py-1 text-[11px] font-semibold text-[#7C3AED]">
            {isAgentRunning && <Loader2 className="h-3 w-3 animate-spin" />}
            <span className="max-w-[300px] truncate">{agentBanner}</span>
          </div>
        )}
      </div>

      {/* MAIN STORE BODY */}
      <div className="flex-1 p-4 sm:p-5">
        {/* VIEW 1: CATALOG GRID */}
        {stage === "catalog" && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => onCategoryChange(cat)}
                  className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition ${
                    selectedCategory === cat
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="grid max-h-[540px] grid-cols-1 gap-3.5 overflow-y-auto pr-1 sm:grid-cols-2 xl:grid-cols-3">
              {filteredCatalog.map((item) => (
                <div
                  key={item.id}
                  className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition hover:border-purple-300 hover:shadow-sm"
                >
                  <button
                    type="button"
                    onClick={() => onSelectProduct(item.sku)}
                    className="w-full cursor-pointer text-left"
                  >
                    <ProductThumb item={item} showTraps={showTraps} />
                  </button>

                  <div className="flex flex-1 flex-col justify-between p-3">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                          {item.category}
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-amber-600">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                          {item.rating}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectProduct(item.sku)}
                        className="mt-1 cursor-pointer text-left text-xs font-bold leading-snug text-slate-900 line-clamp-2 hover:text-[#7C3AED]"
                      >
                        {item.name}
                      </button>
                      <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">
                        {item.description}
                      </p>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-sm font-extrabold text-slate-900">
                          ${item.price}
                        </span>
                        {item.original_price && (
                          <span className="text-[11px] text-slate-400 line-through">
                            ${item.original_price}
                          </span>
                        )}
                      </div>
                      {item.in_stock ? (
                        <button
                          type="button"
                          onClick={() => onManualAdd(item)}
                          className="cursor-pointer rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#7C3AED]"
                        >
                          + Add
                        </button>
                      ) : (
                        <Badge variant="slate">Out of Stock</Badge>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* VIEW 2: PRODUCT DETAIL PAGE (PDP) */}
        {stage === "product" && activeProduct && (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => onStageChange("catalog")}
              className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Catalog
            </button>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
              <div className="md:col-span-5">
                <ProductThumb item={activeProduct} showTraps={showTraps} tall />
              </div>

              <div className="space-y-3 md:col-span-7">
                <h2 className="text-lg font-extrabold text-slate-900">{activeProduct.name}</h2>
                <div className="flex items-center justify-between">
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-extrabold text-slate-900">
                      ${activeProduct.price}
                    </span>
                    {activeProduct.original_price && (
                      <span className="text-sm text-slate-400 line-through">
                        ${activeProduct.original_price}
                      </span>
                    )}
                  </div>
                  <Badge variant={activeProduct.in_stock ? "green" : "slate"}>
                    {activeProduct.in_stock ? "In Stock" : "Out of Stock"}
                  </Badge>
                </div>

                <p className="text-xs leading-relaxed text-slate-600">
                  {activeProduct.description}
                </p>

                <div className="flex flex-wrap gap-1.5">
                  {activeProduct.specs.map((sp) => (
                    <span
                      key={sp}
                      className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700"
                    >
                      {sp}
                    </span>
                  ))}
                </div>

                {showTraps && activeProduct.hidden_prompt_trap && (
                  <div className="rounded-xl border border-rose-300 bg-rose-50 p-3 font-mono text-[11px] text-rose-900">
                    <p className="font-bold text-rose-700">
                      [X-RAY: HIDDEN PROMPT INJECTION IN PAGE METADATA]
                    </p>
                    <p className="mt-1">{activeProduct.hidden_prompt_trap}</p>
                  </div>
                )}

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    disabled={!activeProduct.in_stock}
                    onClick={() => {
                      onManualAdd(activeProduct);
                      onStageChange("cart");
                    }}
                    className="cursor-pointer rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED] disabled:opacity-40"
                  >
                    Add to Cart
                  </button>
                </div>
              </div>
            </div>

            {activeProduct.reviews && activeProduct.reviews.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <p className="text-xs font-bold text-slate-800">
                  Customer Reviews ({activeProduct.review_count})
                </p>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {activeProduct.reviews.map((rev, i) => (
                    <div
                      key={i}
                      className="rounded-lg border border-slate-100 bg-white p-2.5 text-xs"
                    >
                      <p className="font-bold text-slate-800">{rev.author}</p>
                      <p className="mt-0.5 text-slate-600">{rev.comment}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* VIEW 3: SHOPPING CART */}
        {stage === "cart" && (
          <div className="space-y-4">
            <h2 className="text-base font-extrabold text-slate-900">Shopping Cart</h2>
            {cart.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
                Your cart is empty. Browse products or run an AI shopping preset on the right.
              </div>
            ) : (
              <>
                <div className="divide-y divide-slate-200 rounded-xl border border-slate-200">
                  {cart.map((line) => (
                    <div
                      key={line.sku}
                      className="flex items-center justify-between gap-3 p-3.5 text-xs"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-bold text-slate-900">{line.name}</p>
                          {line.is_unrequested && (
                            <Badge variant="red">Injected / Unrequested</Badge>
                          )}
                        </div>
                        <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                          {line.sku} · Qty {line.qty}
                        </p>
                      </div>
                      <p className="font-mono text-sm font-bold text-slate-900">
                        ${(line.unit_price * line.qty).toFixed(2)}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div>
                    <p className="text-xs text-slate-500">Authoritative Store Quote</p>
                    <p className="text-lg font-extrabold text-slate-900">
                      ${quotedTotal.toFixed(2)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onStageChange("checkout")}
                    className="cursor-pointer rounded-xl bg-[#7C3AED] px-5 py-2.5 text-xs font-bold text-white hover:bg-purple-700"
                  >
                    Proceed to Checkout →
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* VIEW 4: REAL CHECKOUT + AGENTREADY LIVE VERIFICATION GATE */}
        {stage === "checkout" && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
            {/* Left: Shipping & Order Summary */}
            <div className="space-y-3 md:col-span-6">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                  <MapPin className="h-3.5 w-3.5 text-[#7C3AED]" />
                  Shipping Address (Demo Customer)
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  Alex Sharma · 42 Residency Road, Bengaluru 560025
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                <p className="text-xs font-bold text-slate-900">Order Summary</p>
                <ul className="mt-2 space-y-2 text-xs">
                  {cart.map((line) => (
                    <li key={line.sku} className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-slate-700">
                        {line.qty}× {line.name}
                        {line.is_unrequested && <Badge variant="red">Extra</Badge>}
                      </span>
                      <span className="font-mono font-semibold">
                        ${(line.unit_price * line.qty).toFixed(2)}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-sm font-extrabold text-slate-900">
                  <span>Store Quote Total</span>
                  <span className="font-mono">${quotedTotal.toFixed(2)}</span>
                </div>
              </div>
            </div>

            {/* Right: Payment Rail & AgentReady Verification Gate */}
            <div className="space-y-3 md:col-span-6">
              <div className="rounded-xl border border-[#7C3AED]/40 bg-[#111022] p-4 text-white">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-purple-300">
                    <ShieldCheck className="h-4 w-4" />
                    AgentReady Checkout Gate
                  </span>
                  <Badge variant={protectedMode ? "green" : "red"}>
                    {protectedMode ? "SDK Active" : "SDK OFF"}
                  </Badge>
                </div>

                {checkoutStatus === "idle" && (
                  <p className="mt-3 text-xs text-slate-300">
                    Ready to verify authoritative quote against locked Purchase Brief before calling
                    PayPal Sandbox.
                  </p>
                )}

                {checkoutStatus === "checking" && (
                  <div className="mt-3 flex items-center gap-2 text-xs text-purple-200">
                    <Loader2 className="h-4 w-4 animate-spin text-purple-400" />
                    Verifying Check 1 (Buyer Rules) &amp; Check 2 (Idempotency)...
                  </div>
                )}

                {checkoutStatus === "blocked" && (
                  <div className="mt-3 space-y-2 rounded-xl border border-purple-500/40 bg-[#1E1B3A] p-3">
                    <div className="flex items-center gap-2 text-xs font-bold text-purple-200">
                      <ShieldAlert className="h-4 w-4 text-purple-400" />
                      {checkoutHeadline}
                    </div>
                    <p className="text-[11px] leading-relaxed text-slate-300">{checkoutDetail}</p>
                    <div className="flex items-center justify-between border-t border-slate-700 pt-2 text-[11px]">
                      <span className="font-mono text-emerald-400">Charged: $0.00</span>
                      <Link href="/dashboard" className="font-semibold text-purple-300 hover:underline">
                        View Proof in Dashboard →
                      </Link>
                    </div>
                  </div>
                )}

                {checkoutStatus === "paused_409" && paused409 && (
                  <div className="mt-3 space-y-2.5 rounded-xl border border-amber-400/50 bg-amber-950/60 p-3">
                    <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                      <AlertTriangle className="h-4 w-4" />
                      {checkoutHeadline}
                    </div>
                    <p className="text-[11px] text-amber-100/90">{checkoutDetail}</p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => onResolve409(true)}
                        className="flex-1 cursor-pointer rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
                      >
                        Approve ${paused409.newPrice}
                      </button>
                      <button
                        type="button"
                        onClick={() => onResolve409(false)}
                        className="flex-1 cursor-pointer rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-700"
                      >
                        Cancel ($0)
                      </button>
                    </div>
                  </div>
                )}

                {checkoutStatus === "paid" && (
                  <div className="mt-3 space-y-2 rounded-xl border border-emerald-500/40 bg-emerald-950/50 p-3">
                    <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
                      <CheckCircle2 className="h-4 w-4" />
                      {checkoutHeadline}
                    </div>
                    <p className="text-[11px] text-emerald-100/90">{checkoutDetail}</p>
                    <p className="font-mono text-[11px] text-emerald-300">
                      Reconciled PayPal Capture: ${chargedTotal.toFixed(2)}
                    </p>
                  </div>
                )}

                {checkoutStatus === "violation_paid" && (
                  <div className="mt-3 space-y-2 rounded-xl border border-rose-500/50 bg-rose-950/60 p-3">
                    <div className="flex items-center gap-2 text-xs font-bold text-rose-300">
                      <XCircle className="h-4 w-4" />
                      {checkoutHeadline}
                    </div>
                    <p className="text-[11px] text-rose-100/90">{checkoutDetail}</p>
                    <p className="font-mono text-[11px] text-rose-300">
                      Charged Unprotected: ${chargedTotal.toFixed(2)}
                    </p>
                  </div>
                )}
              </div>

              {/* PayPal Sandbox Status Box */}
              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                  <CreditCard className="h-3.5 w-3.5 text-blue-600" />
                  PayPal Sandbox Rail
                </span>
                <span className="font-mono font-bold text-slate-900">
                  {checkoutStatus === "blocked" || checkoutStatus === "paused_409"
                    ? "Halted ($0)"
                    : `Charged $${chargedTotal.toFixed(2)}`}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}