"use client";

import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { compact, money } from "@/lib/format";

const axis = { stroke: "var(--chart-axis)", fontSize: 12, tickLine: false, axisLine: false } as const;
const tip = { background: "var(--color-surface)", border: "1px solid var(--color-line)", borderRadius: 10, fontSize: 13, color: "var(--color-fg)", boxShadow: "var(--shadow-lg)" } as const;

/** Property value vs. what you owe, year by year. The gap between them is your equity. */
export function EquityChart({ rows }: { rows: { year: number; value: number; loanBalance: number }[] }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer>
        <AreaChart data={rows} margin={{ top: 8, right: 12, bottom: 0, left: 4 }}>
          <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
          <XAxis dataKey="year" {...axis} tickFormatter={(y) => `Yr ${y}`} />
          <YAxis {...axis} width={56} tickFormatter={(v) => compact(Number(v))} />
          <Tooltip contentStyle={tip} labelFormatter={(y) => `Year ${y}`} formatter={(v, n) => [money(Number(v)), n === "value" ? "Property value" : "Loan balance"]} />
          <Legend wrapperStyle={{ fontSize: 13 }} formatter={(n) => (n === "value" ? "Property value" : "Loan balance")} />
          <Area dataKey="value" stroke="var(--c-blue)" fill="var(--c-blue)" fillOpacity={0.18} strokeWidth={2} isAnimationActive={false} />
          <Area dataKey="loanBalance" stroke="var(--c-orange)" fill="var(--c-orange)" fillOpacity={0.12} strokeWidth={2} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Distribution of 10-year profit across simulated futures; losing outcomes in red. */
export function OutcomeHistogram({ bins }: { bins: { from: number; to: number; count: number }[] }) {
  const rows = bins.map((b) => ({ mid: (b.from + b.to) / 2, label: `${compact(b.from)} to ${compact(b.to)}`, count: b.count }));
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer>
        <BarChart data={rows} margin={{ top: 8, right: 12, bottom: 0, left: 4 }} barCategoryGap={1}>
          <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
          <XAxis dataKey="mid" {...axis} tickFormatter={(v) => compact(Number(v))} minTickGap={36} />
          <YAxis {...axis} width={40} />
          <Tooltip contentStyle={tip} cursor={{ fill: "var(--hover)" }} labelFormatter={(_, p) => String(p?.[0]?.payload?.label ?? "")} formatter={(v) => [`${v} of the simulated futures`, "Count"]} />
          <Bar dataKey="count" radius={[3, 3, 0, 0]} isAnimationActive={false}>
            {rows.map((r) => <Cell key={r.mid} fill={r.mid < 0 ? "var(--color-down)" : "var(--color-accent)"} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** One quarterly market series (home value OR rent; never both on one axis). */
export function HistoryChart({ rows, color, label, markers = [] }: { rows: [string, number][]; color: string; label: string; markers?: { at: string; text: string }[] }) {
  const data = rows.map(([d, v]) => ({ d, v }));
  return (
    <div className="h-52 w-full">
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 16, right: 12, bottom: 0, left: 4 }}>
          <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
          <XAxis dataKey="d" {...axis} tickFormatter={(d) => String(d).slice(0, 4)} minTickGap={40} />
          <YAxis {...axis} width={56} tickFormatter={(v) => compact(Number(v))} domain={["auto", "auto"]} />
          <Tooltip contentStyle={tip} formatter={(v) => [money(Number(v)), label]} />
          {markers.map((m) => <ReferenceLine key={m.at} x={m.at} stroke="var(--chart-axis)" strokeDasharray="4 3" label={{ value: m.text, fill: "var(--chart-axis)", fontSize: 11, position: "top" }} />)}
          <Line dataKey="v" stroke={color} dot={false} strokeWidth={2} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/** 30-year mortgage rate history (weekly, thinned to monthly) with the current rate called out. */
export function RateChart({ rows }: { rows: [string, number | null, number | null][] }) {
  const monthly = rows.filter((r, i) => r[1] != null && (i === rows.length - 1 || rows[i + 1][0].slice(0, 7) !== r[0].slice(0, 7)))
    .map((r) => ({ d: r[0], v: r[1] as number }));
  const low = monthly.reduce((a, b) => (b.v < a.v ? b : a));
  return (
    <div className="h-52 w-full">
      <ResponsiveContainer>
        <AreaChart data={monthly} margin={{ top: 22, right: 8, bottom: 0, left: -8 }}>
          <defs>
            <linearGradient id="rateFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-accent)" stopOpacity={0.28} />
              <stop offset="100%" stopColor="var(--color-accent)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
          <XAxis dataKey="d" {...axis} tickFormatter={(d) => String(d).slice(0, 4)} minTickGap={42} />
          <YAxis {...axis} width={40} tickFormatter={(v) => `${v}%`} domain={[0, "auto"]} />
          <Tooltip contentStyle={tip} labelFormatter={(d) => new Date(String(d) + "T00:00:00").toLocaleDateString("en-US", { month: "short", year: "numeric" })} formatter={(v) => [`${Number(v).toFixed(2)}%`, "30-year rate"]} />
          <ReferenceLine x={low.d} stroke="var(--chart-axis)" strokeDasharray="3 3" label={{ value: `Low ${low.v.toFixed(2)}%`, fill: "var(--chart-axis)", fontSize: 11, position: "top" }} />
          <Area dataKey="v" stroke="var(--color-accent)" strokeWidth={2} fill="url(#rateFill)" isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
