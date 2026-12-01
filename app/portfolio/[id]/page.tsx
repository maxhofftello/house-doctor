"use client";

import Link from "next/link";
import { use, useEffect, useMemo, useRef, useState } from "react";
import { BacktestChart, TimeChart, thin } from "@/components/market-charts";
import { Findings, Gauge, Monitor } from "@/components/clinic";
import { portfolioHealth } from "@/lib/health";
import { TickerPicker } from "@/components/ticker-picker";
import { PALETTE, money, num, pct, signedPct } from "@/lib/market-format";
import { align } from "@/lib/metrics";
import { type Portfolio, getPortfolio, savePortfolio } from "@/lib/portfolios";
import { type Holding, type PriceTable, SCENARIOS, backtestVaR, buildReport, marketShock, replay } from "@/lib/risk";

const BENCH = "SPY";
const LOOKBACKS = [["1y", 252], ["2y", 504], ["5y", 1260]] as const;
type Lookback = (typeof LOOKBACKS)[number][0];

type Series = { symbol: string; name: string; dates: string[]; close: number[]; error?: undefined } | { symbol: string; error: string };
type Profile = { symbol: string; name: string; assetClass: string; sectors: Record<string, number> };

export default function RiskPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [p, setP] = useState<Portfolio | null | undefined>(undefined);
  useEffect(() => setP(getPortfolio(id) ?? null), [id]);
  const first = useRef(true);
  useEffect(() => {
    if (!p) return;
    if (first.current) { first.current = false; return; }
    const t = setTimeout(() => savePortfolio(p), 400);
    return () => clearTimeout(t);
  }, [p]);

  if (p === undefined) return <p className="text-sub">Loading…</p>;
  if (p === null) return <div className="space-y-2"><h1 className="text-2xl font-semibold">Portfolio not found</h1><Link href="/portfolio" className="text-accent underline">Back to portfolios</Link></div>;
  return <Workspace p={p} setP={setP} />;
}

