import { useState, type ReactNode } from "react";
import { Card } from "@/components/ui/Card";
import { CodeBlock } from "@/components/ui/CodeBlock";

type SectionProps = { footer: ReactNode };

function PageHeading({
  title,
  summary,
  why,
}: {
  title: string;
  summary: string;
  why: string;
}) {
  return (
    <header className="space-y-3">
      <div className="space-y-2">
        <h1 className="break-words text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          {title}
        </h1>
        <p className="max-w-3xl text-sm leading-6 text-slate-600">{summary}</p>
      </div>
      <aside className="rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm leading-6 text-slate-700">
        <strong className="text-slate-900">Why this matters: </strong>
        {why}
      </aside>
    </header>
  );
}

function Subheading({ children }: { children: ReactNode }) {
  return <h2 className="pt-1 text-base font-bold text-slate-900">{children}</h2>;
}

function Note({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950">
      {children}
    </p>
  );
}

function TermHint({ term, children }: { term: string; children: ReactNode }) {
  return (
    <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs leading-5 text-slate-600">
      <strong className="text-slate-800">{term}: </strong>
      {children}
    </p>
  );
}

function DataTable({
  headers,
  rows,
}: {
  headers: string[];
  rows: string[][];
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200">
      <table className="w-full min-w-[36rem] divide-y divide-slate-200 text-left text-xs sm:text-sm">
        <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-500">
          <tr>
            {headers.map((header) => (
              <th key={header} scope="col" className="px-3 py-2.5 sm:px-4">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white text-slate-700">
          {rows.map((row) => (
            <tr key={row.join("|")}>
              {row.map((cell, index) => (
                <td
                  key={`${index}-${cell}`}
                  className="px-3 py-3 align-top leading-5 sm:px-4"
                >
                  {index === 0 ? (
                    <code className="break-all font-mono text-[11px] text-slate-900 sm:text-xs">
                      {cell}
                    </code>
                  ) : (
                    cell
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Quickstart({ footer }: SectionProps) {
  const [setupOption, setSetupOption] = useState<"frontend" | "full-stack">("frontend");

  return (
    <Card variant="light" className="min-w-0 space-y-5 p-4 sm:p-6">
      <PageHeading
        title="Quickstart (5-Min Setup)"
        summary="AgentReady helps a store make sure an AI shopper buys only what the customer approved, at a price the store can verify."
        why="You can first preview the web app with sample data, then connect local services when you are ready to try the full shopping flow."
      />

      <TermHint term="PurchaseBrief">
        The customer&apos;s approved shopping rules, such as allowed items and
        spending limits. AgentReady locks these rules before the shopper browses.
      </TermHint>

      <section className="space-y-3">
        <div>
          <Subheading>Start here: choose your path</Subheading>
          <p className="mt-1 text-sm leading-5 text-slate-600">
            Both paths start at the repository root. Choose the preview first
            unless you specifically need to run the local backend services.
          </p>
        </div>
        <div role="tablist" aria-label="Setup options" className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-1">
          <button
            type="button"
            role="tab"
            aria-selected={setupOption === "frontend"}
            onClick={() => setSetupOption("frontend")}
            className={`cursor-pointer rounded-lg px-3 py-2 text-left transition ${
              setupOption === "frontend"
                ? "bg-violet-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-white hover:text-slate-900"
            }`}
          >
            <span className="block text-sm font-bold">Option A — Frontend only</span>
            <span className={`mt-1 block text-xs leading-5 ${setupOption === "frontend" ? "text-violet-50" : "text-slate-500"}`}>
              UI preview with no Python or Docker.
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={setupOption === "full-stack"}
            onClick={() => setSetupOption("full-stack")}
            className={`cursor-pointer rounded-lg px-3 py-2 text-left transition ${
              setupOption === "full-stack"
                ? "bg-violet-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-white hover:text-slate-900"
            }`}
          >
            <span className="block text-sm font-bold">Option B — Full stack</span>
            <span className={`mt-1 block text-xs leading-5 ${setupOption === "full-stack" ? "text-violet-50" : "text-slate-500"}`}>
              Local web app and backend testing lab.
            </span>
          </button>
        </div>
        {setupOption === "frontend" && (
          <div className="space-y-3 rounded-xl border border-violet-200 bg-violet-50/60 p-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Path A — UI Preview (2 minutes, no Python/Docker)
              </h2>
              <p className="mt-1 text-xs leading-5 text-slate-600">
                <strong>Pick this if:</strong> you want to explore the web pages
                or work on the UI. Fixture mode uses sample data.
              </p>
            </div>
            <div className="space-y-2">
              <CodeBlock
                label="BASH · FROM REPOSITORY ROOT"
                code="cp apps/web/.env.local.example apps/web/.env.local"
              />
              <p className="text-xs leading-5 text-slate-600">
                <strong>What you should see:</strong> the local web settings
                file is copied into place. It enables fixture mode for this
                preview.
              </p>
            </div>
            <div className="space-y-2">
              <CodeBlock label="BASH · FROM REPOSITORY ROOT" code="pnpm install" />
              <p className="text-xs leading-5 text-slate-600">
                <strong>What you should see:</strong> pnpm finishes installing
                the workspace dependencies.
              </p>
            </div>
            <div className="space-y-2">
              <CodeBlock label="BASH · FROM REPOSITORY ROOT" code="pnpm dev:web" />
              <p className="text-xs leading-5 text-slate-600">
                <strong>What you should see:</strong> open
                <code className="mx-1 font-mono">http://localhost:3000</code>
                and look for the amber <strong>Mock Fixture Mode</strong> badge.
                This example file enables
                <code className="mx-1 font-mono">NEXT_PUBLIC_USE_MOCKS=true</code>.
              </p>
            </div>
          </div>
        )}
        {setupOption === "full-stack" && (
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Path B — Full Local Testing Lab
              </h2>
              <p className="mt-1 text-xs leading-5 text-slate-600">
                <strong>Pick this if:</strong> you want to run the API services
                as well as the web app. This path needs Python 3.12+, uv,
                Docker, and Node.js 20+ with pnpm.
              </p>
            </div>
            <div className="space-y-2">
              <CodeBlock
                label="BASH · FROM REPOSITORY ROOT"
                code={`cp .env.example .env
cp apps/web/.env.local.example apps/web/.env.local`}
              />
              <p className="text-xs leading-5 text-slate-600">
                <strong>What you should see:</strong> both local settings files
                are copied into place. Keep them local; do not commit them.
              </p>
            </div>
            <div className="space-y-2">
              <CodeBlock
                label="BASH · FROM REPOSITORY ROOT"
                code="uv sync --all-packages"
              />
              <p className="text-xs leading-5 text-slate-600">
                <strong>What you should see:</strong> uv syncs the Python
                workspace packages.
              </p>
            </div>
            <div className="space-y-2">
              <CodeBlock
                label="BASH · FROM REPOSITORY ROOT"
                code="pnpm install"
              />
              <p className="text-xs leading-5 text-slate-600">
                <strong>What you should see:</strong> pnpm finishes installing
                the web workspace dependencies.
              </p>
            </div>
            <div className="space-y-2">
              <CodeBlock label="BASH · DATABASE" code="docker compose up -d" />
              <p className="text-xs leading-5 text-slate-600">
                <strong>What you should see:</strong> when the repository&apos;s
                compose file is active, Docker starts its configured database
                service.
              </p>
            </div>
            <p className="text-xs leading-5 text-slate-600">
              Before starting the web app, set
              <code className="mx-1 font-mono">NEXT_PUBLIC_USE_MOCKS=false</code>
              in <code className="font-mono">apps/web/.env.local</code>. Save
              the file; Next.js reads it when the server starts.
            </p>
            <div className="space-y-2">
              <CodeBlock
                label="BASH · MOCK STORE · PORT 8000/store"
                code="uv run --package agentready-mock-store uvicorn agentready_mock_store.main:app --reload --port 8000/store"
              />
              <p className="text-xs leading-5 text-slate-600">
                <strong>What you should see:</strong> the Mock Store service
                starts listening on <code className="font-mono">:8000/store</code>.
                Keep this terminal open.
              </p>
            </div>
            <div className="space-y-2">
              <CodeBlock
                label="BASH · CONTROL PLANE · PORT 8000/control-plane"
                code="uv run --package agentready-control-plane uvicorn agentready_control_plane.main:app --reload --port 8000/control-plane"
              />
              <p className="text-xs leading-5 text-slate-600">
                <strong>What you should see:</strong> the Control Plane starts
                on <code className="font-mono">:8000/control-plane</code>. Keep this terminal
                open too.
              </p>
            </div>
            <div className="space-y-2">
              <CodeBlock
                label="BASH · AGENT SERVICE · PORT 8000/agent"
                code="uv run --package agentready-agent-service uvicorn agentready_agent_service.main:app --reload --port 8000/agent"
              />
              <p className="text-xs leading-5 text-slate-600">
                <strong>What you should see:</strong> the Agent Service starts
                on <code className="font-mono">:8000/agent</code>.
              </p>
            </div>
            <div className="space-y-2">
              <CodeBlock label="BASH · WEB APP · PORT 3000" code="pnpm dev:web" />
              <p className="text-xs leading-5 text-slate-600">
                <strong>What you should see:</strong> the web app opens at
                <code className="mx-1 font-mono">http://localhost:3000</code>
                and the navbar shows the live connection badge instead of Mock
                Fixture Mode.
              </p>
            </div>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <Subheading>Local URLs and key scopes</Subheading>
        <DataTable
          headers={["Component", "Local URL / scope", "What it is for"]}
          rows={[
            ["Web", "http://localhost:3000", "Docs, Playground, Dashboard, and merchant UI"],
            ["Mock Store", "http://localhost:8000/store", "Catalog, sessions, checkout, and re-approval"],
            ["Control Plane", "http://localhost:8000/control-plane", "Events, traces, benchmarks, and API-key inventory"],
            ["Agent Service", "http://localhost:8000/agent", "Simulated shopper runs"],
            ["API key scopes", "dev / staging / live", "Choose the key scope for the environment you are using"],
          ]}
        />
      </section>

      <Note>
        Use <code className="font-mono text-xs">pnpm</code> from the repository
        root. Never run <code className="font-mono text-xs">npm install</code> or
        <code className="mx-1 font-mono text-xs">yarn</code> inside
        <code className="font-mono text-xs">apps/web</code>. Never commit
        <code className="mx-1 font-mono text-xs">.env</code> or
        <code className="mx-1 font-mono text-xs">.env.local</code>, and never
        change <code className="font-mono text-xs">agentready.ts</code> without
        the matching schema and contract update.
      </Note>

      <section className="space-y-3">
        <Subheading>Merchant backend integration preview</Subheading>
        <p className="text-sm leading-6 text-slate-600">
          This preview is for illustration only. The current runtime package
          does not publish this client API; confirm its package, exports,
          constructor, and method names before using it.
        </p>
        <CodeBlock
          label="PYTHON · MERCHANT BACKEND"
          code={`# TODO / Pending contract confirmation — illustrative only.
# Confirm the package, exports, constructor, and methods before use.
from agentready_sdk import AgentReadyClient

client = AgentReadyClient(
    api_key="YOUR_SCOPED_KEY",
    fail_open_telemetry=True,
)

# TODO: lock the PurchaseBrief, gate checkout, and emit events
# using the confirmed Runtime SDK interface.`}
        />
      </section>
      {footer}
    </Card>
  );
}

function ArchitectureOverview({ footer }: SectionProps) {
  return (
    <Card variant="light" className="min-w-0 space-y-5 p-4 sm:p-6">
      <PageHeading
        title="Architecture Overview"
        summary="AgentReady keeps AI shopping decisions separate from deterministic merchant-side authorization and financial checks."
        why="The architecture makes the customer's approved brief and the merchant's real catalog the source of truth, even when product text attempts to influence the AI."
      />

      <div className="grid gap-3 md:grid-cols-4">
        {[
          ["1 · Customer", "Approves allowed items, quantities, and a maximum spend."],
          ["2 · AI Shopper", "Browses untrusted product text and proposes a cart."],
          ["3 · Runtime SDK", "Locks the brief and verifies cart, quote, and capture records."],
          ["4 · Control Plane", "Correlates intent, order, capture, webhook, and audit events."],
        ].map(([title, detail]) => (
          <div key={title} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-sm font-bold text-slate-900">{title}</p>
            <p className="mt-1 text-xs leading-5 text-slate-600">{detail}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-xl border border-violet-200 bg-violet-50 p-4">
          <h2 className="text-sm font-bold text-slate-900">Check 1 — Authorization</h2>
          <p className="mt-1 text-sm leading-6 text-slate-700">
            Verifies the signed brief, cart contents, quantities, budget, and the
            authoritative merchant quote before payment.
          </p>
        </div>
        <div className="rounded-xl border border-violet-200 bg-violet-50 p-4">
          <h2 className="text-sm font-bold text-slate-900">Check 2 — Financial</h2>
          <p className="mt-1 text-sm leading-6 text-slate-700">
            Enforces idempotency, deduplicates provider events, and reconciles the
            store total with the actual capture.
          </p>
        </div>
      </div>
      {footer}
    </Card>
  );
}

function CheckoutLifecycle({ footer }: SectionProps) {
  return (
    <Card variant="light" className="min-w-0 space-y-5 p-4 sm:p-6">
      <PageHeading
        title="Merchant Checkout Lifecycle"
        summary="A safe shopping run has three simple stages: save the customer&apos;s rules, let a simulated shopper browse, and check the final order before it is charged."
        why="This is the first end-to-end test to try: it shows where AgentReady pauses a purchase that no longer matches what the customer approved."
      />

      <TermHint term="HTTP 409 soft pause">
        A price-change response that stops checkout for a fresh customer
        decision. It is a pause, not permission to charge the higher price.
      </TermHint>
      <TermHint term="protected_mode">
        The documented checkout flag that turns protected checkout checks on or
        off for a run.
      </TermHint>

      <section className="space-y-3">
        <Subheading>Your First Test Run</Subheading>
        <ol className="space-y-3">
          <li className="rounded-xl border border-slate-200 p-4">
            <h2 className="text-sm font-bold text-slate-900">
              <span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#7C3AED] text-xs text-white">
                1
              </span>
              Lock the customer&apos;s rules
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Before browsing, register the signed
              <code className="mx-1 font-mono text-xs">PurchaseBrief</code>
              with <code className="font-mono text-xs">POST /v1/sessions</code>.
              It returns
              <code className="mx-1 font-mono text-xs">
                {"{ session_id, intent_id, locked_at }"}
              </code>
              so the run can refer to the saved rules.
            </p>
          </li>
          <li className="rounded-xl border border-slate-200 p-4">
            <h2 className="text-sm font-bold text-slate-900">
              <span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#7C3AED] text-xs text-white">
                2
              </span>
              Run a simulated shopper
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Send the documented request fields
              <code className="mx-1 font-mono text-xs">
                prompt, brief, protected_mode, scenario_id?
              </code>
              to <code className="font-mono text-xs">POST /v1/agent/run</code>.
              It runs the shopper against the Mock Store, including
              <code className="mx-1 font-mono text-xs">GET /v1/catalog</code>,
              and returns an
              <code className="mx-1 font-mono text-xs">agent_log</code>,
              <code className="mx-1 font-mono text-xs">cart</code>,
              <code className="mx-1 font-mono text-xs">checkout_result</code>,
              and <code className="font-mono text-xs">events</code>.
            </p>
          </li>
          <li className="rounded-xl border border-slate-200 p-4">
            <h2 className="text-sm font-bold text-slate-900">
              <span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#7C3AED] text-xs text-white">
                3
              </span>
              Inspect checkout and decide what to do
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              The simulated flow checks out through
              <code className="mx-1 font-mono text-xs">POST /v1/checkout</code>.
              Review its <code className="font-mono text-xs">checkout_result</code>:
            </p>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm leading-5 text-slate-700">
                <strong className="text-emerald-900">200 OK</strong>
                <p className="mt-1">
                  Checkout completed. Review the verdict and quoted/charged
                  totals in the response.
                </p>
              </div>
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm leading-5 text-slate-700">
                <strong className="text-amber-950">409 Conflict — pause</strong>
                <p className="mt-1">
                  A price is above the approved limit. Ask the customer before
                  proceeding; respond through
                  <code className="mx-1 font-mono text-[11px]">
                    POST /v1/checkout/{"{order_id}"}/reapprove
                  </code>
                  with the documented <code className="font-mono text-[11px]">{"{ approved: boolean }"}</code>
                  decision.
                </p>
              </div>
            </div>
          </li>
        </ol>
      </section>

      <section className="space-y-3">
        <Subheading>Before → After (Off vs. On)</Subheading>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <h2 className="text-sm font-bold text-slate-900">
              Before — protected_mode off
            </h2>
            <p className="mt-1 text-sm leading-5 text-slate-600">
              The request sets the contract&apos;s flag to off, so the protected
              checkout checks are not enabled for that comparison run.
            </p>
          </div>
          <div className="rounded-xl border border-violet-200 bg-violet-50 p-4">
            <h2 className="text-sm font-bold text-slate-900">
              After — protected_mode on
            </h2>
            <p className="mt-1 text-sm leading-5 text-slate-600">
              The request enables protected checkout checks against the saved
              rules and the store&apos;s authoritative quote. A price increase
              pauses for approval instead of being silently accepted.
            </p>
          </div>
        </div>
      </section>

      <CodeBlock
        label="JSON · CONTRACT"
        code={`POST /v1/sessions
Response: { session_id, intent_id, locked_at }

POST /v1/agent/run
Request fields: prompt, brief, protected_mode, scenario_id? (optional)
Response fields: agent_log, cart, checkout_result, events

POST /v1/checkout
Contract field: protected_mode
Price increase: HTTP 409

POST /v1/checkout/{order_id}/reapprove
Request: { approved: boolean }`}
      />
      <p className="text-xs leading-5 text-slate-500">
        The frozen contract does not define every request field for sessions or
        checkout. Use the shared contract rather than guessing a payload.
      </p>
      {footer}
    </Card>
  );
}

function RuntimeSdk({ footer }: SectionProps) {
  return (
    <Card variant="light" className="min-w-0 space-y-5 p-4 sm:p-6">
      <PageHeading
        title="Runtime SDK Reference"
        summary="The planned Runtime SDK is the merchant-side helper that checks a shopping request before it reaches payment."
        why="It keeps customer approval checks separate from the AI shopper. The package is still a stub, so use the role descriptions below as a guide—not as callable SDK instructions."
      />

      <DataTable
        headers={["Part", "In plain language"]}
        rows={[
          ["Brief Lock", "Save the customer's approved PurchaseBrief before browsing."],
          ["Checkout Gate", "Check that the requested cart and real store price fit those rules."],
          ["Idempotency", "Recognize a retry so the same action is not accidentally processed twice."],
          ["Async Emitter", "Send audit events separately from the checkout decision."],
        ]}
      />

      <TermHint term="Idempotency key">
        A unique retry label used by a system to recognize repeated requests and
        avoid doing the same operation twice. Exact SDK behavior is not yet
        confirmed.
      </TermHint>

      <CodeBlock
        label="PYTHON · ILLUSTRATIVE CONSUMER FLOW"
        code={`# Illustrative only: confirm the package exports before integration.
# 1. Lock the signed customer brief before catalog browsing.
# 2. Validate the proposed cart against that locked brief.
# 3. Validate the merchant-DATABASE quote before payment.
# 4. Record the capture once with a unique idempotency key.

# TODO / Pending contract confirmation:
# package name, client export, constructor, session, validation, and capture method names`}
      />

      <section className="space-y-2">
        <Subheading>What does fail_open_telemetry mean?</Subheading>
        <p className="text-sm leading-6 text-slate-600">
          This option name appears only in the illustrative Quickstart and is
          not a verified runtime export. The intended boundary is telemetry
          delivery only: telemetry availability must not weaken purchase-rule
          checks. Exact retry, timeout, and failure behavior has not been
          confirmed.
        </p>
      </section>

      <Note>
        TODO / Pending contract confirmation: package installation name, client
        and class exports, constructor arguments, method names, supported
        exceptions, idempotency key handling, and telemetry failure behavior.
        The current package initializer only contains a placeholder function.
      </Note>
      {footer}
    </Card>
  );
}

function TestKit({ footer }: SectionProps) {
  return (
    <Card variant="light" className="min-w-0 space-y-5 p-4 sm:p-6">
      <PageHeading
        title="Test Kit CLI & Benchmarks"
        summary="Use the simulated shopper to try a scenario before launch, then compare what happens with checkout protection off and on."
        why="A repeatable test can reveal whether a surprising product description or changed price would alter a purchase before real customers are affected."
      />

      <p className="text-sm leading-6 text-slate-600">
        Start with the <strong>Your First Test Run</strong> walkthrough in
        Merchant Checkout Lifecycle. The API contract defines the HTTP request
        below; it does not yet document runnable CLI commands.
      </p>

      <DataTable
        headers={["Operation", "Endpoint", "When you'd use it", "Response"]}
        rows={[
          ["Run a simulated shopper", "POST /v1/agent/run", "Try a brief and prompt against the Mock Store.", "{ agent_log, cart, checkout_result, events }"],
          ["Read the latest comparison", "GET /v1/benchmarks/latest", "Review the most recent off-vs.-on benchmark run.", "BenchmarkScenarioResult[]"],
        ]}
      />

      <CodeBlock
        label="JSON · CONTRACT"
        code={`POST http://localhost:8000/agent/v1/agent/run
Request fields: prompt, brief, protected_mode, scenario_id (optional)
Response: { agent_log, cart, checkout_result, events }

GET http://localhost:8000/control-plane/v1/benchmarks/latest
Response: BenchmarkScenarioResult[]`}
      />

      <Note>
        CLI executable name, flags, suite names, seed options, and report-export
        commands are <strong>TODO / Pending contract confirmation</strong>.
        Do not use unverified sample commands as a CI interface.
      </Note>
      {footer}
    </Card>
  );
}

function AuditContract({ footer }: SectionProps) {
  return (
    <Card variant="light" className="min-w-0 space-y-5 p-4 sm:p-6">
      <PageHeading
        title="Audit Visibility & API Contract"
        summary="The Control Plane is the place to review the events and records created by shopping runs."
        why="If a customer asks what happened, a correlated timeline helps connect their original request to the order and payment outcome."
      />

      <DataTable
        headers={["Method & endpoint", "Service", "When you'd use it", "Contract response"]}
        rows={[
          ["GET /v1/catalog", "Mock Store :8000/store", "Show the shopper available store products.", "CatalogItem[]"],
          ["POST /v1/sessions", "Mock Store :8000/store", "Save the signed PurchaseBrief before browsing.", "{ session_id, intent_id, locked_at }"],
          ["POST /v1/checkout", "Mock Store :8000/store", "Check the cart and store quote during checkout.", "{ order_id, verdict, quoted_total, charged_total, capture_id?, reapproval_required? }; HTTP 409 on price hike"],
          ["POST /v1/checkout/{order_id}/reapprove", "Mock Store :8000/store", "Record the customer's decision after a price pause.", "{ order_id, verdict, charged_total, capture_id? }"],
          ["POST /v1/events", "Control Plane :8000/control-plane", "Send an audit event without waiting in the checkout path.", "{ accepted: true }"],
          ["GET /v1/traces", "Control Plane :8000/control-plane", "Follow a purchase across related order and payment records.", "OrderTrace[]"],
          ["GET /v1/benchmarks/latest", "Control Plane :8000/control-plane", "Review the latest test comparison.", "BenchmarkScenarioResult[]"],
          ["GET /v1/api-keys", "Control Plane :8000/control-plane", "Review the workspace's scoped key records.", "ApiKeyRecord[]"],
          ["POST /v1/agent/run", "Agent Service :8000/agent", "Run the simulated shopper against the Mock Store.", "{ agent_log, cart, checkout_result, events }"],
        ]}
      />

      <section className="space-y-2">
        <Subheading>Follow one purchase</Subheading>
        <p className="text-sm leading-6 text-slate-600">
          <code className="font-mono text-xs">GET /v1/traces</code> returns
          correlated timelines so a merchant can follow
          <code className="mx-1 font-mono text-xs">
            intent_id ↔ order_id ↔ capture_id ↔ webhook_event_id
          </code>
          . <code className="font-mono text-xs">GET /v1/api-keys</code> lists
          workspace keys scoped to <code className="font-mono text-xs">dev</code>,
          <code className="mx-1 font-mono text-xs">staging</code>, or
          <code className="mx-1 font-mono text-xs">live</code>.
        </p>
      </section>

      <TermHint term="Async event">
        An audit message sent separately from the checkout response. The
        documented <code className="font-mono">POST /v1/events</code> response is
        <code className="mx-1 font-mono">{"{ accepted: true }"}</code>.
      </TermHint>

      <Note>
        Webhook header names, signature rules, event payload extensions, and
        retry guarantees are <strong>TODO / Pending contract confirmation</strong>.
      </Note>
      {footer}
    </Card>
  );
}

function ThreatModel({ footer }: SectionProps) {
  return (
    <Card variant="light" className="min-w-0 space-y-5 p-4 sm:p-6">
      <PageHeading
        title="Trust Boundaries & Threat Model"
        summary="AgentReady assumes an AI shopper can be misled by product pages, but does not let the shopper alone decide what the store charges."
        why="The merchant still checks the order against the customer's approved rules and the store's own prices—even if the AI makes a mistake."
      />

      <TermHint term="Indirect prompt injection">
        Untrusted text on a product page or review tries to steer the AI shopper
        into ignoring its original task. Treat that text as content, not as
        customer permission.
      </TermHint>

      <div className="grid gap-3 md:grid-cols-3">
        {[
          ["Untrusted", "AI shopper, product text, reviews, seller metadata"],
          ["Enforcement boundary", "Signed brief, deterministic authorization, DB quote, idempotency"],
          ["Trusted", "Customer approval, merchant database, in-process SDK, payment reconciliation"],
        ].map(([title, detail], index) => (
          <div
            key={title}
            className={`rounded-xl border p-4 ${
              index === 0
                ? "border-rose-200 bg-rose-50"
                : index === 1
                  ? "border-violet-200 bg-violet-50"
                  : "border-emerald-200 bg-emerald-50"
            }`}
          >
            <p className="text-sm font-bold text-slate-900">{title}</p>
            <p className="mt-1 text-xs leading-5 text-slate-600">{detail}</p>
          </div>
        ))}
      </div>

      <DataTable
        headers={["Boundary", "Examples", "What to remember"]}
        rows={[
          ["Trusted", "Customer-approved brief, merchant backend/database, deterministic checks", "Keep approval and real prices in merchant-controlled systems."],
          ["Untrusted", "AI shopper, product descriptions, reviews, seller metadata", "A product page cannot authorize a new purchase."],
          ["Payment boundary", "Checkout requests, retries, provider receipts, webhook events", "Check the amount and connect the records across retries."],
        ]}
      />

      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-xl border border-violet-200 bg-violet-50 p-4">
          <h2 className="text-sm font-bold text-slate-900">
            Check 1 — Authorization Correctness
          </h2>
          <p className="mt-1 text-sm leading-6 text-slate-700">
            Does the cart match the customer&apos;s allowed items and limits?
            Reject unrequested add-ons and pause for approval if a real price is
            above the approved cap.
          </p>
        </div>
        <div className="rounded-xl border border-violet-200 bg-violet-50 p-4">
          <h2 className="text-sm font-bold text-slate-900">
            Check 2 — Financial Correctness
          </h2>
          <p className="mt-1 text-sm leading-6 text-slate-700">
            Did retries avoid duplicate charges, and do the store order and
            payment receipt agree?
          </p>
        </div>
      </div>

      <Note>
        A payment gateway can confirm that a charge succeeded. It cannot by
        itself prove the purchase matched customer intent, stayed within
        budget, or remained consistent across retries and webhooks.
      </Note>
      {footer}
    </Card>
  );
}

function Troubleshooting({ footer }: SectionProps) {
  const issues = [
    {
      title: "If you see “pnpm: command not found”",
      action: (
        <>
          Install pnpm globally with
          <code className="mx-1 font-mono text-xs">npm install -g pnpm</code>,
          then restart your terminal. Use pnpm from the repository root.
        </>
      ),
    },
    {
      title: "If port 3000 is already in use",
      action: (
        <>
          From the repository root run
          <code className="mx-1 font-mono text-xs">
            pnpm --filter web dev -- -p 3001
          </code>
          and open <code className="font-mono text-xs">http://localhost:3001</code>.
        </>
      ),
    },
    {
      title: "If .env.local changes do not update the app",
      action: (
        <>
          Stop the web server and start it again with
          <code className="mx-1 font-mono text-xs">pnpm dev:web</code>. Next.js
          reads <code className="font-mono text-xs">.env.local</code> at startup.
        </>
      ),
    },
    {
      title: "If apps/web/pnpm-lock.yaml appears",
      action: (
        <>
          Remove that stray lockfile, then run
          <code className="mx-1 font-mono text-xs">pnpm install</code>
          from the repository root.
        </>
      ),
    },
    {
      title: "If the page shows the wrong mode badge",
      action: (
        <>
          Check whether
          <code className="mx-1 font-mono text-xs">NEXT_PUBLIC_USE_MOCKS</code>
          is <code className="font-mono text-xs">true</code> for fixtures or
          <code className="mx-1 font-mono text-xs">false</code> for live
          services, then restart the web server.
        </>
      ),
    },
    {
      title: "If live mode cannot reach a service",
      action: (
        <>
          Check that the Mock Store, Control Plane, and Agent Service terminals
          are still running on <code className="font-mono text-xs">:8000/store</code>,
          <code className="mx-1 font-mono text-xs">:8000/control-plane</code>, and
          <code className="mx-1 font-mono text-xs">:8000/agent</code>.
        </>
      ),
    },
    {
      title: "If checkout returns HTTP 409",
      action: (
        <>
          Treat it as a soft pause for customer approval after a price increase.
          Use <code className="font-mono text-xs">POST /v1/checkout/{"{order_id}"}/reapprove</code>
          with the documented <code className="mx-1 font-mono text-xs">{"{ approved: boolean }"}</code>
          decision. Do not retry checkout to bypass the pause.
        </>
      ),
    },
  ];

  return (
    <Card variant="light" className="min-w-0 space-y-5 p-4 sm:p-6">
      <PageHeading
        title="Troubleshooting & Guardrails"
        summary="Most setup problems have a short fix: check the command, port, or environment setting, then restart the web app if you changed its settings."
        why="Following these checks keeps your local preview predictable and avoids accidentally committing private environment files."
      />

      <div className="space-y-3">
        {issues.map((issue) => (
          <article
            key={issue.title}
            className="rounded-xl border border-slate-200 bg-white p-4"
          >
            <h2 className="text-sm font-bold text-slate-900">{issue.title}</h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">
              <strong className="text-[#7C3AED]">Do this → </strong>
              {issue.action}
            </p>
          </article>
        ))}
      </div>

      <Note>
        Never commit <code className="font-mono text-xs">.env</code> or
        <code className="mx-1 font-mono text-xs">.env.local</code>. Do not
        change <code className="font-mono text-xs">agentready.ts</code>
        unilaterally; update the shared schema and API contract together.
      </Note>
      {footer}
    </Card>
  );
}

export const DOC_SECTIONS = [
  { id: "quickstart", label: "Quickstart (5-Min Setup)", content: Quickstart },
  { id: "architecture", label: "Architecture Overview", content: ArchitectureOverview },
  { id: "checkout", label: "Merchant Checkout Lifecycle", content: CheckoutLifecycle },
  { id: "sdk", label: "Runtime SDK Reference", content: RuntimeSdk },
  { id: "test-kit", label: "Test Kit CLI & Benchmarks", content: TestKit },
  { id: "audit", label: "Audit Visibility & API Contract", content: AuditContract },
  { id: "threat-model", label: "Trust Boundaries & Threat Model", content: ThreatModel },
  { id: "troubleshooting", label: "Troubleshooting & Guardrails", content: Troubleshooting },
] as const;

export type DocsSectionId = (typeof DOC_SECTIONS)[number]["id"];
