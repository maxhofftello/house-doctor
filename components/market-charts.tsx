"use client";

import {
  Bar, BarChart, CartesianGrid, Cell, ComposedChart, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { bigMoney, money, pct } from "@/lib/market-format";

export type LineSpec = { key: string; color: string; dashed?: boolean };

const axis = { stroke: "var(--chart-axis)", fontSize: 12, tickLine: false, axisLine: false } as const;
const tipStyle = { background: "var(--color-surface)", border: "1px solid var(--color-line)", borderRadius: 10, fontSize: 13, color: "var(--color-fg)", boxShadow: "var(--shadow-lg)" } as const;

/** Thin a long daily series to about `max` points so charts stay fast; always keeps the last point. */
export function thin<T>(rows: T[], max = 500): T[] {
  if (rows.length <= max) return rows;
  const step = Math.ceil(rows.length / max);
  return rows.filter((_, i) => i % step === 0 || i === rows.length - 1);
}

const shortDate = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-US", { month: "short", year: "2-digit" });
const dayDate = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });
const longDate = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

export function TimeChart({ rows, lines, format, height = 340, zeroLine = false }: {
  rows: Record<string, number | string>[];
  lines: LineSpec[];
  format: "money" | "pct";
  height?: number;
  zeroLine?: boolean;
}) {
  const fmt = (v: number) => (format === "money" ? money(v) : pct(v, 0));
  // Short spans (a league) label days; long spans (years of prices) label months.
  const span = rows.length > 1 ? (Date.parse(String(rows[rows.length - 1].date)) - Date.parse(String(rows[0].date))) / 864e5 : 0;
  const tick = span < 120 ? dayDate : shortDate;
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer>
        <LineChart data={rows} margin={{ top: 8, right: 12, bottom: 0, left: 4 }}>
          <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
          <XAxis dataKey="date" {...axis} tickFormatter={tick} minTickGap={40} />
          <YAxis {...axis} width={64} tickFormatter={fmt} domain={["auto", "auto"]} />
          {zeroLine && <ReferenceLine y={0} stroke="var(--chart-axis)" />}
          <Tooltip
            contentStyle={tipStyle}
            labelFormatter={(d) => longDate(String(d))}
            formatter={(v, name) => [fmt(Number(v)), String(name)]}
            itemSorter={(item) => -Number(item.value)}
          />
          <Legend wrapperStyle={{ fontSize: 13 }} iconType="plainline" />
          {lines.map((l) => (
            <Line key={l.key} dataKey={l.key} stroke={l.color} dot={false} strokeWidth={l.dashed ? 1.5 : 2}
              strokeDasharray={l.dashed ? "5 4" : undefined} isAnimationActive={false} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function YearBars({ rows, bars, format }: {
  rows: Record<string, number | string | null>[];
  bars: LineSpec[];
  format: "money" | "pct";
}) {
  const fmt = (v: number) => (format === "money" ? bigMoney(v) : pct(v, 0));
  return (
    <div style={{ height: 320 }} className="w-full">
      <ResponsiveContainer>
        <BarChart data={rows} margin={{ top: 8, right: 12, bottom: 0, left: 4 }} barGap={2}>
          <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
          <XAxis dataKey="year" {...axis} />
          <YAxis {...axis} width={64} tickFormatter={fmt} />
          <ReferenceLine y={0} stroke="var(--chart-axis)" />
          <Tooltip contentStyle={tipStyle} cursor={{ fill: "var(--hover)" }} formatter={(v, name) => [v == null ? "–" : fmt(Number(v)), String(name)]} />
          <Legend wrapperStyle={{ fontSize: 13 }} />
          {bars.map((b) => (
            <Bar key={b.key} dataKey={b.key} fill={b.color} radius={[3, 3, 0, 0]} maxBarSize={36} isAnimationActive={false} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Daily portfolio returns as bars against the VaR limit line; days that broke through are red. */
export function BacktestChart({ days }: { days: { date: string; ret: number; varLimit: number; breach: boolean }[] }) {
  const rows = days.map((d) => ({ date: d.date, ret: d.ret, limit: -d.varLimit, breach: d.breach }));
  return (
    <div style={{ height: 260 }} className="w-full">
      <ResponsiveContainer>
        <ComposedChart data={rows} margin={{ top: 8, right: 12, bottom: 0, left: 4 }} barCategoryGap={0}>
          <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
          <XAxis dataKey="date" {...axis} tickFormatter={dayDate} minTickGap={48} />
          <YAxis {...axis} width={52} tickFormatter={(v) => pct(Number(v), 0)} />
          <ReferenceLine y={0} stroke="var(--chart-axis)" />
          <Tooltip contentStyle={tipStyle} labelFormatter={(d) => longDate(String(d))}
            formatter={(v, name) => [pct(Number(v), 2), name === "ret" ? "Day's return" : "99% VaR limit"]} />
          <Bar dataKey="ret" isAnimationActive={false}>
            {rows.map((r) => <Cell key={r.date} fill={r.breach ? "var(--color-down)" : "var(--bar-neutral)"} />)}
          </Bar>
          <Line dataKey="limit" stroke="var(--c-gold)" dot={false} strokeWidth={1.5} isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
