"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { RateChart } from "@/components/charts";
import { Ecg, Findings, Gauge, HealthPill } from "@/components/clinic";
import { type Rates, loadRates } from "@/lib/data";
import { compact, money, pct, signedMoney } from "@/lib/format";
import { dealHealth } from "@/lib/health";
import type { MarketRow } from "@/app/api/markets/route";

const EXAMPLES = [["78704", "Austin, TX"], ["38118", "Memphis, TN"], ["44109", "Cleveland, OH"], ["89101", "Las Vegas, NV"]] as const;

const DEPARTMENTS = [
  { href: "/analyze", n: "01", title: "Property checkup", body: "Health score, vital signs, financing options, taxes, six stress tests and 4,000 simulated futures for a rental in any US ZIP code." },
  { href: "/markets", n: "02", title: "Market scan", body: "All 28,000 ZIP codes examined at this week's mortgage rate and ranked by health, so you know where to look first." },
  { href: "/portfolio", n: "03", title: "Portfolio checkup", body: "Stocks, ETFs and crypto: daily risk in dollars, seven real crashes replayed on your holdings, and what's driving your risk." },
  { href: "/compare", n: "04", title: "Second opinion", body: "Same cash, same years: a rental vs. the S&P 500, a 60/40 mix, bonds, gold or your own picks, side by side." },
] as const;

type MarketsResp = { rate: number; considered: number; positive: number; rows: MarketRow[] };

