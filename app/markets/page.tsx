"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { compact, money, pct, signedMoney, signedPct } from "@/lib/format";
import type { MarketRow } from "@/app/api/markets/route";

type Resp = { rate: number; rateDate: string; down: number; considered: number; positive: number; rows: MarketRow[]; states: string[] };

const SORTS = [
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
  const [sort, setSort] = useState("cashflow");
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

  return (
    <div className="space-y-6">
      <section>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Where do rentals still make money?</h1>
        {data && (
          <p className="mt-2 max-w-3xl text-lg text-sub">
            At this week&apos;s <b className="text-fg">{data.rate.toFixed(2)}%</b> mortgage rate with {data.down}% down, a typical home cash flows in{" "}
            <b className="text-fg">{data.positive.toLocaleString()}</b> of {data.considered.toLocaleString()} ZIP codes ({pct(data.positive / Math.max(1, data.considered), 0)})
            {state ? ` in ${state}` : ""}. Each one is underwritten with the same standard assumptions; open any ZIP to adjust them.
          </p>
        )}
      </section>

      <section className="flex flex-wrap items-end gap-3 rounded-xl border border-line bg-surface p-4 text-sm">
        <label className="grid gap-1">State
          <select value={state} onChange={(e) => setState(e.target.value)} className="rounded-md border border-line bg-bg px-2 py-2">
            <option value="">All states</option>
            {data?.states.map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <label className="grid gap-1">Typical home price
          <select value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} className="rounded-md border border-line bg-bg px-2 py-2">
            {PRICES.map(([v, l]) => <option key={l} value={v}>{l}</option>)}
          </select>
        </label>
        <label className="grid gap-1">Down payment
          <select value={down} onChange={(e) => setDown(Number(e.target.value))} className="rounded-md border border-line bg-bg px-2 py-2">
            {[10, 20, 25, 30, 50, 100].map((d) => <option key={d} value={d}>{d === 100 ? "All cash" : `${d}%`}</option>)}
          </select>
        </label>
        <label className="grid gap-1">Rank by
          <select value={sort} onChange={(e) => setSort(e.target.value)} className="rounded-md border border-line bg-bg px-2 py-2">
            {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-2 pb-2">
          <input type="checkbox" checked={realRent} onChange={(e) => setRealRent(e.target.checked)} className="h-4 w-4 accent-[var(--color-accent)]" />
          Only ZIPs with real Zillow rent data
        </label>
      </section>

      <div className={`overflow-x-auto rounded-xl border border-line transition-opacity ${loading ? "opacity-50" : ""}`}>
        <table className="num w-full min-w-[900px] text-sm">
          <thead className="bg-surface text-left text-muted">
            <tr>
              <th className="px-3 py-2.5 font-medium">#</th>
              <th className="px-3 font-medium">ZIP</th>
              <th className="px-3 font-medium">Typical home</th>
              <th className="px-3 font-medium">Rent</th>
              <th className="px-3 font-medium" title="Monthly rent ÷ price. 1% or more usually cash flows.">Rent ÷ price</th>
              <th className="px-3 font-medium">Cash flow /mo</th>
              <th className="px-3 font-medium">Cash on cash</th>
              <th className="px-3 font-medium">Cap rate</th>
              <th className="px-3 font-medium">Price 5yr</th>
              <th className="px-3 font-medium" title="Peak-to-bottom fall in home values, 2006–2012">2008 crash</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {data?.rows.map((r, i) => (
              <tr key={r.zip} className="border-t border-line hover:bg-surface/60">
                <td className="px-3 py-2 text-muted">{i + 1}</td>
                <td className="px-3"><b>{r.zip}</b> <span className="text-sub">{r.city}, {r.state}</span></td>
                <td className="px-3">{compact(r.value)}</td>
                <td className="px-3">{money(r.rent)}{r.rentEstimated && <span className="text-muted" title="Estimated from nearby rent-to-price ratios"> est.</span>}</td>
                <td className={`px-3 ${r.rentRatio >= 0.01 ? "text-up" : ""}`}>{pct(r.rentRatio, 2)}</td>
                <td className={`px-3 font-medium ${r.cashFlow >= 0 ? "text-up" : "text-down"}`}>{signedMoney(r.cashFlow)}</td>
                <td className="px-3">{pct(r.cashOnCash)}</td>
                <td className="px-3">{pct(r.capRate)}</td>
                <td className="px-3">{signedPct(r.value5y, 0)}</td>
                <td className={`px-3 ${r.crash != null && r.crash < -0.4 ? "text-down" : ""}`}>{r.crash != null ? pct(r.crash, 0) : "–"}</td>
                <td className="px-3 text-right"><Link href={`/analyze?zip=${r.zip}`} className="rounded-md border border-line px-2.5 py-1 hover:border-accent">Analyze</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
        {data && !data.rows.length && <p className="p-8 text-center text-sub">No ZIP codes match those filters.</p>}
      </div>
      <p className="text-xs text-muted">
        Typical (middle-tier) home value and rent from Zillow, October 2026. Assumes {data?.down ?? 25}% down, 30-year fixed at this week&apos;s Freddie Mac rate, 3% closing, 5% vacancy and 8% maintenance (raised to 8–12% and 11–15% where rent is very high relative to price), 1.1% property tax, insurance 0.5% of price, 5% big-repair reserve, 8% management. Real property taxes and insurance vary a lot by county; always check.
      </p>
    </div>
  );
}
