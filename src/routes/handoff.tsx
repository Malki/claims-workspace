import { createFileRoute, useNavigate, Navigate, Link } from "@tanstack/react-router";
import {
  formatEUR,
  useAssessment,
  type AgentLine,
  type LineDecision,
  type LineItem,
} from "@/context/AssessmentContext";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/handoff")({
  component: HandoffPage,
});

function HandoffPage() {
  const {
    scenario,
    scenarioId,
    lineItems,
    decisions,
    agentLines,
    audit,
    handoffSubmitted,
    submitHandoff,
    resetAll,
  } = useAssessment();
  const navigate = useNavigate();

  if (!scenarioId || !scenario) return <Navigate to="/" />;
  const sc = scenario;
  const isAgentAuthoredAfterAbstention = sc.route === "unable_to_assess";
  const allAiLinesResolved =
    lineItems.length > 0 && lineItems.every((line) => decisions[line.id]?.state !== "pending");
  if (isAgentAuthoredAfterAbstention && agentLines.length === 0) {
    return <Navigate to="/review" />;
  }
  if (!isAgentAuthoredAfterAbstention && !allAiLinesResolved) {
    return <Navigate to="/review" />;
  }

  const draftTotal = sc.line_items.reduce((a, l) => a + l.line_total, 0);
  const adjustedTotal =
    lineItems.reduce((acc, l) => {
      const d = decisions[l.id];
      if (d?.state === "rejected") return acc;
      return acc + l.line_total;
    }, 0) + agentLines.reduce((a, l) => a + l.line_total, 0);

  const changed = lineItems.filter((l) => {
    const d = decisions[l.id];
    return d?.state === "edited" || d?.state === "rejected";
  });

  type FinalRow = {
    key: string;
    source: "AI draft" | "AI edited" | "Agent added" | "Agent authored";
    part: string;
    operation: string;
    parts_cost: number;
    labor_hours: number;
    labor_rate: number;
    line_total: number;
  };

  const findingPart = (fid: string) => sc.findings.find((f) => f.id === fid)?.part ?? "—";

  const finalRows: FinalRow[] = [
    ...lineItems
      .filter((l) => decisions[l.id]?.state !== "rejected")
      .map<FinalRow>((l) => ({
        key: l.id,
        source: decisions[l.id]?.state === "edited" ? "AI edited" : "AI draft",
        part: findingPart(l.finding_id),
        operation: l.operation,
        parts_cost: l.parts_cost,
        labor_hours: l.labor_hours,
        labor_rate: l.labor_rate,
        line_total: l.line_total,
      })),
    ...agentLines.map<FinalRow>((l) => ({
      key: l.id,
      source: isAgentAuthoredAfterAbstention ? "Agent authored" : "Agent added",
      part: l.part,
      operation: l.operation,
      parts_cost: l.parts_cost,
      labor_hours: l.labor_hours,
      labor_rate: l.labor_rate,
      line_total: l.line_total,
    })),
  ];

  const netAdjustment = adjustedTotal - draftTotal;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Handoff to senior adjuster
        </h1>
        <div className="text-xs text-slate-500">
          {sc.claim.claim_id} · {sc.claim.vehicle}
        </div>
      </div>

      {handoffSubmitted && (
        <div className="rounded-lg bg-evergreen/10 p-4 text-evergreen ring-1 ring-evergreen/30">
          <div className="text-sm font-semibold">
            Estimate packaged and sent. Approval remains with the senior adjuster.
          </div>
          <p className="mt-1 text-xs">
            This is a prototype confirmation. No repair or payment has been authorised.
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => {
                resetAll();
                navigate({ to: "/" });
              }}
              className="rounded-md bg-atlas px-3 py-1.5 text-xs font-medium text-white hover:bg-atlas/90"
            >
              Start a new demo claim
            </button>
          </div>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="lg:col-span-2 space-y-4">
          <Card title="Claim">
            <dl className="grid grid-cols-2 gap-y-1 text-sm">
              <dt className="text-slate-500">Claim ID</dt>
              <dd className="text-slate-900">{sc.claim.claim_id}</dd>
              <dt className="text-slate-500">Vehicle</dt>
              <dd className="text-slate-900">{sc.claim.vehicle}</dd>
              <dt className="text-slate-500">VIN (last 4)</dt>
              <dd className="font-mono text-slate-900">{sc.claim.vin_last4}</dd>
              <dt className="text-slate-500">Market</dt>
              <dd className="text-slate-900">{sc.claim.market}</dd>
              <dt className="text-slate-500">
                {isAgentAuthoredAfterAbstention ? "AI assessment" : "Damage findings"}
              </dt>
              <dd className="text-slate-900">
                {sc.model_version}
                {isAgentAuthoredAfterAbstention ? " — abstained" : ""}
              </dd>
              {isAgentAuthoredAfterAbstention ? (
                <>
                  <dt className="text-slate-500">Estimate values</dt>
                  <dd className="text-slate-900">Agent-entered</dd>
                  <dt className="text-slate-500">Available reference</dt>
                  <dd className="text-slate-900">
                    {sc.pricing_source.name} {sc.pricing_source.version}, effective{" "}
                    {sc.pricing_source.effective_date}
                  </dd>
                </>
              ) : (
                <>
                  <dt className="text-slate-500">Repair pricing</dt>
                  <dd className="text-slate-900">
                    {sc.pricing_source.name} {sc.pricing_source.version}
                  </dd>
                  <dt className="text-slate-500">Pricing effective</dt>
                  <dd className="text-slate-900">{sc.pricing_source.effective_date}</dd>
                </>
              )}
              <dt className="text-slate-500">Route</dt>
              <dd className="text-slate-900">
                {isAgentAuthoredAfterAbstention
                  ? "unable_to_assess → agent-authored estimate"
                  : sc.route}
              </dd>
            </dl>
          </Card>

          <Card title="Final estimate">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="text-left text-[10px] uppercase tracking-wide text-slate-500">
                    <th className="border-b border-slate-100 py-1 pr-2">Source</th>
                    <th className="border-b border-slate-100 py-1 pr-2">Part / area</th>
                    <th className="border-b border-slate-100 py-1 pr-2">Operation</th>
                    <th className="border-b border-slate-100 py-1 pr-2 text-right">Parts</th>
                    <th className="border-b border-slate-100 py-1 pr-2 text-right">Hrs</th>
                    <th className="border-b border-slate-100 py-1 pr-2 text-right">Rate</th>
                    <th className="border-b border-slate-100 py-1 pr-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {finalRows.map((r) => (
                    <tr key={r.key} className="align-top">
                      <td className="border-b border-slate-50 py-1 pr-2">
                        <SourceBadge source={r.source} />
                      </td>
                      <td className="border-b border-slate-50 py-1 pr-2 text-slate-800">
                        {r.part}
                      </td>
                      <td className="border-b border-slate-50 py-1 pr-2 text-slate-800">
                        {r.operation}
                      </td>
                      <td className="border-b border-slate-50 py-1 pr-2 text-right font-mono tabular-nums text-slate-800">
                        {formatEUR(r.parts_cost)}
                      </td>
                      <td className="border-b border-slate-50 py-1 pr-2 text-right font-mono tabular-nums text-slate-800">
                        {r.labor_hours.toFixed(1)}
                      </td>
                      <td className="border-b border-slate-50 py-1 pr-2 text-right font-mono tabular-nums text-slate-800">
                        {formatEUR(r.labor_rate)}
                      </td>
                      <td className="border-b border-slate-50 py-1 pr-2 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {formatEUR(r.line_total)}
                      </td>
                    </tr>
                  ))}
                  {finalRows.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-2 text-slate-500">
                        No lines remain in the final estimate.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              <Reconcile label="AI draft subtotal" value={formatEUR(draftTotal)} />
              <Reconcile
                label="Net agent adjustments"
                value={`${netAdjustment >= 0 ? "+" : "−"}${formatEUR(Math.abs(netAdjustment))}`}
              />
              <Reconcile
                label={
                  isAgentAuthoredAfterAbstention
                    ? "Agent-authored total"
                    : "Final agent-adjusted total"
                }
                value={formatEUR(adjustedTotal)}
                strong
              />
            </div>
            <p className="mt-2 text-[11px] text-slate-500">
              {isAgentAuthoredAfterAbstention
                ? `All estimate values were entered by the claims agent after AI abstention. ${sc.pricing_source.name} ${sc.pricing_source.version} is shown only as an available reference; the damage model created no estimate lines or prices.`
                : `Repair pricing sourced from ${sc.pricing_source.name} ${sc.pricing_source.version} (${sc.pricing_source.market}, effective ${sc.pricing_source.effective_date}). The damage-detection model (${sc.model_version}) does not set prices.`}
            </p>
          </Card>

          <Card title="Totals">
            <div className="grid grid-cols-2 gap-4">
              <Total label="AI draft total" value={draftTotal} />
              <Total
                label={
                  isAgentAuthoredAfterAbstention ? "Agent-authored total" : "Agent-adjusted total"
                }
                value={adjustedTotal}
                strong
              />
            </div>
          </Card>

          <Card title="Changed line items">
            {changed.length === 0 && agentLines.length === 0 ? (
              <p className="text-xs text-slate-500">
                No edits, rejections, or agent-added lines. All AI lines accepted as drafted.
              </p>
            ) : (
              <ul className="space-y-3">
                {changed.map((l) => (
                  <ChangedRow key={l.id} line={l} decision={decisions[l.id]!} />
                ))}
                {agentLines.map((l) => (
                  <AddedRow
                    key={l.id}
                    line={l}
                    label={isAgentAuthoredAfterAbstention ? "Agent authored" : "Agent added"}
                  />
                ))}
              </ul>
            )}
          </Card>

          <Card title="Audit trail">
            <ol className="space-y-2 text-xs">
              {audit.map((e) => (
                <li key={e.id} className="rounded-md border border-slate-100 bg-slate-50 p-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] text-slate-500">
                      {new Date(e.timestamp).toLocaleTimeString()}
                    </span>
                    <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-700 ring-1 ring-slate-200">
                      {e.type}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-800">{e.description}</p>
                  {e.metadata && Object.keys(e.metadata).length > 0 && (
                    <pre className="mt-1 overflow-x-auto rounded bg-white p-1 text-[10px] text-slate-600 ring-1 ring-slate-100">
                      {JSON.stringify(e.metadata, null, 2)}
                    </pre>
                  )}
                </li>
              ))}
            </ol>
          </Card>
        </section>

        <aside className="space-y-3">
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Handoff
            </div>
            <p className="mt-2 text-sm text-slate-700">
              {isAgentAuthoredAfterAbstention
                ? "Package this agent-authored estimate with clear AI-abstention and human-authorship provenance. Approval remains with the senior adjuster."
                : "Package this AI draft plus agent adjustments to the senior adjuster. Approval remains with the senior adjuster."}
            </p>
            <button
              type="button"
              disabled={handoffSubmitted}
              onClick={submitHandoff}
              className="mt-3 w-full rounded-md bg-atlas px-4 py-2 text-sm font-semibold text-white hover:bg-atlas/90 disabled:bg-slate-300"
            >
              {handoffSubmitted ? "Submitted" : "Submit for senior adjuster approval"}
            </button>
            <div className="mt-3 text-xs">
              <Link to="/review" className="text-slate-600 underline hover:text-slate-900">
                Back to review
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white">
      <div className="border-b border-slate-100 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
        {title}
      </div>
      <div className="p-4">{children}</div>
    </div>
  );
}