export default function Home() {
  const router = useRouter();
  const [zip, setZip] = useState("");
  const [rates, setRates] = useState<{ rate30: number; date: string; rows: Rates["rows"] } | null>(null);
  const [mk, setMk] = useState<MarketsResp | null>(null);
  useEffect(() => {
    loadRates().then(setRates);
    fetch("/api/markets?realRent=1&limit=5&sort=health&maxPrice=400000").then((r) => r.json()).then(setMk).catch(() => {});
  }, []);
  const patient = mk?.rows[0];
  const ph = patient ? dealHealth({ cashFlow: patient.cashFlow, rent: patient.rent, dscr: patient.dscr, breakEven: patient.breakEven, pLoss: null, crashDrop: patient.crash, rentRatio: patient.rentRatio }) : null;
  const yearAgo = rates ? rates.rows.find((r) => r[0] >= `${Number(rates.date.slice(0, 4)) - 1}${rates.date.slice(4)}`)?.[1] ?? null : null;

  return (
    <div className="space-y-24">
      {/* Hero: the pitch on the left, a live patient chart on the right. */}
      <section className="grid items-center gap-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <div>
          <span className="eyebrow">Investment checkups</span>
          <h1 className="mt-3 text-[clamp(2.6rem,6vw,4.4rem)] font-extrabold leading-[0.98] tracking-[-0.04em]">
            Every investment deserves a <span className="relative whitespace-nowrap text-accent">checkup.<Ecg className="absolute -bottom-3 left-0 w-full" color="var(--color-pulse)" width={300} height={18} /></span>
          </h1>
          <p className="mt-8 max-w-xl text-lg leading-relaxed text-sub">
            House Doctor examines rental properties and stock portfolios the way a bank&apos;s risk team would: a health score, vital signs,
            stress tests through real crises, and a prognosis from thousands of simulated futures.
          </p>
          <form onSubmit={(e) => { e.preventDefault(); if (/^\d{5}$/.test(zip)) router.push(`/analyze?zip=${zip}`); }}
            className="mt-8 flex max-w-lg items-center gap-2 rounded-2xl border border-line bg-surface p-2 shadow-[var(--shadow-lg)]">
            <input value={zip} onChange={(e) => setZip(e.target.value.replace(/\D/g, "").slice(0, 5))} inputMode="numeric" placeholder="ZIP code of a property" aria-label="ZIP code"
              className="num w-full min-w-0 bg-transparent px-3 py-2 text-lg outline-none placeholder:text-muted" />
            <button disabled={zip.length !== 5} className="shrink-0 rounded-xl bg-accent px-5 py-3 font-semibold text-white transition-opacity disabled:opacity-35">Start checkup</button>
          </form>
          <p className="mt-3 text-sm text-muted">
            Or try {EXAMPLES.map(([z, name], i) => (
              <span key={z}>{i > 0 && " · "}<button onClick={() => router.push(`/analyze?zip=${z}`)} className="font-medium text-sub underline decoration-line underline-offset-4 hover:text-fg">{name}</button></span>
            ))}
          </p>
        </div>

        <div className="overflow-hidden rounded-3xl border border-line bg-surface shadow-[var(--shadow-lg)]">
          <div className="flex items-center justify-between bg-monitor px-6 py-3 text-white">
            <span className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-[#8fb0c6]"><span className="blip h-2 w-2 rounded-full bg-pulse" />Live checkup · this week&apos;s top market</span>
            <Ecg width={110} height={22} />
          </div>
          {patient && ph ? (
            <div className="p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm text-muted">Patient</p>
                  <p className="font-display text-2xl font-bold">{patient.city}, {patient.state} <span className="text-base font-medium text-muted">{patient.zip}</span></p>
                  <p className="text-sm text-sub">Typical {compact(patient.value)} home renting for {money(patient.rent)}</p>
                </div>
              </div>
              <div className="mt-4 grid items-center gap-5 sm:grid-cols-[auto_minmax(0,1fr)]">
                <Gauge health={ph} size={200} />
                <Findings items={ph.findings} max={3} />
              </div>
              <div className="num mt-5 grid grid-cols-3 gap-3 border-t border-line pt-4 text-sm">
                <div><p className="text-xs text-muted">Cash flow</p><p className="font-mono text-lg font-semibold text-up">{signedMoney(patient.cashFlow)}</p></div>
                <div><p className="text-xs text-muted">Cash on cash</p><p className="font-mono text-lg font-semibold">{pct(patient.cashOnCash)}</p></div>
                <div><p className="text-xs text-muted">2008 crash</p><p className={`font-mono text-lg font-semibold ${patient.crash != null && patient.crash < -0.4 ? "text-down" : ""}`}>{patient.crash != null ? pct(patient.crash, 0) : "–"}</p></div>
              </div>
              <Link href={`/analyze?zip=${patient.zip}`} className="mt-5 block rounded-xl bg-accent-soft px-4 py-3 text-center font-semibold text-accent hover:bg-accent hover:text-white">See the full checkup →</Link>
            </div>
          ) : <div className="h-96 animate-pulse bg-elevated" />}
        </div>
      </section>

      {/* Departments */}
      <section>
        <span className="eyebrow">Departments</span>
        <h2 className="mt-2 max-w-2xl text-4xl font-bold leading-tight">Four ways to find out what an investment could cost you.</h2>
        <div className="mt-10 grid gap-px overflow-hidden rounded-3xl border border-line bg-line sm:grid-cols-2">
          {DEPARTMENTS.map((d) => (
            <Link key={d.href} href={d.href} className="group bg-surface p-8 transition-colors hover:bg-accent-soft">
              <span className="font-mono text-sm text-muted">{d.n}</span>
              <h3 className="mt-3 text-2xl font-bold group-hover:text-accent">{d.title}</h3>
              <p className="mt-2 max-w-md text-sub">{d.body}</p>
              <span className="mt-5 inline-block font-semibold text-accent">Open <span className="inline-block transition-transform group-hover:translate-x-1">→</span></span>
            </Link>
          ))}
        </div>
      </section>

      {/* Mortgage-rate "blood pressure" + healthiest markets */}
      <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="rounded-3xl bg-monitor p-6 text-white sm:p-8">
          <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#8fb0c6]">The market&apos;s blood pressure</span>
          <h2 className="mt-2 text-3xl font-bold text-white">30-year mortgage rate</h2>
          <div className="mt-4 flex items-end gap-4">
            <span className="font-display text-6xl font-bold tracking-tight text-screen">{rates ? `${rates.rate30.toFixed(2)}%` : "–"}</span>
            {rates && yearAgo != null && <span className="pb-2 text-sm text-[#9fb3c4]">{rates.rate30 >= yearAgo ? "up" : "down"} from {yearAgo.toFixed(2)}% a year ago</span>}
          </div>
          <div className="mt-4 [--chart-grid:#1c3247] [--chart-axis:#7f97ab] [--color-accent:#5eead4]">{rates && <RateChart rows={rates.rows} />}</div>
          {mk && <p className="mt-3 text-[#9fb3c4]">At this rate, a typical home under $400K cash flows as a rental in only <b className="text-white">{pct(mk.positive / Math.max(1, mk.considered), 0)}</b> of ZIP codes with real rent data.</p>}
        </div>

        <div className="rounded-3xl border border-line bg-surface p-6 sm:p-8">
          <span className="eyebrow">Healthiest markets this week</span>
          <h2 className="mt-2 text-3xl font-bold">Under $400K, ranked by health</h2>
          <ol className="mt-5 divide-y divide-line">
            {mk?.rows.map((r, i) => (
              <li key={r.zip}>
                <Link href={`/analyze?zip=${r.zip}`} className="flex items-center gap-4 py-3.5 hover:text-accent">
                  <span className="w-5 font-mono text-sm text-muted">{i + 1}</span>
                  <span className="min-w-0 flex-1"><b className="block truncate">{r.city}, {r.state}</b><span className="text-sm text-muted">{compact(r.value)} home · {money(r.rent)} rent</span></span>
                  <span className="num text-right font-mono font-semibold text-up">{signedMoney(r.cashFlow)}<span className="block text-xs font-normal text-muted">per month</span></span>
                  <HealthPill score={r.health} grade={r.grade} />
                </Link>
              </li>
            ))}
          </ol>
          <Link href="/markets" className="mt-4 inline-block font-semibold text-accent hover:underline">Scan all 28,000 ZIP codes →</Link>
        </div>
      </section>
    </div>
  );
}
