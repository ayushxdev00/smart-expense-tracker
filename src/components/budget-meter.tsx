import { CircleAlert, CircleCheck, TriangleAlert } from "lucide-react";

import { budgetStatus, type BudgetStatus } from "@/lib/budget";
import { cn } from "@/lib/utils";

const BAR: Record<"paper" | "ink", Record<BudgetStatus, string>> = {
  paper: { ok: "bg-primary", warning: "bg-warning", over: "bg-destructive" },
  ink: { ok: "bg-ink-foreground", warning: "bg-ink-warning", over: "bg-ink-danger" },
};

export function BudgetMeter({
  spent,
  limit,
  label,
  tone = "paper",
  className,
}: {
  spent: number;
  limit: number;
  label: string;
  /** "ink" is for the dark summary card. */
  tone?: "paper" | "ink";
  className?: string;
}) {
  const status = budgetStatus(spent, limit);
  const ratio = limit > 0 ? Math.min(Math.max(spent / limit, 0), 1) : 0;
  const used = limit > 0 ? Math.round((spent / limit) * 100) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.min(used, 100)}
      aria-valuetext={`${used}% used`}
      className={cn(
        "relative h-2 w-full overflow-hidden rounded-full",
        tone === "ink" ? "bg-ink-border" : "bg-muted",
        className,
      )}
    >
      <div
        className={cn(
          "h-full rounded-full transition-[width] duration-700 ease-out motion-reduce:transition-none",
          BAR[tone][status],
        )}
        style={{ width: `${ratio * 100}%` }}
      />
      {/* The 80% mark is where the warning starts. */}
      <span
        aria-hidden="true"
        className={cn("absolute inset-y-0 left-[80%] w-px", tone === "ink" ? "bg-ink/50" : "bg-background")}
      />
    </div>
  );
}

const BADGE: Record<BudgetStatus, { text: string; icon: typeof CircleCheck; paper: string; ink: string }> = {
  ok: { text: "On track", icon: CircleCheck, paper: "bg-success-soft text-success", ink: "bg-ink-border text-ink-success" },
  warning: { text: "Almost used", icon: TriangleAlert, paper: "bg-warning-soft text-warning", ink: "bg-ink-border text-ink-warning" },
  over: { text: "Over budget", icon: CircleAlert, paper: "bg-danger-soft text-destructive", ink: "bg-ink-border text-ink-danger" },
};

export function BudgetBadge({ status, tone = "paper" }: { status: BudgetStatus; tone?: "paper" | "ink" }) {
  const badge = BADGE[status];
  const Icon = badge.icon;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium",
        badge[tone],
      )}
    >
      <Icon className="size-3" aria-hidden="true" />
      {badge.text}
    </span>
  );
}