function Total({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
      <div className="text-[10px] uppercase tracking-wide text-slate-500">{label}</div>
      <div
        className={cn(
          "text-lg font-mono tabular-nums",
          strong ? "font-semibold text-slate-900" : "text-slate-800",
        )}
      >
        {formatEUR(value)}
      </div>
    </div>
  );
}

function ChangedRow({ line, decision }: { line: LineItem; decision: LineDecision }) {
  if (decision.state === "edited") {
    return (
      <li className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
        <div className="flex items-center justify-between">
          <div className="font-medium text-amber-900">{line.operation}</div>
          <span className="rounded bg-white px-1.5 py-0.5 text-[10px] ring-1 ring-amber-200">
            Edited · {decision.reason}
          </span>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <div className="rounded bg-white p-2 ring-1 ring-amber-100">
            <div className="text-[10px] uppercase text-slate-500">Before</div>
            <div>Parts: {formatEUR(decision.before.parts_cost)}</div>
            <div>Hours: {decision.before.labor_hours.toFixed(1)}</div>
            <div>Rate: {formatEUR(decision.before.labor_rate)}</div>
            <div className="font-semibold">Total: {formatEUR(decision.before.line_total)}</div>
          </div>
          <div className="rounded bg-white p-2 ring-1 ring-amber-100">
            <div className="text-[10px] uppercase text-slate-500">After</div>
            <div>Parts: {formatEUR(line.parts_cost)}</div>
            <div>Hours: {line.labor_hours.toFixed(1)}</div>
            <div>Rate: {formatEUR(line.labor_rate)}</div>
            <div className="font-semibold">Total: {formatEUR(line.line_total)}</div>
          </div>
        </div>
        {decision.note && <div className="mt-2 italic">Note: {decision.note}</div>}
      </li>
    );
  }
  if (decision.state === "rejected") {
    return (
      <li className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-900">
        <div className="flex items-center justify-between">
          <div className="font-medium">{line.operation}</div>
          <span className="rounded bg-white px-1.5 py-0.5 text-[10px] ring-1 ring-red-200">
            Rejected · {decision.reason}
          </span>
        </div>
        <div className="mt-1">Original total: {formatEUR(line.line_total)}</div>
        {decision.note && <div className="mt-1 italic">Note: {decision.note}</div>}
      </li>
    );
  }
  return null;
}

