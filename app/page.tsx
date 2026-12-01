"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { loadRates } from "@/lib/data";

const EXAMPLES = [
  ["78704", "Austin, TX"],
  ["38118", "Memphis, TN"],
  ["44109", "Cleveland, OH"],
  ["89101", "Las Vegas, NV"],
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
          <h1 className="text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">Know if a rental deal works before you buy it, including what happens when things go wrong.</h1>
          <p className="mt-5 max-w-xl text-lg text-sub">
            Enter a ZIP code. Underwrite fills in real local rents, home values and today&apos;s mortgage rate, then shows your cash flow,
            your returns, six stress tests, and the chance the deal loses money across 4,000 simulated futures.
          </p>
          <form onSubmit={(e) => { e.preventDefault(); if (/^\d{5}$/.test(zip)) router.push(`/analyze?zip=${zip}`); }} className="mt-7 flex max-w-md gap-2">
            <input value={zip} onChange={(e) => setZip(e.target.value.replace(/\D/g, "").slice(0, 5))} inputMode="numeric" placeholder="ZIP code" aria-label="ZIP code"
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
          <Stat big="6" label="stress tests, including your ZIP's real 2008 crash" />
          <Stat big="4,000" label="simulated futures per deal" />
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {[
          ["The deal", "Monthly cash flow from rent down to what lands in your pocket, plus cap rate, cash-on-cash return, DSCR, break-even occupancy and the 1% rule."],
          ["The next 10 years", "Rent growth, appreciation, loan paydown and a sale at the end: total profit, IRR and equity multiple, year by year."],
          ["The risk", "Vacancy, rent drops, a big repair, tax and insurance spikes, a repeat of this ZIP's 2008 crash, and the probability of losing money."],
        ].map(([t, d]) => (
          <div key={t} className="rounded-xl border border-line bg-surface p-5">
            <h2 className="font-semibold">{t}</h2>
            <p className="mt-2 text-sm text-sub">{d}</p>
          </div>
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
