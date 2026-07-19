import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { SCENARIOS, useAssessment, type ScenarioId } from "@/context/AssessmentContext";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  component: InitiatePage,
});

const SCENARIO_ORDER: ScenarioId[] = ["A", "B", "C"];

const SCENARIO_HINTS: Record<ScenarioId, string> = {
  A: "Two visible panel finishes on a clean front view. Expected route: Review-ready.",
  B: "Rear-left quarter-panel damage with an uncertain tail-lamp finding. Expected route: Verify.",
  C: "Left-side impact with obstructed view. Expected route: Unable to assess.",
};

function InitiatePage() {
  const { selectScenario, scenarioId } = useAssessment();
  const navigate = useNavigate();
  const [selected, setSelected] = useState<ScenarioId | null>(scenarioId);

  function start() {
    if (!selected) return;
    selectScenario(selected);
    navigate({ to: "/evidence" });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">Initiate assessment</h1>
        <p className="mt-1 text-sm text-slate-600">
          Select an existing claim to run an AI-assisted damage assessment. In production, eligible
          claims load from the insurer's claims system.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {SCENARIO_ORDER.map((id) => {
          const s = SCENARIOS[id];
          const isSelected = selected === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setSelected(id)}
              aria-pressed={isSelected}
              className={cn(
                "group rounded-lg border bg-white p-4 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-atlas",
                isSelected
                  ? "border-atlas ring-1 ring-atlas"
                  : "border-slate-200 hover:border-slate-300",
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Claim
                </span>
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[11px] font-medium",
                    isSelected ? "bg-evergreen text-white" : "bg-slate-100 text-slate-600",
                  )}
                >
                  Scenario {id}
                </span>
              </div>
              <div className="mt-2 text-base font-semibold text-slate-900">{s.claim.claim_id}</div>
              <div className="mt-1 text-sm text-slate-700">{s.claim.vehicle}</div>
              <dl className="mt-3 space-y-1 text-xs text-slate-600">
                <div className="flex justify-between">
                  <dt>VIN (last 4)</dt>
                  <dd className="font-mono text-slate-800">{s.claim.vin_last4}</dd>
                </div>
                <div className="flex justify-between">
                  <dt>Market</dt>
                  <dd className="text-slate-800">{s.claim.market}</dd>
                </div>
              </dl>
              <p className="mt-3 text-xs text-slate-500">{SCENARIO_HINTS[id]}</p>
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={start}
          disabled={!selected}
          className="rounded-md bg-atlas px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-atlas/90 disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          Start assessment
        </button>
        <span className="text-xs text-slate-500">
          Selecting a claim writes an audit event and advances to Evidence.
        </span>
      </div>
    </div>
  );
}
