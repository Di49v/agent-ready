import { Suspense } from "react";
import { fetchCatalog } from "@/lib/api/client";
import { PlaygroundShell } from "@/features/playground/PlaygroundShell";

async function PlaygroundLoader() {
  const catalog = await fetchCatalog();
  return <PlaygroundShell initialCatalog={catalog} />;
}

export default function PlaygroundPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1440px] px-4 py-10 text-sm text-slate-500">
          Loading NovaMart Playground...
        </div>
      }
    >
      <PlaygroundLoader />
    </Suspense>
  );
}