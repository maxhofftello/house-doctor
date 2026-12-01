"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { RateChart } from "@/components/charts";
import { type Rates, loadRates } from "@/lib/data";
import { compact, money, pct, signedMoney } from "@/lib/format";
import type { MarketRow } from "@/app/api/markets/route";

const EXAMPLES = [["78704", "Austin, TX"], ["38118", "Memphis, TN"], ["44109", "Cleveland, OH"], ["89101", "Las Vegas, NV"]] as const;

const TOOLS = [
  { href: "/analyze", title: "Rental analyzer", body: "Cash flow, returns, financing options, taxes, six stress tests and 4,000 simulated futures for any US ZIP.", tag: "Real estate", icon: "house" },
  { href: "/markets", title: "Markets screener", body: "Every ZIP code ranked by where a typical rental still makes money at this week's mortgage rate.", tag: "Real estate", icon: "grid" },
  { href: "/portfolio", title: "Portfolio risk", body: "Value at Risk, seven real crashes replayed on your holdings, what drives your risk, and a model check.", tag: "Stocks & funds", icon: "shield" },
  { href: "/compare", title: "Compare investments", body: "Same cash, same years: a rental vs. the S&P 500, 60/40, bonds, gold or your own mix.", tag: "Everything", icon: "bars" },
] as const;

type MarketsResp = { rate: number; considered: number; positive: number; rows: MarketRow[] };

