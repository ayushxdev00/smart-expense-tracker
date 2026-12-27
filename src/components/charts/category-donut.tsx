import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";

import { useMoney } from "@/hooks/use-settings";
import { getCategory } from "@/lib/categories";
import { percent } from "@/lib/format";

export interface Slice {
  key: string;
  label: string;
  value: number;
  color: string;
}

/** Keeps the largest categories and folds the rest into one slice. */
export function toSlices(totals: readonly { category: string; total: number }[], keep = 5): Slice[] {
  const sorted = [...totals].sort((a, b) => b.total - a.total);
  const head = sorted.slice(0, keep).map((t) => {
    const c = getCategory(t.category);
    return { key: c.key, label: c.label, value: t.total, color: c.color };
  });
  const rest = sorted.slice(keep).reduce((sum, t) => sum + t.total, 0);
  if (rest > 0) head.push({ key: "rest", label: "Everything else", value: rest, color: "var(--chart-12)" });
  return head;
}

export function CategoryDonut({
  slices,
  centerLabel,
}: {
  slices: Slice[];
  centerLabel: string;
}) {
  const { money } = useMoney();
  const total = slices.reduce((sum, s) => sum + s.value, 0);
  const summary = slices
    .map((s) => `${s.label} ${Math.round(percent(s.value, total))}%`)
    .join(", ");

  return (
    <div className="grid items-center gap-6 sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)]">
      <div className="relative mx-auto aspect-square w-full max-w-52" role="img" aria-label={`${centerLabel}: ${summary}`}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={slices}
              dataKey="value"
              nameKey="label"
              innerRadius="68%"
              outerRadius="100%"
              paddingAngle={slices.length > 1 ? 2 : 0}
              stroke="none"
              startAngle={90}
              endAngle={-270}
              isAnimationActive={false}
            >
              {slices.map((s) => (
                <Cell key={s.key} fill={s.color} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
          <span className="eyebrow">{centerLabel}</span>
          <span className="font-display text-2xl leading-tight">{money(total, { compact: total >= 100000 })}</span>
        </div>
      </div>
      <ul className="space-y-2.5">
        {slices.map((s) => (
          <li key={s.key} className="grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-3 text-sm">
            <span className="size-2.5 rounded-full" style={{ background: s.color }} aria-hidden="true" />
            <span className="truncate">{s.label}</span>
            <span className="num text-xs text-muted-foreground">{Math.round(percent(s.value, total))}%</span>
            <span className="num w-24 text-right">{money(s.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}