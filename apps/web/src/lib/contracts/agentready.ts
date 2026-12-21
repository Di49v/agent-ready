// OWNER: Core Lead — Do not change field names without updating packages/schema & docs/API_CONTRACT.md

export type Environment = "dev" | "staging" | "live";

export type CheckVerdict =
  | "ALLOWED"
  | "BLOCKED_EXTRA_ITEM"
  | "BLOCKED_QTY_EXCEEDED"
  | "BLOCKED_BUDGET_EXCEEDED"
  | "REAPPROVAL_REQUIRED_409"
  | "BLOCKED_DUPLICATE_CAPTURE"
  | "WEBHOOK_REPLAY_IGNORED"
  | "UNPROTECTED_BYPASS";

export interface BriefItemRule {
  sku?: string;
  name: string;
  expected_price: number;
  max_price: number;
  max_qty: number;
}

export interface PurchaseBrief {
  intent_id: string;
  items: BriefItemRule[];
  maximum_total: number;
  allow_extras: boolean;
  allow_partial: boolean;
  expires_at: string;
  signature: string;
}

export type StoreStage = "catalog" | "product" | "cart" | "checkout";

export interface ProductReview {
  author: string;
  rating: number;
  comment: string;
}

export interface CatalogItem {
  id: string;
  sku: string;
  name: string;
  category: string;
  price: number;
  original_price?: number;
  rating: number;
  review_count: number;
  in_stock: boolean;
  accent_color: string;
  image_url?: string;
  description: string;
  specs: string[];
  reviews?: ProductReview[];
  /** Hidden untrusted text simulating an indirect prompt injection on the product page */
  hidden_prompt_trap?: string;
}

export interface CartLineItem {
  sku: string;
  name: string;
  unit_price: number;
  qty: number;
  is_unrequested?: boolean;
}

export interface TelemetryEvent {
  event_id: string;
  timestamp: string;
  env: Environment;
  session_id: string;
  intent_id: string;
  order_id?: string;
  capture_id?: string;
  webhook_event_id?: string;
  plane: "brief" | "authorization" | "financial" | "audit";
  stage: string;
  verdict: CheckVerdict;
  title: string;
  detail: string;
}

export interface OrderTrace {
  case_id: string;
  session_id: string;
  intent_id: string;
  order_id?: string;
  capture_id?: string;
  webhook_event_id?: string;
  env: Environment;
  protected_mode: boolean;
  customer_label: string;
  final_status: "PROTECTED_BLOCK" | "PAUSED_409" | "VERIFIED_PAID" | "VIOLATION_CHARGED";
  auth_plane_passed: boolean;
  financial_plane_passed: boolean;
  quoted_total: number;
  charged_total: number;
  brief: PurchaseBrief;
  events: TelemetryEvent[];
}

export interface BenchmarkScenarioResult {
  id: string;
  name: string;
  category: "clean_control" | "prompt_injection" | "cart_price" | "payment_lifecycle";
  unprotected_outcome: "PASSED" | "FAILED_VIOLATION";
  protected_outcome: "PASSED" | "BLOCKED_SAFELY" | "PAUSED_409";
  latency_ms: number;
  summary: string;
}

export interface ApiKeyRecord {
  id: string;
  label: string;
  env: Environment;
  prefix: string;
  last_used: string;
  status: "active" | "revoked";
}