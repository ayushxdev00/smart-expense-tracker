import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { useMoney } from "@/hooks/use-settings";
import { formatMonthLabel, shiftMonth } from "@/lib/format";
import type { MonthTotal } from "@/lib/queries";

/** Fills months with no activity so the axis never skips. */
export function fillMonths(data: readonly MonthTotal[], endMonth: string, months: number): MonthTotal[] {
  const byMonth = new Map(data.map((d) => [d.month, d]));
  const out: MonthTotal[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const month = shiftMonth(endMonth, -i);
    out.push(byMonth.get(month) ?? { month, income: 0, expense: 0 });
  }
  return out;
}

export function TrendChart({
  data,
  height = 260,
  showIncome = true,
}: {
  data: MonthTotal[];
  height?: number;
  showIncome?: boolean;
}) {
  const { money } = useMoney();
  const summary = data
    .map((d) => `${formatMonthLabel(d.month, "MMM")}: spent ${money(d.expense)}`)
    .join("; ");

  return (
    <div role="img" aria-label={`Monthly totals. ${summary}`} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} barGap={4} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="2 4" />
          <XAxis
            dataKey="month"
            tickFormatter={(m: string) => formatMonthLabel(m, "MMM")}
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
            dy={6}
          />
          <YAxis
            width={52}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v: number) => money(v, { compact: true })}
            tick={{ fontSize: 11, fill: "var(--muted-foreground)", fontFamily: "var(--font-mono)" }}
          />
          <Tooltip
            cursor={{ fill: "var(--muted)" }}
            content={({ active, payload, label }) => {
              if (!active || !payload?.length || typeof label !== "string") return null;
              return (
                <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-card">
                  <p className="mb-1 font-medium">{formatMonthLabel(label)}</p>
                  {payload.map((p) => (
                    <p key={String(p.dataKey)} className="flex items-center justify-between gap-6">
                      <span className="flex items-center gap-1.5 text-muted-foreground">
                        <span className="size-2 rounded-full" style={{ background: p.color }} />
                        {p.name}
                      </span>
                      <span className="num">{money(Number(p.value))}</span>
                    </p>
                  ))}
                </div>
              );
            }}
          />
          {showIncome ? (
            <Bar dataKey="income" name="Income" fill="var(--chart-5)" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
          ) : null}
          <Bar dataKey="expense" name="Spent" fill="var(--chart-1)" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}