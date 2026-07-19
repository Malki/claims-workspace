import { createFileRoute, useNavigate, Navigate } from "@tanstack/react-router";
import { useState } from "react";
import {
  ADDITION_REASONS,
  REASON_CODES,
  formatEUR,
  useAssessment,
  type AdditionReason,
  type AgentLine,
  type Finding,
  type LineDecision,
  type LineItem,
  type ReasonCode,
} from "@/context/AssessmentContext";
import { RouteBanner } from "@/components/assessment/RouteBanner";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/review")({
  component: ReviewPage,
});

const TIER_STYLES = {
  high: "bg-evergreen/10 text-evergreen ring-evergreen/30",
  medium: "bg-amber-50 text-amber-800 ring-amber-200",
  low: "bg-red-50 text-red-800 ring-red-200",
} as const;

function ReviewPage() {
  const {
    scenario,
    scenarioId,
    usingSampleEvidence,
    uploaded,
    lineItems,
    decisions,
    agentLines,
    audit,
    setDecision,
    editLine,
    addAgentLine,
    removeAgentLine,
    logEvent,
  } = useAssessment();
  const navigate = useNavigate();

  const [selectedFinding, setSelectedFinding] = useState<string | null>(null);
  const [editingLine, setEditingLine] = useState<string | null>(null);
  const [rejectingLine, setRejectingLine] = useState<string | null>(null);
  const [addingLine, setAddingLine] = useState(false);
  const [showPhotoRequest, setShowPhotoRequest] = useState(false);

  if (!scenarioId || !scenario) return <Navigate to="/" />;
  const sc = scenario;
  const isUnable = sc.route === "unable_to_assess";
  const photoRequestSent = audit.some((event) => event.type === "additional_photos_requested");
  const photoRequestMessage =
    sc.input_quality.photo_request_message ??
    "Please provide one wide-angle photo of the affected side and clear close-ups of each damaged area.";

  const primaryImage =
    !usingSampleEvidence && uploaded[0]
      ? { src: uploaded[0].dataUrl, isCustom: true, label: uploaded[0].name }
      : { src: sc.evidence[0].sample_src, isCustom: false, label: sc.evidence[0].label };

  const runningTotal =
    lineItems.reduce((acc, l) => {
      const d = decisions[l.id];
      if (d?.state === "rejected") return acc;
      return acc + l.line_total;
    }, 0) + agentLines.reduce((a, l) => a + l.line_total, 0);
  const draftTotal = sc.line_items.reduce((a, l) => a + l.line_total, 0);

  const findingById = (id: string) => sc.findings.find((f) => f.id === id);

  const allResolved = lineItems.every((l) => decisions[l.id]?.state !== "pending");
  const mediumOrLowPending = lineItems.some((l) => {
    const f = findingById(l.finding_id);
    return (
      (f?.confidence_tier === "medium" || f?.confidence_tier === "low") &&
      decisions[l.id]?.state === "pending"
    );
  });
  const canContinue = isUnable ? agentLines.length > 0 : lineItems.length > 0 && allResolved;

  function acceptAllHigh() {
    let count = 0;
    lineItems.forEach((l) => {
      const f = findingById(l.finding_id);
      if (f?.confidence_tier === "high" && decisions[l.id]?.state === "pending") {
        setDecision(l.id, { state: "accepted" });
        logEvent("line_accepted", `Line "${l.operation}" accepted (bulk high-confidence).`, {
          line_id: l.id,
        });
        count++;
      }
    });
    if (count > 0)
      logEvent("bulk_accept_high", `Accepted ${count} high-confidence line item(s) in bulk.`);
  }

  function acceptOne(l: LineItem) {
    setDecision(l.id, { state: "accepted" });
    logEvent("line_accepted", `Line "${l.operation}" accepted.`, { line_id: l.id });
  }

  function sendPhotoRequest() {
    logEvent(
      "additional_photos_requested",
      `Additional photo request sent: ${photoRequestMessage}`,
      { message: photoRequestMessage, source: "review" },
    );
    setShowPhotoRequest(false);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">Assessment review</h1>
        <div className="text-xs text-slate-500">
          Model: <span className="font-mono">{sc.model_version}</span> · {sc.findings.length}{" "}
          {isUnable ? "unconfirmed observation(s)" : "finding(s)"}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        {/* Left panel — evidence */}
        <section className="lg:col-span-3 space-y-3">
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <div className="mb-2 flex items-center justify-between">
              <div className="text-sm font-semibold text-slate-800">
                Evidence · {primaryImage.label}
              </div>
              {primaryImage.isCustom && (
                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200">
                  Simulated assessment overlay
                </span>
              )}
            </div>
            <div className="relative overflow-hidden rounded-md bg-slate-100">
              <img src={primaryImage.src} alt={primaryImage.label} className="block w-full" />
              {sc.findings.map((f) => {
                const active = selectedFinding === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setSelectedFinding(f.id)}
                    aria-label={`${isUnable ? "Unconfirmed observation" : "Finding"}: ${f.part}`}
                    className={cn(
                      "absolute border-2 text-[10px] font-semibold uppercase tracking-wide focus:outline-none",
                      active
                        ? "border-atlas ring-2 ring-evergreen/40"
                        : f.confidence_tier === "high"
                          ? "border-evergreen/60"
                          : f.confidence_tier === "medium"
                            ? "border-amber-500"
                            : "border-red-500",
                    )}
                    style={{
                      left: `${f.evidence_region.x * 100}%`,
                      top: `${f.evidence_region.y * 100}%`,
                      width: `${f.evidence_region.w * 100}%`,
                      height: `${f.evidence_region.h * 100}%`,
                      backgroundColor: active ? "rgba(20,184,166,0.12)" : "transparent",
                    }}
                  >
                    <span
                      className={cn(
                        "absolute -top-5 left-0 rounded px-1 py-0.5 text-white",
                        f.confidence_tier === "high"
                          ? "bg-evergreen"
                          : f.confidence_tier === "medium"
                            ? "bg-amber-600"
                            : "bg-red-600",
                      )}
                    >
                      {f.part}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Percentage-based overlays highlight the region each{" "}
              {isUnable ? "unconfirmed observation" : "finding"} cites. Click a box or card to link
              them.
            </p>
          </div>
        </section>

        {/* Right panel */}
        <section className="lg:col-span-2 space-y-3">
          <RouteBanner scenario={sc} />

          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-[11px] text-slate-600">
            <div className="font-semibold uppercase tracking-wide text-slate-500">
              Assessment basis
            </div>
            <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5">
              <dt className="text-slate-500">{isUnable ? "AI assessment:" : "Damage findings:"}</dt>
              <dd className="text-slate-800">{sc.model_version}</dd>
              {isUnable ? (
                <>
                  <dt className="text-slate-500">Estimate:</dt>
                  <dd className="text-slate-800">Not produced; repair pricing was not applied.</dd>
                </>
              ) : (
                <>
                  <dt className="text-slate-500">Repair pricing:</dt>
                  <dd className="text-slate-800">
                    {sc.pricing_source.name} {sc.pricing_source.version}
                  </dd>
                  <dt className="text-slate-500">Market:</dt>
                  <dd className="text-slate-800">{sc.pricing_source.market}</dd>
                </>
              )}
            </dl>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-100 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              {isUnable ? "AI observations — not confirmed" : "Findings"}
            </div>
            <ul className="divide-y divide-slate-100">
              {sc.findings.map((f) => (
                <FindingCard
                  key={f.id}
                  f={f}
                  selected={selectedFinding === f.id}
                  onSelect={() => setSelectedFinding(f.id === selectedFinding ? null : f.id)}
                />
              ))}
            </ul>
          </div>

          {isUnable ? (
            <>
              <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900">
                <div className="font-semibold">The AI abstained. No AI estimate was produced.</div>
                <p className="mt-1 text-xs">
                  The submitted photos do not support a reliable AI assessment of possible
                  structural involvement. This limits what the model contributes; it does not
                  restrict the claims agent from creating a human-authored estimate.
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white">
                <div className="border-b border-slate-100 px-4 py-2">
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Agent-authored estimate
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    Add only items supported by your assessment or other available evidence. The
                    AI's limitations remain visible here for your review; submitted lines are
                    clearly labeled as agent-authored in the approval package.
                  </p>
                </div>
                {agentLines.length > 0 ? (
                  <ul className="divide-y divide-slate-100">
                    {agentLines.map((line) => (
                      <AgentLineCard
                        key={line.id}
                        line={line}
                        linkedFinding={
                          line.finding_id ? findingById(line.finding_id)?.part : undefined
                        }
                        label="Agent authored"
                        unlinkedLabel="Human-authored item"
                        onRemove={() => removeAgentLine(line.id)}
                      />
                    ))}
                  </ul>
                ) : (
                  <p className="px-4 py-3 text-xs text-slate-500">
                    No human-authored estimate lines have been added.
                  </p>
                )}
                <div className="border-t border-slate-100 px-4 py-2">
                  {addingLine ? (
                    <AddLineForm
                      rate={62}
                      findings={sc.findings}
                      title="Add human-authored estimate line"
                      description="Enter an item supported by your own assessment or other available evidence. It will carry no AI confidence score."
                      defaultReason="Human assessment after AI abstention"
                      reasonOptions={["Human assessment after AI abstention", "Other"]}
                      showFindingLink={false}
                      onCancel={() => setAddingLine(false)}
                      onSave={(input) => {
                        addAgentLine(input);
                        setAddingLine(false);
                      }}
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAddingLine(true)}
                      className="rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-800 hover:bg-slate-50"
                    >
                      + Add human-authored line item
                    </button>
                  )}
                </div>
                <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3">
                  <div className="text-xs text-slate-500">
                    AI draft total: <span className="font-mono tabular-nums">€0.00</span>
                  </div>
                  <div className="text-sm font-semibold text-slate-900">
                    Agent-authored total:{" "}
                    <span className="font-mono tabular-nums">
                      {formatEUR(agentLines.reduce((sum, line) => sum + line.line_total, 0))}
                    </span>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-lg border border-slate-200 bg-white">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2">
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Draft estimate
                </div>
                <button
                  type="button"
                  onClick={acceptAllHigh}
                  className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Accept all high-confidence lines
                </button>
              </div>
              <ul className="divide-y divide-slate-100">
                {lineItems.map((l) => {
                  const f = findingById(l.finding_id);
                  const d = decisions[l.id] ?? { state: "pending" };
                  const isEditing = editingLine === l.id;
                  const isRejecting = rejectingLine === l.id;
                  return (
                    <li key={l.id} className="px-4 py-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-medium text-slate-900">{l.operation}</div>
                          <div className="text-xs text-slate-500">Linked to: {f?.part}</div>
                        </div>
                        <DecisionBadge d={d} />
                      </div>
                      <div className="mt-2 grid grid-cols-4 gap-2 text-xs text-slate-700">
                        <Metric label="Parts" value={formatEUR(l.parts_cost)} />
                        <Metric label="Labour hrs" value={l.labor_hours.toFixed(1)} />
                        <Metric label="Rate" value={formatEUR(l.labor_rate)} />
                        <Metric label="Total" value={formatEUR(l.line_total)} strong />
                      </div>
                      {d.state !== "rejected" && !isEditing && !isRejecting && (
                        <div className="mt-3 flex gap-2">
                          <button
                            type="button"
                            onClick={() => acceptOne(l)}
                            disabled={d.state === "accepted"}
                            className="rounded-md bg-atlas px-3 py-1 text-xs font-semibold text-white hover:bg-atlas/90 disabled:opacity-50"
                          >
                            {d.state === "accepted" ? "Accepted" : "Accept"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingLine(l.id)}
                            className="rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-800 hover:bg-slate-50"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setRejectingLine(l.id)}
                            className="rounded-md border border-red-300 bg-white px-3 py-1 text-xs font-medium text-red-800 hover:bg-red-50"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                      {isEditing && (
                        <EditForm
                          line={l}
                          onCancel={() => setEditingLine(null)}
                          onSave={(patch, reason, note) => {
                            editLine(l.id, patch, reason, note);
                            setEditingLine(null);
                          }}
                        />
                      )}
                      {isRejecting && (
                        <ReasonForm
                          title="Reject line"
                          onCancel={() => setRejectingLine(null)}
                          onSave={(reason, note) => {
                            setDecision(l.id, { state: "rejected", reason, note });
                            logEvent(
                              "line_rejected",
                              `Line "${l.operation}" rejected (${reason}).`,
                              { line_id: l.id, reason, note },
                            );
                            setRejectingLine(null);
                          }}
                        />
                      )}
                    </li>
                  );
                })}
                {agentLines.map((line) => (
                  <AgentLineCard
                    key={line.id}
                    line={line}
                    linkedFinding={line.finding_id ? findingById(line.finding_id)?.part : undefined}
                    label="Agent added"
                    onRemove={() => removeAgentLine(line.id)}
                  />
                ))}
              </ul>
              <div className="border-t border-slate-100 px-4 py-2">
                {addingLine ? (
                  <AddLineForm
                    rate={lineItems[0]?.labor_rate ?? 62}
                    findings={sc.findings}
                    onCancel={() => setAddingLine(false)}
                    onSave={(input) => {
                      addAgentLine(input);
                      setAddingLine(false);
                    }}
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setAddingLine(true)}
                    className="rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-800 hover:bg-slate-50"
                  >
                    + Add missing damage or operation
                  </button>
                )}
              </div>
              <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3">
                <div className="text-xs text-slate-500">
                  AI draft total:{" "}
                  <span className="font-mono tabular-nums">{formatEUR(draftTotal)}</span>
                </div>
                <div className="text-sm font-semibold text-slate-900">
                  Running total:{" "}
                  <span className="font-mono tabular-nums">{formatEUR(runningTotal)}</span>
                </div>
              </div>
            </div>
          )}

          {sc.route === "verify" && mediumOrLowPending && (
            <p className="rounded-md bg-amber-50 p-2 text-xs text-amber-900 ring-1 ring-amber-200">
              Verify route: every medium- or low-confidence line must be reviewed individually. Bulk
              acceptance is not allowed for uncertain lines.
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!canContinue}
              onClick={() => navigate({ to: "/handoff" })}
              className="rounded-md bg-atlas px-4 py-2 text-sm font-semibold text-white hover:bg-atlas/90 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              Continue to senior adjuster handoff
            </button>
            <button
              type="button"
              disabled={photoRequestSent}
              onClick={() => setShowPhotoRequest(true)}
              className={cn(
                "rounded-md px-3 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-white",
                isUnable
                  ? "bg-atlas text-white hover:bg-atlas/90"
                  : "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50",
              )}
            >
              {photoRequestSent
                ? "Photo request sent"
                : isUnable
                  ? "Request required photos"
                  : "Request additional photos"}
            </button>
          </div>
          {showPhotoRequest && (
            <div className="rounded-md border border-slate-200 bg-white p-3 text-xs text-slate-700">
              <div className="font-semibold text-slate-900">Message to policyholder</div>
              <p className="mt-1">{photoRequestMessage}</p>
              <div className="mt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowPhotoRequest(false)}
                  className="rounded-md border border-slate-300 bg-white px-3 py-1 font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={sendPhotoRequest}
                  className="rounded-md bg-atlas px-3 py-1 font-semibold text-white hover:bg-atlas/90"
                >
                  Send request
                </button>
              </div>
            </div>
          )}
          {photoRequestSent && isUnable && !showPhotoRequest && (
            <p
              className="rounded-md bg-evergreen/10 p-2 text-xs text-evergreen ring-1 ring-evergreen/30"
              role="status"
            >
              Photo request sent. You may wait for new evidence or continue with an agent-authored
              estimate based on information available to you.
            </p>
          )}
          {!isUnable && !canContinue && lineItems.length > 0 && (
            <p className="text-xs text-slate-500">
              Continue is disabled until every line item is resolved.
            </p>
          )}
          {isUnable && !canContinue && (
            <p className="text-xs text-slate-500">
              Add at least one human-authored line item before continuing to handoff.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

function AgentLineCard({
  line,
  linkedFinding,
  label,
  unlinkedLabel = "New finding",
  onRemove,
}: {
  line: AgentLine;
  linkedFinding?: string;
  label: "Agent added" | "Agent authored";
  unlinkedLabel?: string;
  onRemove: () => void;
}) {
  return (
    <li className="bg-atlas/5 px-4 py-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-sm font-medium text-slate-900">{line.operation}</div>
          <div className="text-xs text-slate-500">
            {label} · {line.part} · {line.addition_reason}
            {linkedFinding ? ` · Linked to ${linkedFinding}` : ` · ${unlinkedLabel}`}
          </div>
        </div>
        <span className="rounded-full bg-atlas/10 px-2 py-0.5 text-[11px] font-medium text-atlas ring-1 ring-atlas/30">
          {label}
        </span>
      </div>
      <div className="mt-2 grid grid-cols-4 gap-2 text-xs text-slate-700">
        <Metric label="Parts" value={formatEUR(line.parts_cost)} />
        <Metric label="Labour hrs" value={line.labor_hours.toFixed(1)} />
        <Metric label="Rate" value={formatEUR(line.labor_rate)} />
        <Metric label="Total" value={formatEUR(line.line_total)} strong />
      </div>
      <div className="mt-2 flex justify-end">
        <button
          type="button"
          onClick={onRemove}
          className="rounded-md border border-red-300 bg-white px-3 py-1 text-xs font-medium text-red-800 hover:bg-red-50"
        >
          Remove
        </button>
      </div>
    </li>
  );
}

function FindingCard({
  f,
  selected,
  onSelect,
}: {
  f: Finding;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onSelect}
        className={cn(
          "block w-full px-4 py-3 text-left transition hover:bg-slate-50 focus:outline-none focus-visible:bg-slate-50",
          selected && "bg-slate-50",
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-sm font-medium text-slate-900">
              {f.part} · <span className="font-normal text-slate-600">{f.damage_type}</span>
            </div>
            <div className="text-xs text-slate-500">Severity: {f.severity}</div>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[11px] font-medium ring-1",
                TIER_STYLES[f.confidence_tier],
              )}
              title="Mock calibrated confidence — not payout accuracy."
            >
              {f.confidence_tier}
            </span>
            <span
              className="text-xs font-mono text-slate-700"
              title="Mock calibrated confidence — not payout accuracy."
            >
              {(f.confidence * 100).toFixed(0)}%
            </span>
          </div>
        </div>
        {selected && (
          <div className="mt-3 space-y-2 text-xs text-slate-700">
            <div>
              <div className="font-semibold text-slate-800">Why this confidence</div>
              <ul className="mt-1 list-disc pl-4">
                {f.confidence_reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </div>
            {f.unknowns.length > 0 && (
              <div className="rounded-md bg-amber-50 p-2 ring-1 ring-amber-200">
                <div className="font-semibold text-amber-900">What the AI could not establish</div>
                <ul className="mt-1 list-disc pl-4 text-amber-900">
                  {f.unknowns.map((u) => (
                    <li key={u.id}>
                      <span className="font-medium">{u.subject}:</span> {u.description}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </button>
    </li>
  );
}

function DecisionBadge({ d }: { d: LineDecision }) {
  const map: Record<LineDecision["state"], { label: string; cls: string }> = {
    pending: { label: "Pending", cls: "bg-slate-100 text-slate-700" },
    accepted: { label: "Accepted", cls: "bg-evergreen/10 text-evergreen ring-1 ring-evergreen/30" },
    edited: { label: "Edited", cls: "bg-amber-50 text-amber-800 ring-1 ring-amber-200" },
    rejected: { label: "Rejected", cls: "bg-red-50 text-red-800 ring-1 ring-red-200" },
  };
  const cfg = map[d.state];
  return (
    <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", cfg.cls)}>
      {cfg.label}
    </span>
  );
}

function Metric({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1">
      <div className="text-[10px] uppercase tracking-wide text-slate-500">{label}</div>
      <div
        className={cn(
          "font-mono tabular-nums text-xs",
          strong ? "font-semibold text-slate-900" : "text-slate-800",
        )}
      >
        {value}
      </div>
    </div>
  );
}

function EditForm({
  line,
  onSave,
  onCancel,
}: {
  line: LineItem;
  onSave: (
    patch: Partial<Pick<LineItem, "parts_cost" | "labor_hours" | "labor_rate">>,
    reason: ReasonCode,
    note?: string,
  ) => void;
  onCancel: () => void;
}) {
  const [parts, setParts] = useState(String(line.parts_cost));
  const [hours, setHours] = useState(String(line.labor_hours));
  const [rate, setRate] = useState(String(line.labor_rate));
  const [reason, setReason] = useState<ReasonCode>("Pricing incorrect");
  const [note, setNote] = useState("");

  const partsN = Number(parts) || 0;
  const hoursN = Number(hours) || 0;
  const rateN = Number(rate) || 0;
  const newTotal = Math.round((partsN + hoursN * rateN) * 100) / 100;
  const canSave = reason !== "Other" || note.trim().length > 0;

  return (
    <div className="mt-3 rounded-md border border-slate-200 bg-slate-50 p-3">
      <div className="grid grid-cols-3 gap-2">
        <NumField label="Parts (EUR)" value={parts} onChange={setParts} />
        <NumField label="Labour hours" value={hours} onChange={setHours} />
        <NumField label="Labour rate" value={rate} onChange={setRate} />
      </div>
      <div className="mt-2 text-xs text-slate-700">
        New line total:{" "}
        <span className="font-mono tabular-nums font-semibold">{formatEUR(newTotal)}</span>
      </div>
      <ReasonPicker reason={reason} note={note} setReason={setReason} setNote={setNote} />
      <div className="mt-3 flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-800"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={!canSave}
          onClick={() =>
            onSave(
              { parts_cost: partsN, labor_hours: hoursN, labor_rate: rateN },
              reason,
              note.trim() || undefined,
            )
          }
          className="rounded-md bg-atlas px-3 py-1 text-xs font-semibold text-white hover:bg-atlas/90 disabled:bg-slate-300"
        >
          Save changes
        </button>
      </div>
    </div>
  );
}

function ReasonForm({
  title,
  onSave,
  onCancel,
}: {
  title: string;
  onSave: (reason: ReasonCode, note?: string) => void;
  onCancel: () => void;
}) {
  const [reason, setReason] = useState<ReasonCode>("Not accident-related");
  const [note, setNote] = useState("");
  const canSave = reason !== "Other" || note.trim().length > 0;
  return (
    <div className="mt-3 rounded-md border border-red-200 bg-red-50 p-3">
      <div className="text-xs font-semibold text-red-900">{title}</div>
      <ReasonPicker reason={reason} note={note} setReason={setReason} setNote={setNote} />
      <div className="mt-3 flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-800"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={!canSave}
          onClick={() => onSave(reason, note.trim() || undefined)}
          className="rounded-md bg-red-700 px-3 py-1 text-xs font-semibold text-white hover:bg-red-800 disabled:bg-red-300"
        >
          Confirm reject
        </button>
      </div>
    </div>
  );
}

function ReasonPicker({
  reason,
  note,
  setReason,
  setNote,
}: {
  reason: ReasonCode;
  note: string;
  setReason: (r: ReasonCode) => void;
  setNote: (s: string) => void;
}) {
  return (
    <div className="mt-2 space-y-2">
      <label className="block text-xs font-medium text-slate-700">
        Reason code
        <select
          value={reason}
          onChange={(e) => setReason(e.target.value as ReasonCode)}
          className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800"
        >
          {REASON_CODES.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-xs font-medium text-slate-700">
        Note {reason === "Other" ? <span className="text-red-700">(required)</span> : "(optional)"}
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
          className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800"
        />
      </label>
    </div>
  );
}

function NumField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block text-xs font-medium text-slate-700">
      {label}
      <input
        type="number"
        step="0.01"
        min="0"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800"
      />
    </label>
  );
}

function AddLineForm({
  rate,
  findings,
  title = "Add missing damage or operation",
  description = "Use this when the AI omitted visible damage or a required repair operation. Agent-added lines carry no AI confidence score.",
  defaultReason = "AI omitted visible damage",
  reasonOptions = ADDITION_REASONS,
  showFindingLink = true,
  onSave,
  onCancel,
}: {
  rate: number;
  findings: Finding[];
  title?: string;
  description?: string;
  defaultReason?: AdditionReason;
  reasonOptions?: AdditionReason[];
  showFindingLink?: boolean;
  onSave: (input: Omit<AgentLine, "id" | "line_total">) => void;
  onCancel: () => void;
}) {
  const [part, setPart] = useState("");
  const [findingId, setFindingId] = useState("");
  const [operation, setOperation] = useState("");
  const [parts, setParts] = useState("0");
  const [hours, setHours] = useState("0");
  const [rateStr, setRateStr] = useState(String(rate));
  const [reason, setReason] = useState<AdditionReason>(defaultReason);
  const [note, setNote] = useState("");

  const partsN = Number(parts) || 0;
  const hoursN = Number(hours) || 0;
  const rateN = Number(rateStr) || 0;
  const newTotal = Math.round((partsN + hoursN * rateN) * 100) / 100;
  const canSave =
    part.trim().length > 0 &&
    operation.trim().length > 0 &&
    (reason !== "Other" || note.trim().length > 0);

  return (
    <div className="rounded-md border border-atlas/40 bg-atlas/10 p-3">
      <div className="text-xs font-semibold text-atlas">{title}</div>
      <p className="mt-1 text-xs text-slate-600">{description}</p>
      {showFindingLink && (
        <label className="mt-2 block text-xs font-medium text-slate-700">
          Related AI finding (optional)
          <select
            value={findingId}
            onChange={(e) => {
              const nextId = e.target.value;
              setFindingId(nextId);
              const linkedFinding = findings.find((f) => f.id === nextId);
              if (linkedFinding && !part.trim()) setPart(linkedFinding.part);
            }}
            className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800"
          >
            <option value="">None — new damage finding</option>
            {findings.map((finding) => (
              <option key={finding.id} value={finding.id}>
                {finding.part} — {finding.damage_type}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="mt-2 grid grid-cols-2 gap-2">
        <label className="block text-xs font-medium text-slate-700">
          Part / area
          <input
            type="text"
            value={part}
            onChange={(e) => setPart(e.target.value)}
            className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800"
          />
        </label>
        <label className="block text-xs font-medium text-slate-700">
          Repair operation
          <input
            type="text"
            value={operation}
            onChange={(e) => setOperation(e.target.value)}
            className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800"
          />
        </label>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-2">
        <NumField label="Parts (EUR)" value={parts} onChange={setParts} />
        <NumField label="Labour hours" value={hours} onChange={setHours} />
        <NumField label="Labour rate" value={rateStr} onChange={setRateStr} />
      </div>
      <div className="mt-2 text-xs text-slate-700">
        Line total:{" "}
        <span className="font-mono tabular-nums font-semibold">{formatEUR(newTotal)}</span>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <label className="block text-xs font-medium text-slate-700">
          Addition reason
          <select
            value={reason}
            onChange={(e) => setReason(e.target.value as AdditionReason)}
            className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800"
          >
            {reasonOptions.map((additionReason) => (
              <option key={additionReason} value={additionReason}>
                {additionReason}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-xs font-medium text-slate-700">
          Note{" "}
          {reason === "Other" ? <span className="text-red-700">(required)</span> : "(optional)"}
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800"
          />
        </label>
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-800"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={!canSave}
          onClick={() =>
            onSave({
              finding_id: findingId || null,
              part: part.trim(),
              operation: operation.trim(),
              parts_cost: partsN,
              labor_hours: hoursN,
              labor_rate: rateN,
              addition_reason: reason,
              note: note.trim() || undefined,
            })
          }
          className="rounded-md bg-atlas px-3 py-1 text-xs font-semibold text-white hover:bg-atlas/90 disabled:bg-slate-300"
        >
          Add line
        </button>
      </div>
    </div>
  );
}
