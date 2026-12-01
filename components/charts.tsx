"use client";

import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { compact, money } from "@/lib/format";

const axis = { stroke: "#8a93a3", fontSize: 12, tickLine: false, axisLine: false } as const;
const tip = { background: "#191d24", border: "1px solid #262b34", borderRadius: 8, fontSize: 13 } as const;

/** Property value vs. what you owe, year by year. The gap between them is your equity. */
export function EquityChart({ rows }: { rows: { year: number; value: number; loanBalance: number }[] }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer>
        <AreaChart data={rows} margin={{ top: 8, right: 12, bottom: 0, left: 4 }}>
          <CartesianGrid stroke="#262b34" vertical={false} />
          <XAxis dataKey="year" {...axis} tickFormatter={(y) => `Yr ${y}`} />
          <YAxis {...axis} width={56} tickFormatter={(v) => compact(Number(v))} />
          <Tooltip contentStyle={tip} labelFormatter={(y) => `Year ${y}`} formatter={(v, n) => [money(Number(v)), n === "value" ? "Property value" : "Loan balance"]} />
          <Legend wrapperStyle={{ fontSize: 13 }} formatter={(n) => (n === "value" ? "Property value" : "Loan balance")} />
          <Area dataKey="value" stroke="#338ced" fill="#338ced" fillOpacity={0.18} strokeWidth={2} isAnimationActive={false} />
          <Area dataKey="loanBalance" stroke="#e76624" fill="#e76624" fillOpacity={0.12} strokeWidth={2} isAnimationActive={false} />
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
          <CartesianGrid stroke="#262b34" vertical={false} />
          <XAxis dataKey="mid" {...axis} tickFormatter={(v) => compact(Number(v))} minTickGap={36} />
          <YAxis {...axis} width={40} />
          <Tooltip contentStyle={tip} cursor={{ fill: "#ffffff0a" }} labelFormatter={(_, p) => String(p?.[0]?.payload?.label ?? "")} formatter={(v) => [`${v} of the simulated futures`, "Count"]} />
          <Bar dataKey="count" radius={[3, 3, 0, 0]} isAnimationActive={false}>
            {rows.map((r) => <Cell key={r.mid} fill={r.mid < 0 ? "#f0645a" : "#2fbf71"} />)}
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
          <CartesianGrid stroke="#262b34" vertical={false} />
          <XAxis dataKey="d" {...axis} tickFormatter={(d) => String(d).slice(0, 4)} minTickGap={40} />
          <YAxis {...axis} width={56} tickFormatter={(v) => compact(Number(v))} domain={["auto", "auto"]} />
          <Tooltip contentStyle={tip} formatter={(v) => [money(Number(v)), label]} />
          {markers.map((m) => <ReferenceLine key={m.at} x={m.at} stroke="#8a93a3" strokeDasharray="4 3" label={{ value: m.text, fill: "#a7afbd", fontSize: 11, position: "top" }} />)}
          <Line dataKey="v" stroke={color} dot={false} strokeWidth={2} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