function SourceBadge({
  source,
}: {
  source: "AI draft" | "AI edited" | "Agent added" | "Agent authored";
}) {
  const cls =
    source === "AI draft"
      ? "bg-slate-100 text-slate-700 ring-slate-200"
      : source === "AI edited"
        ? "bg-amber-50 text-amber-800 ring-amber-200"
        : "bg-atlas/10 text-atlas ring-atlas/30";
  return (
    <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-medium ring-1", cls)}>
      {source}
    </span>
  );
}

function Reconcile({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
      <div className="text-[10px] uppercase tracking-wide text-slate-500">{label}</div>
      <div
        className={cn(
          "text-sm font-mono tabular-nums",
          strong ? "font-semibold text-slate-900" : "text-slate-800",
        )}
      >
        {value}
      </div>
    </div>
  );
}

function AddedRow({ line, label }: { line: AgentLine; label: "Agent added" | "Agent authored" }) {
  return (
    <li className="rounded-md border border-atlas/40 bg-atlas/10 p-3 text-xs text-atlas">
      <div className="flex items-center justify-between">
        <div className="font-medium">{line.operation}</div>
        <span className="rounded bg-white px-1.5 py-0.5 text-[10px] ring-1 ring-atlas/30">
          {label} · {line.addition_reason}
        </span>
      </div>
      <div className="mt-1">Part: {line.part}</div>
      <div>
        Parts: {formatEUR(line.parts_cost)} · Hours: {line.labor_hours.toFixed(1)} · Rate:{" "}
        {formatEUR(line.labor_rate)}
      </div>
      <div className="font-semibold">Total: {formatEUR(line.line_total)}</div>
      {line.note && <div className="mt-1 italic">Note: {line.note}</div>}
    </li>
  );
}