function Workspace({ p, setP }: { p: Portfolio; setP: (p: Portfolio) => void }) {
  const [lookback, setLookback] = useState<Lookback>("2y");
  const [shock, setShock] = useState(-20);
  const holdings = p.holdings.filter((h) => h.amount > 0);
  const symbols = useMemo(() => [...new Set([...holdings.map((h) => h.symbol), BENCH])].sort(), [holdings]);
  const key = symbols.join(",");
  const prices = useFetch<{ series: Series[] }>(holdings.length ? `/api/prices?symbols=${key}&range=max` : null);
  const profiles = useFetch<{ profiles: Profile[] }>(holdings.length ? `/api/profile?symbols=${holdings.map((h) => h.symbol).sort().join(",")}` : null);

  const update = (hs: Holding[]) => setP({ ...p, holdings: hs });
  const ok = (prices.data?.series ?? []).filter((s): s is Extract<Series, { dates: string[] }> => !s.error);
  const failed = (prices.data?.series ?? []).filter((s) => s.error).map((s) => s.symbol);
  const usable = holdings.filter((h) => ok.some((s) => s.symbol === h.symbol));

  const analysis = useMemo(() => {
    const bench = ok.find((s) => s.symbol === BENCH);
    if (!usable.length || !bench) return null;
    const n = LOOKBACKS.find((l) => l[0] === lookback)![1] + 1;
    // Lookback window: the most recent n days where every holding and the benchmark traded.
    const series = [...usable.map((h) => ok.find((s) => s.symbol === h.symbol)!), bench];
    const a = align(series);
    const start = Math.max(0, a.dates.length - n);
    const dates = a.dates.slice(start);
    const pr = a.prices.map((row) => row.slice(start));
    if (dates.length < 40) return { tooShort: true as const, days: dates.length };
    const report = buildReport(usable, dates, pr, usable.length);
    // Backtest needs a year of history plus a year to test: use the longest common history.
    const btReport = a.dates.length > 520 ? buildReport(usable, a.dates, a.prices, usable.length) : null;
    const backtest = btReport ? backtestVaR(btReport.returnDates, btReport.returns) : null;
    // Full table on the benchmark's calendar, for crash replays (holdings may be missing early on).
    const table: PriceTable = { dates: bench.dates, prices: {} };
    for (const s of ok) {
      const m = new Map(s.dates.map((d, i) => [d, s.close[i]]));
      table.prices[s.symbol] = bench.dates.map((d) => m.get(d) ?? null);
    }
    const betas = Object.fromEntries(report.contributions.map((c) => [c.symbol, c.beta ?? 1]));
    const stress = SCENARIOS.map((sc) => replay(usable, table, sc, betas, BENCH)).filter((x) => x != null);
    return { tooShort: false as const, report, backtest, stress, betas };
  }, [prices.data, lookback, p.holdings]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="space-y-8 print:space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 flex-1">
          <Link href="/portfolio" className="text-sm text-sub hover:text-fg print:hidden">← All portfolios</Link>
          <textarea value={p.name} rows={1} aria-label="Portfolio name"
            ref={(el) => { if (el) { el.style.height = "auto"; el.style.height = el.scrollHeight + "px"; } }}
            onChange={(e) => setP({ ...p, name: e.target.value.replace(/\n/g, " ") })}
            onInput={(e) => { const el = e.currentTarget; el.style.height = "auto"; el.style.height = el.scrollHeight + "px"; }}
            className="mt-1 block w-full resize-none overflow-hidden bg-transparent text-3xl font-semibold leading-tight tracking-tight outline-none sm:text-4xl" />
          <p className="text-sm text-sub">Portfolio checkup · {new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</p>
        </div>
        <div className="flex items-center gap-2 print:hidden">
          <div className="flex rounded-lg border border-line p-0.5 text-sm" role="group" aria-label="Lookback">
            {LOOKBACKS.map(([k]) => (
              <button key={k} onClick={() => setLookback(k)} className={`rounded-md px-3 py-1 ${lookback === k ? "bg-elevated text-fg" : "text-sub"}`}>{k}</button>
            ))}
          </div>
          <button onClick={() => window.print()} className="rounded-lg border border-line px-3 py-1.5 text-sm hover:border-accent">Save as PDF</button>
        </div>
      </section>

      <Holdings holdings={p.holdings} onChange={update} failed={failed} />

      {!holdings.length && <Empty text="Add holdings above to generate the report." />}
      {holdings.length > 0 && prices.loading && !analysis && <div className="h-72 animate-pulse rounded-2xl bg-surface" aria-label="Loading" />}
      {prices.error && <Empty text="Couldn't reach price data right now. Try again in a minute." />}
      {analysis?.tooShort && <Empty text={`Only ${analysis.days} days of shared price history. A holding may be very new; risk numbers need at least 40 days.`} />}
      {analysis && !analysis.tooShort && (
        <Report a={analysis} holdings={usable} profiles={profiles.data?.profiles ?? []} lookback={lookback} shock={shock} setShock={setShock} />
      )}
    </div>
  );
}

function Holdings({ holdings, onChange, failed }: { holdings: Holding[]; onChange: (h: Holding[]) => void; failed: string[] }) {
  const total = holdings.reduce((s, h) => s + h.amount, 0);
  return (
    <section className="rounded-2xl border border-line bg-surface p-4 sm:p-5 print:border-0 print:p-0">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="font-semibold">Holdings</h2>
        <span className="num text-sm text-sub">Total {money(total)}</span>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {holdings.map((h, i) => (
          <div key={h.symbol} className="flex items-center gap-2 rounded-lg border border-line bg-bg px-3 py-2">
            <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: PALETTE[i % PALETTE.length] }} />
            <span className={`w-16 shrink-0 font-mono font-semibold ${failed.includes(h.symbol) ? "text-down line-through" : ""}`}>{h.symbol}</span>
            <span className="text-muted">$</span>
            <input type="number" min={0} step={1} inputMode="numeric" value={h.amount} aria-label={`Amount in ${h.symbol}`}
              onChange={(e) => onChange(holdings.map((x, j) => (j === i ? { ...x, amount: Math.max(0, Math.round(Number(e.target.value) || 0)) } : x)))}
              className="num w-full min-w-0 bg-transparent outline-none" />
            <span className="num shrink-0 text-xs text-muted">{total ? pct(h.amount / total, 0) : ""}</span>
            <button onClick={() => onChange(holdings.filter((_, j) => j !== i))} aria-label={`Remove ${h.symbol}`} className="px-1 text-muted hover:text-down print:hidden">×</button>
          </div>
        ))}
      </div>
      <div className="mt-3 max-w-md print:hidden">
        <TickerPicker disabled={holdings.length >= 15} placeholder={holdings.length >= 15 ? "15 holdings max" : "Add a holding (starts at $10,000)"}
          onAdd={(s) => !holdings.some((h) => h.symbol === s) && onChange([...holdings, { symbol: s, amount: 10_000 }])} />
      </div>
      {failed.length > 0 && <p className="mt-2 text-sm text-down">No price data for {failed.join(", ")}; left out of the report.</p>}
    </section>
  );
}

