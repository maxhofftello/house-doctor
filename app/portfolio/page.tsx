"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { money } from "@/lib/market-format";
import { PORTFOLIO_TEMPLATES, type Portfolio, deletePortfolio, loadPortfolios, newPortfolio, savePortfolio } from "@/lib/portfolios";

export default function RiskHome() {
  const router = useRouter();
  const [list, setList] = useState<Portfolio[] | null>(null);
  const [name, setName] = useState("");
  useEffect(() => setList(loadPortfolios()), []);

  function open(p: Portfolio) {
    savePortfolio(p);
    router.push(`/portfolio/${p.id}`);
  }

  return (
    <div className="space-y-10">
      <section className="max-w-3xl">
        <span className="eyebrow">Portfolio checkup</span>
        <h1 className="mt-1 text-4xl font-bold sm:text-5xl">How healthy is your portfolio?</h1>
        <p className="mt-2 text-lg text-sub">
          Enter any portfolio and get the risk report a bank&apos;s risk team would run: Value at Risk, stress tests through
          seven real crises, what drives your risk, sector exposure, and a regulatory-style test of the model itself.
        </p>
      </section>

      <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <form
          onSubmit={(e) => { e.preventDefault(); if (name.trim()) open(newPortfolio(name.trim())); }}
          className="space-y-3 rounded-2xl border border-line bg-surface p-5"
        >
          <h2 className="text-lg font-semibold">New portfolio</h2>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="e.g. My Robinhood account" aria-label="Portfolio name" className="w-full rounded-lg border border-line bg-bg px-3 py-2.5 text-base outline-none focus:border-accent" />
          <button disabled={!name.trim()} className="rounded-xl bg-accent px-4 py-2.5 font-semibold text-white disabled:opacity-40">Create and add holdings</button>
        </form>
        <div>
          <h2 className="text-lg font-semibold">Or start from an example</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
            {PORTFOLIO_TEMPLATES.map((t) => (
              <button key={t.name} onClick={() => open(newPortfolio(t.name, t.holdings))} className="rounded-xl border border-dashed border-line p-4 text-left hover:border-accent hover:bg-surface">
                <b>{t.name}</b>
                <span className="mt-1 block text-sm text-sub">{t.why}</span>
                <span className="mt-2 block font-mono text-xs text-muted">{t.holdings.map((h) => h.symbol).join(" · ")}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {list && list.length > 0 && (
        <section>
          <h2 className="text-lg font-semibold">Your portfolios</h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((p) => (
              <li key={p.id} className="flex items-start justify-between gap-3 rounded-xl border border-line bg-surface p-4">
                <Link href={`/portfolio/${p.id}`} className="min-w-0">
                  <b className="block truncate">{p.name}</b>
                  <span className="num text-sm text-sub">{money(p.holdings.reduce((s, h) => s + h.amount, 0))} · {p.holdings.length} holdings</span>
                </Link>
                <button onClick={() => { deletePortfolio(p.id); setList(loadPortfolios()); }} className="text-xs text-muted hover:text-down">Delete</button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
