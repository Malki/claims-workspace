import type { Scenario } from "@/context/AssessmentContext";
import { cn } from "@/lib/utils";

const CONFIG = {
  "review-ready": {
    label: "Review-ready",
    icon: "✓",
    ring: "ring-evergreen/40",
    bg: "bg-evergreen/10",
    text: "text-evergreen",
    dot: "bg-evergreen",
  },
  verify: {
    label: "Verify",
    icon: "!",
    ring: "ring-amber-300",
    bg: "bg-amber-50",
    text: "text-amber-900",
    dot: "bg-amber-500",
  },
  unable_to_assess: {
    label: "Unable to assess",
    icon: "⨯",
    ring: "ring-red-300",
    bg: "bg-red-50",
    text: "text-red-900",
    dot: "bg-red-600",
  },
} as const;

export function RouteBanner({ scenario }: { scenario: Scenario }) {
  const c = CONFIG[scenario.route];
  return (
    <div className={cn("rounded-lg p-4 ring-1", c.bg, c.ring)}>
      <div className="flex items-center gap-2">
        <span
          className={cn(
            "flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold text-white",
            c.dot,
          )}
          aria-hidden
        >
          {c.icon}
        </span>
        <div className={cn("text-sm font-semibold uppercase tracking-wide", c.text)}>
          Route: {c.label}
        </div>
      </div>
      <p className={cn("mt-2 text-sm leading-relaxed", c.text)}>{scenario.route_reason}</p>
    </div>
  );
}
