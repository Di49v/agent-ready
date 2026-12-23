import { Suspense } from "react";
import { fetchApiKeys, fetchBenchmarkResults, fetchOrderTraces } from "@/lib/api/client";
import { DashboardShell } from "@/features/dashboard/DashboardShell";

async function DashboardLoader() {
  const [traces, benchmarks, apiKeys] = await Promise.all([
    fetchOrderTraces(),
    fetchBenchmarkResults(),
    fetchApiKeys(),
  ]);
  return <DashboardShell traces={traces} benchmarks={benchmarks} apiKeys={apiKeys} />;
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-10 text-sm text-slate-500">
          Loading Control Plane...
        </div>
      }
    >
      <DashboardLoader />
    </Suspense>
  );
}