type Analysis = { report: ReturnType<typeof buildReport>; backtest: ReturnType<typeof backtestVaR>; stress: NonNullable<ReturnType<typeof replay>>[]; betas: Record<string, number> };

function Report({ a, holdings, profiles, lookback, shock, setShock }: { a: Analysis; holdings: Holding[]; profiles: Profile[]; lookback: string; shock: number; setShock: (n: number) => void }) {
  const { report: r, stress, backtest } = a;
  const worstCrash = [...stress].sort((x, y) => x.pct - y.pct)[0];
  const hypo = marketShock(holdings, a.betas, shock / 100);
  const color = (s: string) => PALETTE[holdings.findIndex((h) => h.symbol === s) % PALETTE.length];
  const growth = thin(r.series.map((x) => ({ date: x.date, Portfolio: Math.round(x.value) })), 400);
  const sectorTotals: Record<string, number> = {};
  for (const h of holdings) {
    const pr = profiles.find((x) => x.symbol === h.symbol);
    const sum = pr ? Object.values(pr.sectors).reduce((x, y) => x + y, 0) : 0;
    if (pr) for (const [k, v] of Object.entries(pr.sectors)) sectorTotals[k] = (sectorTotals[k] ?? 0) + (h.amount / r.total) * (v / (sum || 1));
  }
  const topSector = profiles.length ? Math.max(0, ...Object.values(sectorTotals)) : null;
  const health = portfolioHealth({ var95Pct: r.var95 / r.total, maxDrawdown: r.maxDrawdown, effectiveN: r.effectiveN, topSector, zone: backtest?.zone ?? null, worstCrashPct: worstCrash?.pct ?? null });

  return (
    <div className="space-y-10">
      <section className="grid items-center gap-6 rounded-3xl border border-line bg-surface p-6 sm:grid-cols-[auto_minmax(0,1fr)] sm:p-8">
        <div className="flex justify-center"><Gauge health={health} /></div>
        <div className="min-w-0">
          <span className="eyebrow">Diagnosis</span>
          <p className="mt-2 font-display text-2xl font-bold leading-tight tracking-tight sm:text-[28px]">
            On a bad day (1 in 20) this {money(r.total)} portfolio loses about {money(r.var95)}.
            {worstCrash && <> A repeat of the {worstCrash.name.replace(/^\d{4}(–\d{2})? /, "")} would cost {money(-worstCrash.loss)}.</>}
          </p>
          <div className="mt-4"><Findings items={health.findings} /></div>
          <p className="mt-3 text-xs text-muted">Based on {r.lookbackDays} trading days, {fmt(r.from)} – {fmt(r.to)} ({lookback} lookback), applying today&apos;s holdings to every past day.</p>
        </div>
      </section>

      <section>
        <Monitor vitals={[
          { label: "1-day VaR 95%", value: money(r.var95), sub: `${pct(r.var95 / r.total)} · 1 day in 20`, status: r.var95 / r.total > 0.025 ? "bad" : r.var95 / r.total > 0.015 ? "warn" : "ok", tip: "Value at Risk: about 1 trading day in 20 loses at least this much." },
          { label: "1-day VaR 99%", value: money(r.var99), sub: `${pct(r.var99 / r.total)} · 1 day in 100`, status: r.var99 / r.total > 0.04 ? "bad" : r.var99 / r.total > 0.025 ? "warn" : "ok", tip: "About 1 trading day in 100 loses at least this much." },
          { label: "Expected shortfall", value: money(r.es95), sub: "average of the worst 5%", status: "ok", tip: "When a 1-in-20 bad day does happen, the average loss on those days." },
          { label: "Volatility", value: pct(r.volatility), sub: "per year", status: r.volatility > 0.3 ? "bad" : r.volatility > 0.18 ? "warn" : "ok" },
          { label: "Beta", value: num(r.beta), sub: "vs S&P 500", status: r.beta != null && r.beta > 1.3 ? "warn" : "ok" },
          { label: "Worst drawdown", value: pct(r.maxDrawdown), sub: `in ${lookback}`, status: r.maxDrawdown < -0.35 ? "bad" : r.maxDrawdown < -0.2 ? "warn" : "ok" },
        ]} />
        <Explain>
          <p><b>Value at Risk (VaR)</b> is the standard number risk teams report: &quot;on 95% of days we lose less than this.&quot; It is measured here by <b>historical simulation</b>: today&apos;s holdings are applied to every day in the lookback and the 5th-worst percentile is taken. The 10-day 99% VaR banks report to regulators would be about {money(r.var10d99)} (1-day × √10).</p>
          <p>VaR says nothing about <i>how bad</i> the worst days get. That&apos;s why <b>expected shortfall</b> exists, and why regulators have shifted toward it. For comparison, the bell-curve (parametric) VaR is {money(r.paramVar95)}; if it&apos;s lower than the historical number, real returns have fatter tails than a bell curve assumes.</p>
          <p>Worst single day in the window: {signedPct(r.worstDay.ret)} on {fmt(r.worstDay.date)} ({money(r.worstDay.ret * r.total)}).</p>
        </Explain>
      </section>

      <section>
        <span className="eyebrow">Stress tests</span>
        <h2 className="mt-1 text-2xl font-bold">Today&apos;s portfolio through past crises</h2>
        <p className="mt-1 text-sm text-sub">Buy today&apos;s holdings at each crisis&apos;s peak and hold to its bottom. Gray marks show the S&P 500 over the same window.</p>
        <div className="mt-4 space-y-3">
          {stress.map((s) => {
            const scale = Math.max(...stress.map((x) => Math.max(Math.abs(x.pct), Math.abs(x.market ?? 0))), 0.01);
            return (
              <div key={s.id} className="grid grid-cols-[minmax(0,13rem)_minmax(0,1fr)_6.5rem] items-center gap-3 text-sm max-sm:grid-cols-[minmax(0,1fr)_6rem]">
                <span className="max-sm:col-span-2" title={s.note}>{s.name}{s.proxied.length > 0 && <span className="text-muted"> *</span>}</span>
                <div className="relative h-6 rounded bg-bg">
                  <div className="absolute inset-y-0 left-0 rounded" style={{ width: `${(Math.abs(Math.min(s.pct, 0)) / scale) * 100}%`, background: "var(--color-down)" }} />
                  {s.market != null && <div className="absolute inset-y-[-3px] w-0.5 bg-sub" style={{ left: `${(Math.abs(Math.min(s.market, 0)) / scale) * 100}%` }} title={`S&P 500 ${signedPct(s.market)}`} />}
                  {s.pct > 0 && <span className="absolute left-1 top-0.5 text-xs text-up">gained</span>}
                </div>
                <span className="num text-right"><b>{money(s.loss)}</b> <span className="text-muted">{signedPct(s.pct, 0)}</span></span>
              </div>
            );
          })}
        </div>
        {stress.some((s) => s.proxied.length) && <p className="mt-2 text-xs text-muted">* Some holdings weren&apos;t trading yet, so they&apos;re estimated as their beta × the S&P 500 move (a standard proxy). {[...new Set(stress.flatMap((s) => s.proxied))].join(", ")}.</p>}

        <div className="mt-6 rounded-xl border border-line bg-surface p-4">
          <label htmlFor="shock" className="flex flex-wrap items-baseline justify-between gap-2 font-medium">
            <span>What if the S&P 500 fell <span className="num">{Math.abs(shock)}%</span> tomorrow?</span>
            <span className="num text-lg"><b className="text-down">{money(hypo.loss)}</b> <span className="text-sm text-muted">{signedPct(hypo.loss / r.total, 1)}</span></span>
          </label>
          <input id="shock" type="range" min={-50} max={-5} step={5} value={shock} onChange={(e) => setShock(Number(e.target.value))} className="mt-3 w-full accent-[var(--color-down)] print:hidden" />
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-sub">
            {hypo.perHolding.sort((x, y) => x.change - y.change).map((h) => <span key={h.symbol} className="num"><b className="font-mono text-fg">{h.symbol}</b> {money(h.change)}</span>)}
          </div>
          <p className="mt-2 text-xs text-muted">Each holding moves by its beta × the market drop. Real crashes don&apos;t follow beta exactly; that&apos;s why the historical replays above matter.</p>
        </div>
      </section>

      <section className="grid gap-10 lg:grid-cols-2">
        <div>
          <span className="eyebrow">Anatomy</span>
          <h2 className="mt-1 text-2xl font-bold">Where the risk comes from</h2>
          <p className="mt-1 text-sm text-sub">Share of the money vs. share of the portfolio&apos;s ups and downs.</p>
          <div className="mt-4 space-y-3">
            {[...r.contributions].sort((x, y) => y.risk - x.risk).map((c) => (
              <div key={c.symbol} className="text-sm">
                <div className="flex justify-between"><span className="font-mono font-semibold">{c.symbol}</span><span className="num text-sub">{pct(c.money, 0)} of money · <b className="text-fg">{pct(c.risk, 0)} of risk</b></span></div>
                <div className="mt-1 h-2 rounded bg-bg"><div className="h-2 rounded bg-muted" style={{ width: `${Math.max(0, c.money) * 100}%` }} /></div>
                <div className="mt-0.5 h-2 rounded bg-bg"><div className="h-2 rounded" style={{ width: `${Math.max(0, Math.min(1, c.risk)) * 100}%`, background: color(c.symbol) }} /></div>
              </div>
            ))}
          </div>
          <Explain>
            <p>A holding&apos;s risk share depends on how much it swings <i>and</i> how it moves with everything else. A volatile stock that moves with the rest takes a bigger slice of the risk than of the money; a holding that moves against the rest can have a tiny or even negative share, meaning it&apos;s reducing risk. This is <b>risk contribution</b> (Euler allocation of volatility), what risk teams use to say where risk is concentrated.</p>
            <p>Your portfolio acts like about <b>{num(r.effectiveN, 1)}</b> equally sized positions (effective number of holdings).</p>
          </Explain>
        </div>
        <Exposure holdings={holdings} profiles={profiles} />
      </section>

      {backtest && (
        <section>
          <span className="eyebrow">Lab results</span>
          <h2 className="mt-1 text-2xl font-bold">Would this risk model have worked?</h2>
          <p className="mt-1 text-sm text-sub">
            Each day of the last year, VaR is estimated from the year before it, then compared with what actually happened. At 99% you&apos;d expect about {num(backtest.expected, 1)} breaches.
          </p>
          <div className="mt-3 flex flex-wrap gap-3 text-sm">
            <span className="rounded-lg border border-line px-3 py-1.5"><b className="num">{backtest.breaches}</b> breaches in {backtest.days.length} days</span>
            <span className={`rounded-lg px-3 py-1.5 font-medium ${backtest.zone === "green" ? "bg-up/15 text-up" : backtest.zone === "yellow" ? "bg-warn/15 text-warn" : "bg-down/15 text-down"}`}>
              Basel traffic light: {backtest.zone === "green" ? "Green ✓" : backtest.zone === "yellow" ? "Yellow ⚠" : "Red ✕"}
            </span>
            <span className={`rounded-lg px-3 py-1.5 ${backtest.kupiecPass ? "bg-up/15 text-up" : "bg-down/15 text-down"}`}>
              Kupiec test: {backtest.kupiecPass ? "pass ✓" : "fail ✕"} <span className="text-muted">(LR {num(backtest.kupiecLR, 2)} vs 3.84)</span>
            </span>
          </div>
          <BacktestChart days={backtest.days} />
          <Explain>
            <p>Banks must backtest their VaR models. Under the <b>Basel traffic-light</b> rules (250 days, 99% VaR), 0–4 breaches is green, 5–9 yellow (extra capital required), 10 or more red (the model is considered broken). <b>Kupiec&apos;s test</b> checks whether the breach count is statistically consistent with 1%; too <i>few</i> breaches also fails, because it means the model overstates risk.</p>
            <p>Breaches tend to cluster in calm-to-crisis switches: the model learned from a quiet year and then markets got rough. That&apos;s the core weakness of historical VaR.</p>
          </Explain>
        </section>
      )}

      <section>
        <span className="eyebrow">History</span>
        <h2 className="mt-1 text-2xl font-bold">{money(r.total)} held through the lookback</h2>
        <TimeChart rows={growth} lines={[{ key: "Portfolio", color: PALETTE[0] }]} format="money" height={260} />
      </section>

      <p className="text-xs text-muted">Method: historical simulation on daily adjusted closes from Yahoo Finance, today&apos;s weights held constant (daily rebalanced). Crash replays are buy-and-hold. For learning and research; not investment advice.</p>
    </div>
  );
}

