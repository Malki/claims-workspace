import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

import scenarioA from "@/mocks/scenario-a.json";
import scenarioB from "@/mocks/scenario-b.json";
import scenarioC from "@/mocks/scenario-c.json";

export type ScenarioId = "A" | "B" | "C";

export type Region = { x: number; y: number; w: number; h: number };

export type Unknown = {
  id: string;
  subject: string;
  description: string;
};

export type Finding = {
  id: string;
  image_id: string;
  part: string;
  damage_type: string;
  severity: string;
  confidence: number;
  confidence_tier: "high" | "medium" | "low";
  confidence_reasons: string[];
  evidence_region: Region;
  unknowns: Unknown[];
};

export type LineItem = {
  id: string;
  finding_id: string;
  operation: string;
  parts_cost: number;
  labor_hours: number;
  labor_rate: number;
  line_total: number;
};

export type EvidenceItem = {
  id: string;
  sample_src: string;
  label: string;
  quality_status: "pass" | "insufficient";
  issues: string[];
};

export type Scenario = {
  scenario_id: string;
  currency: string;
  claim: {
    claim_id: string;
    vehicle: string;
    vin_last4: string;
    market: string;
  };
  evidence: EvidenceItem[];
  input_quality: {
    status: "pass" | "insufficient";
    issues: string[];
    photo_request_message: string | null;
  };
  findings: Finding[];
  line_items: LineItem[];
  route: "review-ready" | "verify" | "unable_to_assess";
  route_reason: string;
  model_version: string;
  pricing_source: {
    name: string;
    version: string;
    market: string;
    effective_date: string;
  };
};

export const SCENARIOS: Record<ScenarioId, Scenario> = {
  A: scenarioA as Scenario,
  B: scenarioB as Scenario,
  C: scenarioC as Scenario,
};

export type ReasonCode =
  | "Incorrect part"
  | "Severity overstated"
  | "Severity understated"
  | "Not accident-related"
  | "Pricing incorrect"
  | "Other";

export const REASON_CODES: ReasonCode[] = [
  "Incorrect part",
  "Severity overstated",
  "Severity understated",
  "Not accident-related",
  "Pricing incorrect",
  "Other",
];

export type AdditionReason =
  | "AI omitted visible damage"
  | "Additional repair operation required"
  | "Human assessment after AI abstention"
  | "Other";

export const ADDITION_REASONS: AdditionReason[] = [
  "AI omitted visible damage",
  "Additional repair operation required",
  "Human assessment after AI abstention",
  "Other",
];

export type LineDecision =
  | { state: "pending" }
  | { state: "accepted" }
  | {
      state: "edited";
      before: Pick<LineItem, "parts_cost" | "labor_hours" | "labor_rate" | "line_total">;
      reason: ReasonCode;
      note?: string;
    }
  | { state: "rejected"; reason: ReasonCode; note?: string };

export type UploadedPhoto = {
  id: string;
  name: string;
  dataUrl: string;
  size: number;
};

export type AgentLine = {
  id: string;
  finding_id: string | null;
  part: string;
  operation: string;
  parts_cost: number;
  labor_hours: number;
  labor_rate: number;
  line_total: number;
  addition_reason: AdditionReason;
  note?: string;
};

export type AuditEvent = {
  id: string;
  timestamp: string;
  type: string;
  description: string;
  metadata?: Record<string, unknown>;
};

type Ctx = {
  scenarioId: ScenarioId | null;
  scenario: Scenario | null;
  usingSampleEvidence: boolean;
  uploaded: UploadedPhoto[];
  lineItems: LineItem[];
  decisions: Record<string, LineDecision>;
  agentLines: AgentLine[];
  audit: AuditEvent[];
  handoffSubmitted: boolean;
  selectScenario: (id: ScenarioId) => void;
  resetAll: () => void;
  logEvent: (type: string, description: string, metadata?: Record<string, unknown>) => void;
  useSampleEvidence: () => void;
  addUploaded: (photos: UploadedPhoto[]) => void;
  removeUploaded: (id: string) => void;
  setDecision: (lineId: string, d: LineDecision) => void;
  editLine: (
    lineId: string,
    patch: Partial<Pick<LineItem, "parts_cost" | "labor_hours" | "labor_rate">>,
    reason: ReasonCode,
    note?: string,
  ) => void;
  addAgentLine: (input: Omit<AgentLine, "id" | "line_total">) => void;
  removeAgentLine: (id: string) => void;
  submitHandoff: () => void;
};

