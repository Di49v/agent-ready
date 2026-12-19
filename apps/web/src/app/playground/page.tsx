import { fetchCatalog } from "@/lib/api/client";
import { PlaygroundShell } from "@/features/playground/PlaygroundShell";

export default async function PlaygroundPage() {
  const catalog = await fetchCatalog();
  return <PlaygroundShell initialCatalog={catalog} />;
}