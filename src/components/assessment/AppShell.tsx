import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useAssessment } from "@/context/AssessmentContext";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const STEPS = [
  { key: "initiate", label: "Initiate", path: "/" },
  { key: "evidence", label: "Evidence", path: "/evidence" },
  { key: "review", label: "Review", path: "/review" },
  { key: "handoff", label: "Handoff", path: "/handoff" },
] as const;

function currentStepIndex(pathname: string) {
  if (pathname.startsWith("/handoff")) return 3;
  if (pathname.startsWith("/review")) return 2;
  if (pathname.startsWith("/evidence")) return 1;
  return 0;
}

export function AppShell({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { scenario, resetAll } = useAssessment();
  const idx = currentStepIndex(location.pathname);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between px-6 py-3">
          <div className="flex items-center gap-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-black text-sm font-semibold text-white">
              AC
            </div>
            <div>
              <div className="text-sm font-semibold tracking-tight text-slate-900">
                Claims Workspace
              </div>
              <div className="text-xs text-slate-500">AI-assisted damage assessment</div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {scenario && (
              <div className="hidden text-right text-xs text-slate-600 md:block">
                <div className="font-medium text-slate-800">{scenario.claim.claim_id}</div>
                <div>{scenario.claim.vehicle}</div>
              </div>
            )}
            <span
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800"
              title="All AI output in this prototype is deterministic and mocked from local JSON fixtures."
            >
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden />
              Prototype — simulated AI
            </span>
            {scenario && (
              <button
                type="button"
                onClick={() => {
                  resetAll();
                  navigate({ to: "/" });
                }}
                className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Reset demo
              </button>
            )}
          </div>
        </div>
        <nav aria-label="Assessment progress" className="border-t border-slate-100 bg-white">
          <ol className="mx-auto flex max-w-[1400px] items-center gap-2 px-6 py-2 text-sm">
            {STEPS.map((s, i) => {
              const active = i === idx;
              const done = i < idx;
              return (
                <li key={s.key} className="flex items-center gap-2">
                  <span
                    className={cn(
                      "flex h-6 w-6 items-center justify-center rounded-full border text-xs font-semibold",
                      active
                        ? "border-atlas bg-atlas text-white"
                        : done
                          ? "border-atlas bg-white text-atlas"
                          : "border-slate-300 bg-white text-slate-500",
                    )}
                    aria-current={active ? "step" : undefined}
                  >
                    {i + 1}
                  </span>
                  <span
                    className={cn(
                      "text-sm",
                      active
                        ? "font-semibold text-slate-900"
                        : done
                          ? "text-slate-700"
                          : "text-slate-500",
                    )}
                  >
                    {s.label}
                  </span>
                  {i < STEPS.length - 1 && (
                    <span className="mx-2 h-px w-8 bg-slate-200" aria-hidden />
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
      </header>
      <main className="mx-auto max-w-[1400px] px-6 py-6">{children}</main>
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-[1400px] px-6 py-3 text-xs text-slate-500">
          Internal prototype · The AI proposes; the claims agent reviews and submits; the senior
          adjuster retains approval authority.
          {scenario ? ` · Model: ${scenario.model_version}` : ""}
          {" · "}
          <Link to="/" className="underline hover:text-slate-700">
            Start over
          </Link>
        </div>
      </footer>
    </div>
  );
}