const AssessmentCtx = createContext<Ctx | null>(null);

function nowIso() {
  return new Date().toISOString();
}
function rid() {
  return Math.random().toString(36).slice(2, 10);
}

export function AssessmentProvider({ children }: { children: ReactNode }) {
  const [scenarioId, setScenarioId] = useState<ScenarioId | null>(null);
  const [usingSampleEvidence, setUsingSample] = useState(false);
  const [uploaded, setUploaded] = useState<UploadedPhoto[]>([]);
  const [lineItems, setLineItems] = useState<LineItem[]>([]);
  const [decisions, setDecisions] = useState<Record<string, LineDecision>>({});
  const [agentLines, setAgentLines] = useState<AgentLine[]>([]);
  const [audit, setAudit] = useState<AuditEvent[]>([]);
  const [handoffSubmitted, setHandoff] = useState(false);

  const scenario = scenarioId ? SCENARIOS[scenarioId] : null;

  const logEvent = useCallback(
    (type: string, description: string, metadata?: Record<string, unknown>) => {
      setAudit((a) => [...a, { id: rid(), timestamp: nowIso(), type, description, metadata }]);
    },
    [],
  );

  const resetAll = useCallback(() => {
    setScenarioId(null);
    setUsingSample(false);
    setUploaded([]);
    setLineItems([]);
    setDecisions({});
    setAgentLines([]);
    setAudit([]);
    setHandoff(false);
  }, []);

  const selectScenario = useCallback((id: ScenarioId) => {
    const sc = SCENARIOS[id];
    setScenarioId(id);
    setUsingSample(false);
    setUploaded([]);
    setLineItems(sc.line_items.map((l) => ({ ...l })));
    const initial: Record<string, LineDecision> = {};
    sc.line_items.forEach((l) => (initial[l.id] = { state: "pending" }));
    setDecisions(initial);
    setAgentLines([]);
    setAudit([
      {
        id: rid(),
        timestamp: nowIso(),
        type: "claim_selected",
        description: `Claim ${sc.claim.claim_id} (${sc.claim.vehicle}) selected for assessment.`,
        metadata: { scenario_id: id, claim_id: sc.claim.claim_id },
      },
    ]);
    setHandoff(false);
  }, []);

  const useSampleEvidence = useCallback(() => {
    if (!scenario) return;
    setUsingSample(true);
    setUploaded([]);
    logEvent(
      "evidence_added",
      `Sample evidence loaded: ${scenario.evidence[0].label} (${scenario.evidence[0].sample_src}).`,
      { source: "sample" },
    );
  }, [scenario, logEvent]);

  const addUploaded = useCallback(
    (photos: UploadedPhoto[]) => {
      setUploaded((u) => [...u, ...photos]);
      setUsingSample(false);
      photos.forEach((p) =>
        logEvent("evidence_added", `Photo uploaded: ${p.name}`, {
          source: "upload",
          size: p.size,
        }),
      );
    },
    [logEvent],
  );

  const removeUploaded = useCallback(
    (id: string) => {
      setUploaded((u) => {
        const removed = u.find((x) => x.id === id);
        if (removed) logEvent("evidence_removed", `Photo removed: ${removed.name}`);
        return u.filter((x) => x.id !== id);
      });
    },
    [logEvent],
  );

  const setDecision = useCallback((lineId: string, d: LineDecision) => {
    setDecisions((prev) => ({ ...prev, [lineId]: d }));
  }, []);

  const editLine = useCallback(
    (
      lineId: string,
      patch: Partial<Pick<LineItem, "parts_cost" | "labor_hours" | "labor_rate">>,
      reason: ReasonCode,
      note?: string,
    ) => {
      setLineItems((items) => {
        const idx = items.findIndex((l) => l.id === lineId);
        if (idx === -1) return items;
        const before = items[idx];
        const next = { ...before, ...patch };
        next.line_total =
          Math.round((next.parts_cost + next.labor_hours * next.labor_rate) * 100) / 100;
        const copy = items.slice();
        copy[idx] = next;
        setDecisions((prev) => ({
          ...prev,
          [lineId]: {
            state: "edited",
            before: {
              parts_cost: before.parts_cost,
              labor_hours: before.labor_hours,
              labor_rate: before.labor_rate,
              line_total: before.line_total,
            },
            reason,
            note,
          },
        }));
        setAudit((a) => [
          ...a,
          {
            id: rid(),
            timestamp: nowIso(),
            type: "line_edited",
            description: `Line "${before.operation}" edited (${reason}).`,
            metadata: {
              line_id: lineId,
              before: {
                parts_cost: before.parts_cost,
                labor_hours: before.labor_hours,
                labor_rate: before.labor_rate,
                line_total: before.line_total,
              },
              after: {
                parts_cost: next.parts_cost,
                labor_hours: next.labor_hours,
                labor_rate: next.labor_rate,
                line_total: next.line_total,
              },
              reason,
              note,
            },
          },
        ]);
        return copy;
      });
    },
    [],
  );

  const addAgentLine = useCallback((input: Omit<AgentLine, "id" | "line_total">) => {
    const line_total = computeLineTotal(input.parts_cost, input.labor_hours, input.labor_rate);
    const id = `agent-${rid()}`;
    const next: AgentLine = { ...input, id, line_total };
    setAgentLines((a) => [...a, next]);
    setAudit((a) => [
      ...a,
      {
        id: rid(),
        timestamp: nowIso(),
        type: "line_added",
        description: `Agent added line "${next.operation}" (${next.addition_reason}).`,
        metadata: {
          line_id: id,
          finding_id: next.finding_id,
          part: next.part,
          operation: next.operation,
          parts_cost: next.parts_cost,
          labor_hours: next.labor_hours,
          labor_rate: next.labor_rate,
          line_total,
          addition_reason: next.addition_reason,
          note: next.note,
        },
      },
    ]);
  }, []);

  const removeAgentLine = useCallback((id: string) => {
    setAgentLines((a) => {
      const removed = a.find((x) => x.id === id);
      if (removed) {
        setAudit((au) => [
          ...au,
          {
            id: rid(),
            timestamp: nowIso(),
            type: "line_removed",
            description: `Agent removed line "${removed.operation}".`,
            metadata: { line_id: id },
          },
        ]);
      }
      return a.filter((x) => x.id !== id);
    });
  }, []);

  const submitHandoff = useCallback(() => {
    setHandoff(true);
    logEvent("handoff_submitted", "Estimate packaged and sent for senior adjuster approval.");
  }, [logEvent]);

  const value = useMemo<Ctx>(
    () => ({
      scenarioId,
      scenario,
      usingSampleEvidence,
      uploaded,
      lineItems,
      decisions,
      agentLines,
      audit,
      handoffSubmitted,
      selectScenario,
      resetAll,
      logEvent,
      useSampleEvidence,
      addUploaded,
      removeUploaded,
      setDecision,
      editLine,
      addAgentLine,
      removeAgentLine,
      submitHandoff,
    }),
    [
      scenarioId,
      scenario,
      usingSampleEvidence,
      uploaded,
      lineItems,
      decisions,
      agentLines,
      audit,
      handoffSubmitted,
      selectScenario,
      resetAll,
      logEvent,
      useSampleEvidence,
      addUploaded,
      removeUploaded,
      setDecision,
      editLine,
      addAgentLine,
      removeAgentLine,
      submitHandoff,
    ],
  );

  return <AssessmentCtx.Provider value={value}>{children}</AssessmentCtx.Provider>;
}

export function useAssessment() {
  const ctx = useContext(AssessmentCtx);
  if (!ctx) throw new Error("useAssessment must be used within AssessmentProvider");
  return ctx;
}

export function formatEUR(n: number) {
  return new Intl.NumberFormat("en-IE", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 2,
  }).format(n);
}

export function computeLineTotal(parts: number, hours: number, rate: number) {
  return Math.round((parts + hours * rate) * 100) / 100;
}
