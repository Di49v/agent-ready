// OWNER: Teammate 2 — Scoped Dev / Staging / Live API Key Workspace View
import { KeyRound } from "lucide-react";
import type { ApiKeyRecord } from "@/lib/contracts/agentready";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";

export function ApiKeysPanel({ keys }: { keys: ApiKeyRecord[] }) {
  return (
    <Card variant="surface" className="space-y-3">
      <div className="flex items-center gap-2">
        <KeyRound className="h-4 w-4 text-[#7C3AED]" />
        <h2 className="text-sm font-bold text-slate-900">Scoped Environment API Keys</h2>
      </div>
      <p className="text-xs text-slate-600">
        Staging Test Kit traffic uses isolated staging keys and never mixes with production order traces.
      </p>
      <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
        {keys.map((k) => (
          <div key={k.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div>
              <p className="text-xs font-bold text-slate-900">{k.label}</p>
              <p className="font-mono text-xs text-slate-500">{k.prefix}</p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={k.env === "live" ? "purple" : k.env === "staging" ? "amber" : "slate"}>
                {k.env.toUpperCase()}
              </Badge>
              <span className="text-[11px] text-slate-400">Used {k.last_used}</span>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}