export default function Home() {
  const router = useRouter();
  const [zip, setZip] = useState("");
  const [rates, setRates] = useState<{ rate30: number; date: string; rows: Rates["rows"] } | null>(null);
  const [mk, setMk] = useState<MarketsResp | null>(null);
  useEffect(() => {
    loadRates().then(setRates);
    fetch("/api/markets?realRent=1&limit=3&sort=cashflow&maxPrice=400000").then((r) => r.json()).then(setMk).catch(() => {});
  }, []);
  const yearAgo = rates ? rates.rows.find((r) => r[0] >= shiftYear(rates.date, -1))?.[1] ?? null : null;

  return (
    <div className="space-y-16">
      <section className="grid items-center gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-sub">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" /> Real data for 28,023 US ZIP codes, updated monthly
          </span>
          <h1 className="mt-5 text-[clamp(2.4rem,5vw,3.6rem)] font-semibold leading-[1.02] tracking-[-0.035em]">
            Know what can go wrong <span className="text-sub">before you put money in.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-sub">
            Rental properties, stocks, funds and crypto, analyzed the way professional risk teams do it: real local data,
            stress tests through real crises, and thousands of simulated futures.
          </p>
          <form onSubmit={(e) => { e.preventDefault(); if (/^\d{5}$/.test(zip)) router.push(`/analyze?zip=${zip}`); }}
            className="mt-8 flex max-w-lg items-center gap-2 rounded-2xl border border-line bg-surface p-2 shadow-[var(--shadow-lg)]">
            <svg aria-hidden width="20" height="20" viewBox="0 0 20 20" className="ml-2 shrink-0 text-muted"><path d="M10 18s6-5.2 6-10A6 6 0 0 0 4 8c0 4.8 6 10 6 10Z" fill="none" stroke="currentColor" strokeWidth="1.6" /><circle cx="10" cy="8" r="2.2" fill="currentColor" /></svg>
            <input value={zip} onChange={(e) => setZip(e.target.value.replace(/\D/g, "").slice(0, 5))} inputMode="numeric" placeholder="Enter a ZIP code to analyze a rental" aria-label="ZIP code"
              className="num w-full min-w-0 bg-transparent px-1 py-2 text-lg outline-none placeholder:text-muted" />
            <button disabled={zip.length !== 5} className="shrink-0 rounded-xl bg-fg px-5 py-3 font-semibold text-bg transition-opacity disabled:opacity-30">Analyze</button>
          </form>
          <p className="mt-3 text-sm text-muted">
            Try {EXAMPLES.map(([z, name], i) => (
              <span key={z}>{i > 0 && " · "}<button onClick={() => router.push(`/analyze?zip=${z}`)} className="font-medium text-sub hover:text-fg">{name}</button></span>
            ))}
          </p>
        </div>

        <div className="rounded-3xl border border-line bg-surface p-6 shadow-[var(--shadow-lg)]">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-sub">30-year mortgage rate</p>
              <p className="num mt-1 text-5xl font-semibold tracking-tight">{rates ? `${rates.rate30.toFixed(2)}%` : "–"}</p>
              {rates && <p className="mt-1 text-sm text-muted">Week of {fmtDate(rates.date)}{yearAgo != null && <> · {rates.rate30 >= yearAgo ? "up" : "down"} from {yearAgo.toFixed(2)}% a year ago</>}</p>}
            </div>
            <span className="rounded-full bg-accent-soft px-2.5 py-1 text-xs font-medium text-accent">Freddie Mac</span>
          </div>
          <div className="mt-4">{rates && <RateChart rows={rates.rows} />}</div>
          {mk && (
            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4">
              <div>
                <p className="num text-2xl font-semibold">{pct(mk.positive / Math.max(1, mk.considered), 0)}</p>
                <p className="text-sm text-sub">of homes under $400K cash flow at this rate</p>
              </div>
              <div>
                <p className="num text-2xl font-semibold">{mk.positive.toLocaleString()} <span className="text-base font-normal text-muted">of {mk.considered.toLocaleString()}</span></p>
                <p className="text-sm text-sub">ZIP codes with real rent data</p>
              </div>
            </div>
          )}
        </div>
      </section>

      <section>
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-2xl font-semibold tracking-tight">Four tools, one question: what could this cost me?</h2>
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {TOOLS.map((t) => (
            <Link key={t.href} href={t.href} className="group flex gap-5 rounded-2xl border border-line bg-surface p-6 transition-shadow hover:shadow-[var(--shadow-lg)]">
              <Icon name={t.icon} />
              <div className="min-w-0">
                <span className="text-xs font-semibold uppercase tracking-wider text-accent">{t.tag}</span>
                <h3 className="mt-1 text-lg font-semibold">{t.title} <span className="inline-block transition-transform group-hover:translate-x-1">→</span></h3>
                <p className="mt-1.5 text-sub">{t.body}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {mk && mk.rows.length > 0 && (
        <section>
          <h2 className="text-2xl font-semibold tracking-tight">Where rentals still work this week</h2>
          <p className="mt-1 text-sub">Top ZIP codes under $400K by monthly cash flow on a typical home, {mk.rate.toFixed(2)}% rate, 25% down.</p>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {mk.rows.map((r, i) => (
              <Link key={r.zip} href={`/analyze?zip=${r.zip}`} className="rounded-2xl border border-line bg-surface p-5 transition-shadow hover:shadow-[var(--shadow-lg)]">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-medium text-muted">#{i + 1}</span>
                  <span className="num text-sm text-muted">{r.zip}</span>
                </div>
                <p className="mt-2 text-lg font-semibold">{r.city}, {r.state}</p>
                <p className="num mt-3 text-3xl font-semibold text-up">{signedMoney(r.cashFlow)}<span className="text-base font-normal text-muted">/mo</span></p>
                <dl className="num mt-4 grid grid-cols-3 gap-2 border-t border-line pt-3 text-sm">
                  <div><dt className="text-xs text-muted">Home</dt><dd className="font-medium">{compact(r.value)}</dd></div>
                  <div><dt className="text-xs text-muted">Rent</dt><dd className="font-medium">{money(r.rent)}</dd></div>
                  <div><dt className="text-xs text-muted">2008 drop</dt><dd className={`font-medium ${r.crash != null && r.crash < -0.4 ? "text-down" : ""}`}>{r.crash != null ? pct(r.crash, 0) : "–"}</dd></div>
                </dl>
              </Link>
            ))}
          </div>
          <Link href="/markets" className="mt-5 inline-block font-medium text-accent hover:underline">See all markets →</Link>
        </section>
      )}
    </div>
  );
}

function Icon({ name }: { name: string }) {
  const paths: Record<string, React.ReactNode> = {
    house: <><path d="M4 11.5 12 5l8 6.5V20H4z" /><path d="M10 20v-5h4v5" /></>,
    grid: <><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></>,
    shield: <><path d="M12 3.5 19 6v5.5c0 4.2-3 7.4-7 9-4-1.6-7-4.8-7-9V6z" /><path d="m9 12 2.2 2.2L15.5 10" /></>,
    bars: <><path d="M5 20V12" /><path d="M10 20V6" /><path d="M15 20v-9" /><path d="M20 20V9" /></>,
  };
  return (
    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
      <svg aria-hidden width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
    </span>
  );
}

function fmtDate(d: string) {
  return new Date(d + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
function shiftYear(d: string, by: number) {
  return `${Number(d.slice(0, 4)) + by}${d.slice(4)}`;
}
