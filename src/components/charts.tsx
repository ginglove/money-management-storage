"use client";

import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatCompactNumber, formatMoney, fromMinor } from "@/lib/money";
import { formatMonthLabel } from "@/lib/dates";

export function TrendChart({
  data,
  currency,
}: {
  data: { month: string; income: number; expense: number }[];
  currency: string;
}) {
  const chartData = data.map((d) => ({
    label: formatMonthLabel(d.month).split(" ")[0].slice(0, 3),
    income: d.income,
    expense: d.expense,
  }));

  return (
    <div className="h-64 w-full" role="img" aria-label="Income and expenses for the last six months">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={4}>
          <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="3 4" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "var(--muted)", fontSize: 12 }} />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={48}
            tick={{ fill: "var(--muted)", fontSize: 12 }}
            tickFormatter={(v: number) => formatCompactNumber(fromMinor(v, currency))}
          />
          <Tooltip
            cursor={{ fill: "var(--surface-2)" }}
            contentStyle={{ borderRadius: 16, border: "1px solid var(--line)", background: "var(--tooltip-bg)", color: "var(--ink)" }}
            formatter={(value, name) => [formatMoney(Number(value), currency), name === "income" ? "Income" : "Expense"]}
          />
          <Bar dataKey="income" fill="var(--income)" radius={[8, 8, 0, 0]} maxBarSize={22} />
          <Bar dataKey="expense" fill="var(--spend)" radius={[8, 8, 0, 0]} maxBarSize={22} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

const PALETTE = ["#1f5c4b", "#e0a020", "#4f76a8", "#d2502f", "#8e6cc2", "#2b9ab8", "#c2577a", "#6b8f2e"];

export function CategoryDonut({
  data,
  currency,
}: {
  data: { name: string; total: number; color: string | null }[];
  currency: string;
}) {
  const total = data.reduce((s, d) => s + d.total, 0);
  return (
    <div className="relative h-56 w-full" role="img" aria-label="Spending by category">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="total"
            nameKey="name"
            innerRadius="62%"
            outerRadius="92%"
            paddingAngle={2}
            stroke="none"
            isAnimationActive={false}
          >
            {data.map((d, i) => (
              <Cell key={d.name + i} fill={d.color ?? PALETTE[i % PALETTE.length]} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{ borderRadius: 16, border: "1px solid var(--line)", background: "var(--tooltip-bg)", color: "var(--ink)" }}
            formatter={(value) => formatMoney(Number(value), currency)}
          />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
        <div>
          <p className="text-xs text-muted">Spent</p>
          <p className="display-num text-lg font-semibold">{formatMoney(total, currency, { compact: true })}</p>
        </div>
      </div>
    </div>
  );
}