function Exposure({ holdings, profiles }: { holdings: Holding[]; profiles: Profile[] }) {
  const total = holdings.reduce((s, h) => s + h.amount, 0);
  const classes: Record<string, number> = {};
  const sectors: Record<string, number> = {};
  let unknown = 0;
  for (const h of holdings) {
    const pr = profiles.find((x) => x.symbol === h.symbol);
    const w = h.amount / total;
    if (!pr) { unknown += w; continue; }
    classes[pr.assetClass] = (classes[pr.assetClass] ?? 0) + w;
    const sum = Object.values(pr.sectors).reduce((a, b) => a + b, 0);
    for (const [sec, v] of Object.entries(pr.sectors)) sectors[sec] = (sectors[sec] ?? 0) + (w * v) / (sum || 1);
  }
  const rows = (o: Record<string, number>) => Object.entries(o).sort((a, b) => b[1] - a[1]);
  const top = rows(sectors)[0];
  return (
    <div>
      <span className="eyebrow">Exposure</span>
      <h2 className="mt-1 text-2xl font-bold">What you actually own</h2>
      <p className="mt-1 text-sm text-sub">By asset class, and by sector looking through funds to what they hold.</p>
      {!profiles.length ? <p className="mt-4 text-sm text-muted">Loading…</p> : (
        <>
          <Bars title="Asset class" rows={rows(classes)} />
          {Object.keys(sectors).length > 0 && <Bars title="Stock sectors (share of total portfolio)" rows={rows(sectors).slice(0, 8)} />}
          {top && top[1] > 0.35 && <p className="mt-3 text-sm text-warn">Concentration: {pct(top[1], 0)} of the whole portfolio is in {top[0]}.</p>}
          {unknown > 0.001 && <p className="mt-2 text-xs text-muted">{pct(unknown, 0)} couldn&apos;t be classified.</p>}
        </>
      )}
    </div>
  );
}

