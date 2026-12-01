"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { TickerPicker } from "@/components/ticker-picker";
import { blend, bootstrap, monthlyReturns, summarize, type Summary } from "@/lib/compare";
import { DEFAULTS, areaDefaults, metrics, simulate, type Inputs } from "@/lib/deal";
import { type ZipData, loadRates, loadZip } from "@/lib/data";
import { compact, money, pct, signedMoney } from "@/lib/format";

type Option = { id: string; name: string; what: string; symbols: string[]; weights: number[] };
const PRESETS: Option[] = [
  { id: "spy", name: "S&P 500", what: "The 500 largest US companies (SPY)", symbols: ["SPY"], weights: [1] },
  { id: "qqq", name: "Nasdaq-100", what: "Big tech-heavy index (QQQ)", symbols: ["QQQ"], weights: [1] },
  { id: "6040", name: "60/40 portfolio", what: "60% S&P 500, 40% US Treasuries (SPY + IEF)", symbols: ["SPY", "IEF"], weights: [60, 40] },
  { id: "bonds", name: "Bonds", what: "US investment-grade bonds (AGG)", symbols: ["AGG"], weights: [1] },
  { id: "gold", name: "Gold", what: "Gold bullion fund (GLD)", symbols: ["GLD"], weights: [1] },
];
const COLORS: Record<string, string> = { rental: "var(--color-accent)", spy: "var(--c-blue)", qqq: "var(--c-violet)", "6040": "var(--c-teal)", bonds: "var(--c-gold)", gold: "var(--c-orange)", custom: "var(--c-pink)" };

type Series = { symbol: string; dates: string[]; close: number[]; error?: string };

