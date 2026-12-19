import { fetchApiKeys, fetchBenchmarkResults, fetchOrderTraces } from "@/lib/api/client";
import { DashboardShell } from "@/features/dashboard/DashboardShell";

export default async function DashboardPage() {
  const [traces, benchmarks, apiKeys] = await Promise.all([
    fetchOrderTraces(),
    fetchBenchmarkResults(),
    fetchApiKeys(),
  ]);
  return <DashboardShell traces={traces} benchmarks={benchmarks} apiKeys={apiKeys} />;
}