function Bars({ title, rows }: { title: string; rows: [string, number][] }) {
  return (
    <div className="mt-4">
      <h3 className="text-sm font-medium text-sub">{title}</h3>
      <div className="mt-2 space-y-1.5">
        {rows.map(([k, v]) => (
          <div key={k} className="grid grid-cols-[minmax(0,11rem)_minmax(0,1fr)_3rem] items-center gap-3 text-sm">
            <span className="truncate">{k}</span>
            <div className="h-2.5 rounded bg-bg"><div className="h-2.5 rounded bg-[var(--c-blue)]" style={{ width: `${Math.min(1, v) * 100}%` }} /></div>
            <span className="num text-right text-sub">{pct(v, 0)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Fig({ label, value, sub, tip }: { label: string; value: string; sub: string; tip: string }) {
  return (
    <div className="bg-surface p-3.5" title={tip}>
      <span className="cursor-help text-xs text-sub underline decoration-dotted underline-offset-4">{label}</span>
      <b className="num mt-1 block text-xl font-semibold">{value}</b>
      <span className="text-xs text-muted">{sub}</span>
    </div>
  );
}

function Explain({ children }: { children: React.ReactNode }) {
  return (
    <details className="mt-4 rounded-lg border border-line bg-surface/60 px-4 py-3 text-sm text-sub print:hidden [&_p]:mt-2 [&_p:first-of-type]:mt-0">
      <summary className="cursor-pointer font-medium text-fg">What this means</summary>
      <div className="mt-2">{children}</div>
    </details>
  );
}

function Empty({ text }: { text: string }) {
  return <div className="rounded-xl border border-dashed border-line p-8 text-center text-sub">{text}</div>;
}

const fmt = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

function useFetch<T>(url: string | null) {
  const [state, setState] = useState<{ data?: T; loading: boolean; error?: string }>({ loading: !!url });
  useEffect(() => {
    if (!url) { setState({ loading: false }); return; }
    const ctrl = new AbortController();
    setState((s) => ({ data: s.data, loading: true }));
    fetch(url, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: T) => setState({ data, loading: false }))
      .catch((e) => { if (e.name !== "AbortError") setState({ loading: false, error: String(e) }); });
    return () => ctrl.abort();
  }, [url]);
  return state;
}