export default function Compare() {
  const [amount, setAmount] = useState(80_000);
  const [years, setYears] = useState(10);
  const [zipInput, setZipInput] = useState("44109");
  const [zip, setZip] = useState<ZipData | null>(null);
  const [rate, setRate] = useState<number | null>(null);
  const [on, setOn] = useState<Record<string, boolean>>({ rental: true, spy: true, qqq: false, "6040": true, bonds: true, gold: false });
  const [custom, setCustom] = useState<string[]>([]);
  const [series, setSeries] = useState<Record<string, Series>>({});
  const [loading, setLoading] = useState(false);

  useEffect(() => { loadRates().then((r) => setRate(r?.rate30 ?? null)); }, []);
  useEffect(() => { if (/^\d{5}$/.test(zipInput)) loadZip(zipInput).then(setZip); }, [zipInput]);

  const needed = useMemo(() => {
    const s = new Set<string>();
    PRESETS.filter((p) => on[p.id]).forEach((p) => p.symbols.forEach((x) => s.add(x)));
    custom.forEach((x) => s.add(x));
    return [...s].filter((x) => !series[x]).sort();
  }, [on, custom, series]);

  useEffect(() => {
    if (!needed.length) return;
    setLoading(true);
    fetch(`/api/prices?symbols=${needed.join(",")}&range=max`)
      .then((r) => r.json())
      .then((j: { series: Series[] }) => {
        setSeries((prev) => ({ ...prev, ...Object.fromEntries(j.series.map((s) => [s.symbol, s])) }));
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [needed]);

  const results = useMemo(() => {
    const out: { id: string; name: string; what: string; s: Summary; income: number | null; note: string }[] = [];
    if (on.rental && zip?.value && zip.rent && rate) {
      const price = Math.round(amount / ((DEFAULTS.downPct + DEFAULTS.closingPct) / 100));
      const rent = Math.round((price * zip.rent) / zip.value);
      const appreciation = zip.valueCagr != null ? Math.round(Math.min(4, Math.max(0, zip.valueCagr * 100)) * 2) / 2 : 3;
      const area = areaDefaults(price, rent);
      const i: Inputs = { ...DEFAULTS, price, rent, rate, insurance: Math.round(price * 0.005), appreciationPct: appreciation, holdYears: years, vacancyPct: area.vacancyPct, maintenancePct: area.maintenancePct };
      const sim = simulate(i, zip.valueVol, 3000);
      out.push({
        id: "rental", name: `Rental in ${zip.city || zip.zip}`, what: `A ${compact(price)} home with ${DEFAULTS.downPct}% down at ${rate.toFixed(2)}%, rent ${money(rent)}/mo`,
        s: summarize({ profits: sim.profits }), income: metrics(i).monthly.cashFlow,
        note: "Uses a mortgage (leverage), takes work or a manager, and takes months to sell.",
      });
    }
    const opts: Option[] = [...PRESETS.filter((p) => on[p.id]), ...(custom.length ? [{ id: "custom", name: "My mix", what: `${custom.join(", ")}, equal weights`, symbols: custom, weights: custom.map(() => 1) }] : [])];
    for (const o of opts) {
      const ss = o.symbols.map((x) => series[x]).filter((x): x is Series => !!x && !x.error);
      if (ss.length !== o.symbols.length) continue;
      const monthly = blend(ss.map((x) => monthlyReturns(x.dates, x.close)), o.weights);
      if (monthly.length < 36) continue;
      const since = ss.map((x) => x.dates[0]).sort().at(-1)!.slice(0, 4);
      out.push({ id: o.id, name: o.name, what: `${o.what}; real monthly returns since ${since}`, s: summarize(bootstrap(monthly, amount, years, 3000)), income: null, note: "Sell any day. No work. Dividends reinvested." });
    }
    return out.sort((a, b) => b.s.p50 - a.s.p50);
  }, [on, custom, series, zip, rate, amount, years]);

  const lo = Math.min(0, ...results.map((r) => r.s.p5));
  const hi = Math.max(1, ...results.map((r) => r.s.p95));
  const x = (v: number) => ((v - lo) / (hi - lo)) * 100;
  const best = results[0];
  const safest = [...results].sort((a, b) => a.s.pLoss - b.s.pLoss || b.s.p5 - a.s.p5)[0];

  return (
    <div className="space-y-6">
      <section>
        <span className="eyebrow">Second opinion</span>
        <h1 className="mt-1 text-4xl font-bold sm:text-5xl">Where should the money go?</h1>
        <p className="mt-2 max-w-3xl text-lg text-sub">Same cash, same number of years. Each option is simulated 3,000 times from real data, so you see the likely result, the bad case, the good case and the chance of losing money, side by side.</p>
      </section>

      <section className="flex flex-wrap items-end gap-4 rounded-xl border border-line bg-surface p-4 text-sm">
        <label className="grid gap-1">Cash to invest
          <span className="relative"><span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted">$</span>
            <input type="number" min={5000} step={5000} value={amount} onChange={(e) => setAmount(Math.max(1000, Number(e.target.value) || 0))} className="num w-36 rounded-md border border-line bg-bg py-2 pl-6 pr-2 outline-none focus:border-accent" /></span>
        </label>
        <label className="grid gap-1">For
          <select value={years} onChange={(e) => setYears(Number(e.target.value))} className="rounded-md border border-line bg-bg px-2 py-2">
            {[5, 10, 15, 20].map((y) => <option key={y} value={y}>{y} years</option>)}
          </select>
        </label>
        <label className="grid gap-1">Rental ZIP
          <input value={zipInput} onChange={(e) => setZipInput(e.target.value.replace(/\D/g, "").slice(0, 5))} inputMode="numeric" className="num w-24 rounded-md border border-line bg-bg px-2 py-2 outline-none focus:border-accent" />
        </label>
        <fieldset className="flex flex-wrap gap-2">
          <legend className="mb-1">Compare</legend>
          {[{ id: "rental", name: "Rental" }, ...PRESETS].map((p) => (
            <button key={p.id} type="button" onClick={() => setOn((o) => ({ ...o, [p.id]: !o[p.id] }))} aria-pressed={!!on[p.id]}
              className={`flex items-center gap-2 rounded-full border px-3 py-1.5 ${on[p.id] ? "border-accent bg-accent/10" : "border-line text-sub"}`}>
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: COLORS[p.id] }} />{p.name}
            </button>
          ))}
        </fieldset>
        <div className="w-full max-w-md">
          <span className="mb-1 block">My own mix (equal weights) {custom.length > 0 && <button onClick={() => setCustom([])} className="ml-2 text-xs text-muted hover:text-down">clear</button>}</span>
          <TickerPicker disabled={custom.length >= 8} placeholder={custom.length ? `${custom.join(", ")} · add more` : "Add stocks, ETFs or crypto (e.g. NVDA, BTC-USD)"} onAdd={(s) => setCustom((c) => (c.includes(s) ? c : [...c, s]))} />
        </div>
      </section>

      {best && safest && (
        <h2 className="text-xl font-semibold leading-snug sm:text-2xl">
          Over {years} years, <span style={{ color: COLORS[best.id] }}>{best.name}</span> has the best typical result ({signedMoney(best.s.p50)} on {money(amount)}).
          {safest.id !== best.id && <> <span style={{ color: COLORS[safest.id] }}>{safest.name}</span> is the safest ({pct(safest.s.pLoss, 0)} chance of losing money vs. {pct(best.s.pLoss, 0)}).</>}
        </h2>
      )}

      <section className={`rounded-xl border border-line bg-surface p-4 sm:p-5 ${loading ? "opacity-60" : ""}`}>
        <div className="mb-2 flex justify-between text-xs text-muted"><span>{signedMoney(lo)}</span><span>Profit after {years} years</span><span>{signedMoney(hi)}</span></div>
        <div className="space-y-5">
          {results.map((r) => (
            <div key={r.id}>
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                <b>{r.name}</b>
                <span className="num text-sub">typical <b className="text-fg">{signedMoney(r.s.p50)}</b> · bad case {signedMoney(r.s.p5)} · good case {signedMoney(r.s.p95)}</span>
              </div>
              <div className="relative mt-2 h-6">
                <div className="absolute inset-y-[11px] left-0 right-0 bg-line" />
                <div className="absolute inset-y-0 w-px bg-sub" style={{ left: `${x(0)}%` }} title="Break even" />
                <div className="absolute inset-y-[9px] rounded-full opacity-40" style={{ left: `${x(r.s.p5)}%`, width: `${x(r.s.p95) - x(r.s.p5)}%`, background: COLORS[r.id] }} />
                <div className="absolute inset-y-[5px] rounded" style={{ left: `${x(r.s.p25)}%`, width: `${Math.max(0.5, x(r.s.p75) - x(r.s.p25))}%`, background: COLORS[r.id] }} />
                <div className="absolute inset-y-0 w-1 rounded bg-fg" style={{ left: `calc(${x(r.s.p50)}% - 2px)` }} />
              </div>
            </div>
          ))}
          {!results.length && <p className="py-6 text-center text-sub">{loading ? "Loading real price history…" : "Pick at least one option to compare."}</p>}
        </div>
        <p className="mt-4 text-xs text-muted">Thin bar: 90% of outcomes (5th to 95th percentile). Thick bar: the middle half. Dark tick: typical (median). Gray line: break even.</p>
      </section>

      {results.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="num w-full min-w-[820px] text-sm">
            <thead className="bg-surface text-left text-muted">
              <tr><th className="px-4 py-2.5 font-medium">Option</th><th className="px-3 font-medium">Typical profit</th><th className="px-3 font-medium">Bad case (1 in 20)</th><th className="px-3 font-medium">Chance of a loss</th><th className="px-3 font-medium" title="The deepest fall from a high point along the way, in a typical run">Typical worst drop along the way</th><th className="px-3 font-medium">Monthly income</th><th className="px-3 font-medium">Trade-offs</th></tr>
            </thead>
            <tbody>
              {results.map((r) => (
                <tr key={r.id} className="border-t border-line align-top">
                  <td className="px-4 py-3"><span className="flex items-center gap-2 font-semibold"><span className="h-2.5 w-2.5 rounded-full" style={{ background: COLORS[r.id] }} />{r.name}</span><span className="block max-w-[16rem] text-xs text-muted">{r.what}</span></td>
                  <td className="px-3 py-3 font-medium">{signedMoney(r.s.p50)}</td>
                  <td className={`px-3 py-3 ${r.s.p5 < 0 ? "text-down" : ""}`}>{signedMoney(r.s.p5)}</td>
                  <td className={`px-3 py-3 ${r.s.pLoss > 0.15 ? "text-down" : ""}`}>{pct(r.s.pLoss, 0)}</td>
                  <td className="px-3 py-3">{r.s.typicalWorstDrop != null ? pct(r.s.typicalWorstDrop, 0) : <span className="text-muted" title="A home has no daily price; see the rental's stress tests">n/a</span>}</td>
                  <td className="px-3 py-3">{r.income != null ? `${signedMoney(r.income)}/mo` : "–"}</td>
                  <td className="max-w-[16rem] px-3 py-3 text-xs text-sub">{r.note}{r.id === "rental" && zip && <> <Link href={`/analyze?zip=${zip.zip}`} className="text-accent underline">Full analysis →</Link></>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-muted">
        Market options: block bootstrap of real monthly total returns (12-month blocks keep crashes and recoveries together) from Yahoo Finance history since about 2006, including 2008.
        Rental: the deal analyzer&apos;s simulation with this ZIP&apos;s real price volatility, standard assumptions and a sale at the end; profit counts cash flow, loan paydown and appreciation.
        The past doesn&apos;t guarantee the future. For research, not financial advice.
      </p>
    </div>
  );
}
