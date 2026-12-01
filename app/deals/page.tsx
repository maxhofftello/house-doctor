"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { metrics, project, simulate } from "@/lib/deal";
import { HealthPill } from "@/components/clinic";
import { dealHealth } from "@/lib/health";
import { money, pct, signedMoney } from "@/lib/format";
import { type SavedDeal, deleteDeal, loadDeals } from "@/lib/saved";

export default function Deals() {
  const [deals, setDeals] = useState<SavedDeal[] | null>(null);
  useEffect(() => setDeals(loadDeals()), []);
  const rows = useMemo(() => (deals ?? []).map((d) => {
    const m = metrics(d.inputs);
    const h = dealHealth({ cashFlow: m.monthly.cashFlow, rent: d.inputs.rent + d.inputs.otherIncome, dscr: m.dscr, breakEven: m.breakEvenOccupancy, pLoss: simulate(d.inputs, null, 800).pLoss, crashDrop: null, rentRatio: d.inputs.rent / d.inputs.price });
    return { d, m, p: project(d.inputs), h };
  }), [deals]);

  if (!deals) return null;
  if (!deals.length) return (
    <div className="mx-auto max-w-md space-y-3 py-16 text-center">
      <h1 className="text-3xl font-bold">No patients yet</h1>
      <p className="text-sub">Give a property a checkup and press &quot;Save deal&quot;. Saved properties show up here side by side.</p>
      <Link href="/analyze" className="inline-block rounded-lg bg-accent px-5 py-2.5 font-semibold text-white">Start a checkup</Link>
    </div>
  );

  const best = (f: (r: (typeof rows)[number]) => number) => rows.reduce((a, b) => (f(b) > f(a) ? b : a)).d.id;
  const bestCF = best((r) => r.m.monthly.cashFlow);
  const bestIRR = best((r) => r.p.irr ?? -Infinity);
  const bestCoC = best((r) => r.m.cashOnCash);

  return (
    <div className="space-y-6">
      <div>
        <span className="eyebrow">My patients</span>
        <h1 className="mt-1 text-4xl font-bold">Saved properties</h1>
        <p className="mt-1 text-sub">Side by side. The best in each column is highlighted. Saved in this browser.</p>
      </div>
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="num w-full min-w-[760px] text-sm">
          <thead className="bg-surface text-left text-muted">
            <tr><th className="px-4 py-2.5 font-medium">Health</th><th className="px-3 py-2.5 font-medium">Property</th><th className="px-3 font-medium">Price</th><th className="px-3 font-medium">Rent</th><th className="px-3 font-medium">Cash flow /mo</th><th className="px-3 font-medium">Cash on cash</th><th className="px-3 font-medium">Cap rate</th><th className="px-3 font-medium">IRR</th><th className="px-3 font-medium">Cash to buy</th><th /></tr>
          </thead>
          <tbody>
            {rows.map(({ d, m, p, h }) => (
              <tr key={d.id} className="border-t border-line">
                <td className="px-4 py-3"><HealthPill score={h.score} grade={h.grade} /></td>
                <td className="px-3 py-3"><Link href={`/analyze?${d.zip ? `zip=${d.zip}&` : ""}id=${d.id}`} className="font-semibold hover:underline">{d.name}</Link><span className="block text-xs text-muted">{d.zip ?? ""}</span></td>
                <td className="px-3">{money(d.inputs.price)}</td>
                <td className="px-3">{money(d.inputs.rent)}</td>
                <td className={`px-3 ${d.id === bestCF ? "font-semibold text-up" : m.monthly.cashFlow < 0 ? "text-down" : ""}`}>{signedMoney(m.monthly.cashFlow)}</td>
                <td className={`px-3 ${d.id === bestCoC ? "font-semibold text-up" : ""}`}>{pct(m.cashOnCash)}</td>
                <td className="px-3">{pct(m.capRate)}</td>
                <td className={`px-3 ${d.id === bestIRR ? "font-semibold text-up" : ""}`}>{pct(p.irr)}</td>
                <td className="px-3">{money(m.cashInvested)}</td>
                <td className="px-3 text-right"><button onClick={() => { deleteDeal(d.id); setDeals(loadDeals()); }} className="text-xs text-muted hover:text-down">Delete</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
