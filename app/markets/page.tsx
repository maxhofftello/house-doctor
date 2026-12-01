"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { HealthPill } from "@/components/clinic";
import { compact, money, pct, signedMoney, signedPct } from "@/lib/format";
import type { MarketRow } from "@/app/api/markets/route";

type Resp = { rate: number; rateDate: string; down: number; considered: number; positive: number; rows: MarketRow[]; states: string[] };

const SORTS = [
  ["health", "Health score"],
  ["cashflow", "Monthly cash flow"],
  ["coc", "Cash-on-cash return"],
  ["ratio", "Rent-to-price ratio"],
  ["growth", "5-year price growth"],
  ["resilient", "Held up best in 2008"],
] as const;
const PRICES = [["", "Any price"], ["150000", "Under $150K"], ["250000", "Under $250K"], ["400000", "Under $400K"], ["700000", "Under $700K"]] as const;

export default function Markets() {
  const [state, setState] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [realRent, setRealRent] = useState(true);
  const [down, setDown] = useState(25);
  const [sort, setSort] = useState("health");
  const [data, setData] = useState<Resp | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    const q = new URLSearchParams({ state, maxPrice, realRent: realRent ? "1" : "0", down: String(down), sort, limit: "150" });
    fetch(`/api/markets?${q}`, { signal: ctrl.signal })
      .then((r) => r.json())
      .then((j: Resp) => { setData(j); setLoading(false); })
      .catch(() => {});
    return () => ctrl.abort();
  }, [state, maxPrice, realRent, down, sort]);

  const sel = "rounded-lg border border-line bg-surface px-3 py-2 text-[15px] outline-none focus:border-accent";
  return (
    <div className="space-y-8">
      <section className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-end">
        <div>
          <span className="eyebrow">Market scan</span>
          <h1 className="mt-1 text-4xl font-bold sm:text-5xl">Where do rentals still make money?</h1>
          <p className="mt-3 max-w-2xl text-lg text-sub">Every ZIP code gets the same checkup on a typical home at this week&apos;s mortgage rate, then a health score from 0 to 100. Open any one to adjust the assumptions.</p>
        </div>
        {data && (
          <div className="rounded-2xl bg-monitor p-5 text-white">
            <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#7f97ab]">Cash flowing at {data.rate.toFixed(2)}%, {data.down}% down</span>
            <p className="mt-1 font-mono text-4xl font-semibold text-screen">{pct(data.positive / Math.max(1, data.considered), 0)}</p>
            <p className="text-sm text-[#9fb3c4]">{data.positive.toLocaleString()} of {data.considered.toLocaleString()} ZIP codes{state ? ` in ${state}` : ""}</p>
          </div>
        )}
      </section>

      <section className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm font-medium text-sub">State
          <select value={state} onChange={(e) => setState(e.target.value)} className={sel}>
            <option value="">All states</option>
            {data?.states.map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium text-sub">Typical home price
          <select value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} className={sel}>
            {PRICES.map(([v, l]) => <option key={l} value={v}>{l}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium text-sub">Down payment
          <select value={down} onChange={(e) => setDown(Number(e.target.value))} className={sel}>
            {[10, 20, 25, 30, 50, 100].map((d) => <option key={d} value={d}>{d === 100 ? "All cash" : `${d}%`}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium text-sub">Rank by
          <select value={sort} onChange={(e) => setSort(e.target.value)} className={sel}>
            {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-2 pb-2.5 text-sm text-sub">
          <input type="checkbox" checked={realRent} onChange={(e) => setRealRent(e.target.checked)} className="h-4 w-4 accent-[var(--color-accent)]" />
          Only ZIPs with real Zillow rent data
        </label>
      </section>

      <div className={`overflow-x-auto rounded-2xl border border-line bg-surface transition-opacity ${loading ? "opacity-50" : ""}`}>
        <table className="num w-full min-w-[960px] text-sm">
          <thead className="border-b border-line text-left text-xs uppercase tracking-wider text-muted">
            <tr>
              <th className="px-4 py-3 font-semibold">Health</th>
              <th className="px-3 font-semibold">Location</th>
              <th className="px-3 font-semibold">Home</th>
              <th className="px-3 font-semibold">Rent</th>
              <th className="px-3 font-semibold">Cash flow</th>
              <th className="px-3 font-semibold">Cash on cash</th>
              <th className="px-3 font-semibold" title="Monthly rent ÷ price">Rent ÷ price</th>
              <th className="px-3 font-semibold">Price 5yr</th>
              <th className="px-3 font-semibold" title="Peak-to-bottom fall in home values, 2006–2012">2008 crash</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {data?.rows.map((r) => (
              <tr key={r.zip} className="border-t border-line/70 hover:bg-[var(--hover)]">
                <td className="px-4 py-2.5"><HealthPill score={r.health} grade={r.grade} /></td>
                <td className="px-3"><b className="font-semibold">{r.city}, {r.state}</b> <span className="text-muted">{r.zip}</span></td>
                <td className="px-3">{compact(r.value)}</td>
                <td className="px-3">{money(r.rent)}{r.rentEstimated && <span className="text-muted" title="Estimated from nearby rent-to-price ratios"> est.</span>}</td>
                <td className={`px-3 font-semibold ${r.cashFlow >= 0 ? "text-up" : "text-down"}`}>{signedMoney(r.cashFlow)}</td>
                <td className="px-3">{pct(r.cashOnCash)}</td>
                <td className="px-3">{pct(r.rentRatio, 2)}</td>
                <td className="px-3">{signedPct(r.value5y, 0)}</td>
                <td className={`px-3 ${r.crash != null && r.crash < -0.4 ? "text-down" : ""}`}>{r.crash != null ? pct(r.crash, 0) : "–"}</td>
                <td className="px-3 text-right"><Link href={`/analyze?zip=${r.zip}`} className="whitespace-nowrap rounded-lg bg-accent-soft px-3 py-1.5 font-semibold text-accent hover:bg-accent hover:text-white">Checkup →</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
        {data && !data.rows.length && <p className="p-8 text-center text-sub">No ZIP codes match those filters.</p>}
      </div>
      <p className="text-xs text-muted">
        Typical (middle-tier) home value and rent from Zillow, October 2026. Assumes {data?.down ?? 25}% down, 30-year fixed at this week&apos;s Freddie Mac rate, 3% closing, 5% vacancy and 8% maintenance (raised to 8–12% and 11–15% where rent is very high relative to price), 1.1% property tax, insurance 0.5% of price, 5% big-repair reserve, 8% management.
        The screener health score has no simulation; a full checkup adds one. Real property taxes and insurance vary a lot by county; always check.
      </p>
    </div>
  );
}
