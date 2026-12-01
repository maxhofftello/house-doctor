"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { loadRates } from "@/lib/data";

const EXAMPLES = [["78704", "Austin, TX"], ["38118", "Memphis, TN"], ["44109", "Cleveland, OH"], ["89101", "Las Vegas, NV"]] as const;

const TOOLS = [
  { href: "/analyze", title: "Rental analyzer", body: "Any US ZIP: cash flow, returns, 10-year projection, six stress tests including that ZIP's real 2008 crash, and the chance the deal loses money.", tag: "Real estate" },
  { href: "/markets", title: "Markets screener", body: "All 28,000 ZIP codes ranked by where a typical rental still makes money at this week's mortgage rate. Filter by state, price and crash history.", tag: "Real estate" },
  { href: "/portfolio", title: "Portfolio risk", body: "Stocks, ETFs and crypto: Value at Risk, your holdings replayed through 7 crises, what drives your risk, sector exposure, and a regulator-style model check.", tag: "Stocks & funds" },
  { href: "/compare", title: "Compare investments", body: "Same cash, same years: a rental vs. the S&P 500, Nasdaq, 60/40, bonds, gold or your own mix. Likely result, bad case, and chance of a loss.", tag: "Everything" },
] as const;

export default function Home() {
  const router = useRouter();
  const [zip, setZip] = useState("");
  const [rate, setRate] = useState<{ rate30: number; date: string } | null>(null);
  useEffect(() => { loadRates().then(setRate); }, []);

  return (
    <div className="space-y-14">
      <section className="grid items-center gap-10 pt-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div>
          <h1 className="text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">Know what can go wrong before you put money in.</h1>
          <p className="mt-5 max-w-xl text-lg text-sub">
            Rental properties, stocks, funds and crypto, analyzed the way professional risk teams do it: real local data, stress tests through real crises,
            and thousands of simulated futures that show the chance of losing money.
          </p>
          <form onSubmit={(e) => { e.preventDefault(); if (/^\d{5}$/.test(zip)) router.push(`/analyze?zip=${zip}`); }} className="mt-7 flex max-w-md gap-2">
            <input value={zip} onChange={(e) => setZip(e.target.value.replace(/\D/g, "").slice(0, 5))} inputMode="numeric" placeholder="Analyze a rental: ZIP code" aria-label="ZIP code"
              className="num w-full rounded-lg border border-line bg-surface px-4 py-3 text-lg outline-none focus:border-accent" />
            <button disabled={zip.length !== 5} className="shrink-0 rounded-lg bg-accent px-5 py-3 font-semibold text-bg disabled:opacity-40">Analyze</button>
          </form>
          <p className="mt-3 text-sm text-muted">
            Try {EXAMPLES.map(([z, name], i) => (
              <span key={z}>{i > 0 && " · "}<button onClick={() => router.push(`/analyze?zip=${z}`)} className="text-sub underline decoration-dotted underline-offset-4 hover:text-fg">{name}</button></span>
            ))}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Stat big="28,023" label="US ZIP codes with real home values" />
          <Stat big={rate ? `${rate.rate30.toFixed(2)}%` : "–"} label={rate ? `30-year mortgage rate, week of ${new Date(rate.date + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" })}` : "30-year mortgage rate"} />
          <Stat big="7" label="real market crises replayed on your portfolio" />
          <Stat big="4,000" label="simulated futures per rental deal" />
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        {TOOLS.map((t) => (
          <Link key={t.href} href={t.href} className="group rounded-2xl border border-line bg-surface p-6 hover:border-accent/70">
            <span className="text-xs font-medium uppercase tracking-wide text-accent">{t.tag}</span>
            <h2 className="mt-2 text-xl font-semibold group-hover:text-accent">{t.title} →</h2>
            <p className="mt-2 text-sub">{t.body}</p>
          </Link>
        ))}
      </section>
    </div>
  );
}

function Stat({ big, label }: { big: string; label: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-5">
      <b className="num block text-3xl font-semibold tracking-tight">{big}</b>
      <span className="mt-1 block text-sm text-sub">{label}</span>
    </div>
  );
}
