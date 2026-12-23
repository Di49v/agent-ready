import type {
  ApiKeyRecord,
  BenchmarkScenarioResult,
  CatalogItem,
  OrderTrace,
  PurchaseBrief,
} from "@/lib/contracts/agentready";
import { MOCK_CATALOG } from "@/lib/mocks/catalog";
import { MOCK_API_KEYS, MOCK_BENCHMARK, MOCK_TRACES } from "@/lib/mocks/controlPlane";

export const USE_MOCKS = process.env.NEXT_PUBLIC_USE_MOCKS !== "false";

const MOCK_STORE_URL = process.env.NEXT_PUBLIC_MOCK_STORE_URL ?? "http://localhost:8000/store";
const CONTROL_PLANE_URL =
  process.env.NEXT_PUBLIC_CONTROL_PLANE_URL ?? "http://localhost:8000/control-plane";
const AGENT_SERVICE_URL = process.env.NEXT_PUBLIC_AGENT_SERVICE_URL ?? "http://localhost:8000/agent";

export async function fetchCatalog(): Promise<CatalogItem[]> {
  if (USE_MOCKS) return MOCK_CATALOG;
  const res = await fetch(`${MOCK_STORE_URL}/v1/catalog`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Catalog fetch failed (${res.status})`);
  return res.json();
}

export async function fetchOrderTraces(): Promise<OrderTrace[]> {
  if (USE_MOCKS) return MOCK_TRACES;
  const res = await fetch(`${CONTROL_PLANE_URL}/v1/traces`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Traces fetch failed (${res.status})`);
  return res.json();
}

export async function fetchOrderTraceBySession(sessionId: string): Promise<OrderTrace | null> {
  if (USE_MOCKS) return MOCK_TRACES.find((t) => t.session_id === sessionId) ?? null;
  const res = await fetch(`${CONTROL_PLANE_URL}/v1/traces/${sessionId}`, { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Trace fetch failed (${res.status})`);
  return res.json();
}

export async function fetchBenchmarkResults(): Promise<BenchmarkScenarioResult[]> {
  if (USE_MOCKS) return MOCK_BENCHMARK;
  const res = await fetch(`${CONTROL_PLANE_URL}/v1/benchmarks/latest`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Benchmark fetch failed (${res.status})`);
  return res.json();
}

export async function fetchApiKeys(): Promise<ApiKeyRecord[]> {
  if (USE_MOCKS) return MOCK_API_KEYS;
  const res = await fetch(`${CONTROL_PLANE_URL}/v1/api-keys`, { cache: "no-store" });
  if (!res.ok) throw new Error(`API keys fetch failed (${res.status})`);
  return res.json();
}

export async function runLiveAgent(
  payload: {
    prompt: string;
    brief: PurchaseBrief;
    protected_mode: boolean;
    scenario_id?: string | null;
  },
  signal?: AbortSignal
) {
  const res = await fetch(`${AGENT_SERVICE_URL}/v1/agent/run`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Agent run failed (${res.status})${text ? `: ${text}` : ""}`);
  }
  return res.json();
}

export async function reapproveLiveOrder(
  orderId: string,
  sessionId: string,
  approved: boolean
) {
  const res = await fetch(`${MOCK_STORE_URL}/v1/checkout/${orderId}/reapprove`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ session_id: sessionId, approved }),
  });
  if (!res.ok) throw new Error(`Re-approval failed (${res.status})`);
  return res.json();
}