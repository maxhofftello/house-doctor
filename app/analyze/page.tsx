"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useDeferredValue, useEffect, useMemo, useState } from "react";
import { EquityChart, HistoryChart, OutcomeHistogram } from "@/components/charts";
import { DEFAULTS, type Inputs, areaDefaults, financingOptions, metrics, project, simulate, stressTests, taxPicture } from "@/lib/deal";
import { type ZipData, loadRates, loadZip } from "@/lib/data";
import { compact, money, pct, signedMoney, signedPct } from "@/lib/format";
import { loadDeals, saveDeal } from "@/lib/saved";

export default function AnalyzePage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface" />}>
      <Analyze />
    </Suspense>
  );
}

type Src = Partial<Record<keyof Inputs, string>>;

function Analyze() {
  const params = useSearchParams();
  const router = useRouter();
  const zipParam = params.get("zip") ?? "";
  const savedId = params.get("id");
  const [zipInput, setZipInput] = useState(zipParam);
  const [zip, setZip] = useState<ZipData | null | undefined>(undefined);
  const [inputs, setInputs] = useState<Inputs | null>(null);
  const [src, setSrc] = useState<Src>({});
  const [rateInfo, setRateInfo] = useState<{ rate30: number; date: string } | null>(null);
  const [name, setName] = useState("");
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    let live = true;
    (async () => {
      const [z, r] = await Promise.all([zipParam ? loadZip(zipParam) : Promise.resolve(null), loadRates()]);
      if (!live) return;
      setZip(z);
      setRateInfo(r);
      const saved = savedId ? loadDeals().find((d) => d.id === savedId) : undefined;
      if (saved) {
        setInputs(saved.inputs);
        setName(saved.name);
        setSrc({});
        return;
      }
      const price = z?.value ?? 300_000;
      const rent = z?.rent ?? Math.round(price * 0.007);
      const appreciation = z?.valueCagr != null ? Math.round(Math.min(4, Math.max(0, z.valueCagr * 100)) * 2) / 2 : DEFAULTS.appreciationPct;
      const area = areaDefaults(price, rent);
      setInputs({ ...DEFAULTS, price, rent, rate: r?.rate30 ?? 7, insurance: Math.round((price * 0.005) / 50) * 50, appreciationPct: appreciation, vacancyPct: area.vacancyPct, maintenancePct: area.maintenancePct });
      setSrc({
        price: z?.value ? "Zillow typical home value" : "example",
        rent: z?.rent ? (z.rentEstimated ? "estimate from local rent-to-price" : "Zillow typical rent") : "estimate",
        rate: r ? "Freddie Mac weekly average" : "example",
        appreciationPct: z?.valueCagr != null ? `ZIP's ${firstYear(z)}–now average ${pct(z.valueCagr)}, capped at 4%` : "national long-run",
        insurance: "0.5% of price estimate",
        taxPct: "US average; check county",
        ...(area.note ? { vacancyPct: area.note, maintenancePct: "raised for this area" } : {}),
      });
      setName(z ? `${z.city || "Rental"} ${z.zip}` : "My deal");
    })();
    return () => { live = false; };
  }, [zipParam, savedId]);

  const deferred = useDeferredValue(inputs);

  if (!inputs) {
    return zipParam || savedId ? <div className="h-96 animate-pulse rounded-2xl bg-surface" aria-label="Loading" /> : <ZipPrompt />;
  }

  const set = (k: keyof Inputs) => (v: number) => { setInputs({ ...inputs, [k]: v }); setSrc((s) => ({ ...s, [k]: undefined })); };

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <form onSubmit={(e) => { e.preventDefault(); if (/^\d{5}$/.test(zipInput)) router.push(`/analyze?zip=${zipInput}`); }} className="flex items-center gap-2">
            <input value={zipInput} onChange={(e) => setZipInput(e.target.value.replace(/\D/g, "").slice(0, 5))} inputMode="numeric" aria-label="ZIP code"
              className="num w-24 rounded-md border border-line bg-surface px-2 py-1 text-sm outline-none focus:border-accent" />
            <button className="text-sm text-sub hover:text-fg">Change ZIP</button>
          </form>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
            {zip ? <>{zip.city || "ZIP"} {zip.zip}<span className="text-sub">, {zip.state}</span></> : zipParam ? `ZIP ${zipParam}` : name}
          </h1>
          {zip ? <p className="text-sm text-sub">{zip.county}{zip.metro ? ` · ${zip.metro}` : ""}</p>
            : zipParam ? <p className="text-sm text-down">No Zillow data for {zipParam}. Using example numbers; enter the property&apos;s price and rent below.</p> : null}
          {zip?.rent && zip.value && (zip.rent > 15000 || (zip.value > 500000 && zip.rent / zip.value > 0.02)) && (
            <p className="mt-1 text-sm text-warn">Zillow&apos;s rent figure here looks unusual (often seasonal vacation rentals). Check real year-round listings and replace the rent below.</p>
          )}
        </div>
        {zip && <MarketChips z={zip} rate={rateInfo} />}
      </section>

      <div className="grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
        <aside className="order-2 lg:order-1">
          <Assumptions inputs={inputs} set={set} src={src} />
          <div className="mt-4 rounded-xl border border-line bg-surface p-4">
            <label className="block text-sm font-medium">Save this deal as
              <input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full rounded-lg border border-line bg-bg px-3 py-2 outline-none focus:border-accent" />
            </label>
            <button
              onClick={() => {
                const id = savedId ?? Math.random().toString(36).slice(2, 10);
                saveDeal({ id, name: name.trim() || "My deal", zip: zip?.zip ?? (zipParam || null), inputs });
                setSavedMsg("Saved to My deals");
                if (!savedId) router.replace(`/analyze?${zipParam ? `zip=${zipParam}&` : ""}id=${id}`);
              }}
              className="mt-3 w-full rounded-lg bg-accent px-4 py-2 font-semibold text-bg"
            >Save deal</button>
            {savedMsg && <p className="mt-2 text-sm text-up" role="status">{savedMsg} · <Link href="/deals" className="underline">compare deals</Link></p>}
          </div>
        </aside>
        <div className="order-1 min-w-0 lg:order-2">{deferred && <Results i={deferred} zip={zip ?? null} />}</div>
      </div>
    </div>
  );
}

function firstYear(z: ZipData) {
  return z.valueHistory[0]?.[0]?.slice(0, 4) ?? "2000";
}

function ZipPrompt() {
  const router = useRouter();
  const [zip, setZip] = useState("");
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (/^\d{5}$/.test(zip)) router.push(`/analyze?zip=${zip}`); }} className="mx-auto max-w-md space-y-3 py-16 text-center">
      <h1 className="text-3xl font-semibold tracking-tight">Where is the property?</h1>
      <div className="flex gap-2">
        <input value={zip} onChange={(e) => setZip(e.target.value.replace(/\D/g, "").slice(0, 5))} inputMode="numeric" placeholder="ZIP code" aria-label="ZIP code" className="num w-full rounded-lg border border-line bg-surface px-4 py-3 text-lg outline-none focus:border-accent" />
        <button disabled={zip.length !== 5} className="rounded-lg bg-accent px-5 font-semibold text-bg disabled:opacity-40">Analyze</button>
      </div>
    </form>
  );
}

function MarketChips({ z, rate }: { z: ZipData; rate: { rate30: number; date: string } | null }) {
  return (
    <div className="flex flex-wrap gap-2 text-sm">
      <Chip label="Typical home" value={compact(z.value)} sub={z.value1y != null ? `${signedPct(z.value1y)} 1yr` : ""} />
      <Chip label={z.rentEstimated ? "Typical rent (est.)" : "Typical rent"} value={money(z.rent)} sub={z.rent1y != null ? `${signedPct(z.rent1y)} 1yr` : ""} />
      {z.crash2008 && <Chip label="2008 crash here" value={pct(z.crash2008.drop, 0)} sub={z.crash2008.recovered ? `recovered ${z.crash2008.recovered.slice(0, 4)}` : "never recovered"} />}
      {rate && <Chip label="30-yr mortgage" value={`${rate.rate30.toFixed(2)}%`} sub="this week" />}
    </div>
  );
}

function Chip({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2">
      <span className="block text-xs text-muted">{label}</span>
      <b className="num font-semibold">{value}</b> <span className="num text-xs text-sub">{sub}</span>
    </div>
  );
}

// ------------------------------------------------------------------ assumptions panel

const GROUPS: { title: string; fields: [keyof Inputs, string, "$" | "%" | "yr", number?][] }[] = [
  { title: "Purchase & loan", fields: [["price", "Purchase price", "$", 1000], ["downPct", "Down payment", "%", 1], ["rate", "Interest rate", "%", 0.05], ["termYears", "Loan term", "yr", 5], ["closingPct", "Closing costs", "%", 0.5], ["rehab", "Upfront repairs", "$", 500]] },
  { title: "Income", fields: [["rent", "Monthly rent", "$", 25], ["otherIncome", "Other income /mo", "$", 25], ["vacancyPct", "Vacancy", "%", 1]] },
  { title: "Expenses", fields: [["taxPct", "Property tax /yr", "%", 0.05], ["insurance", "Insurance /yr", "$", 50], ["hoa", "HOA /mo", "$", 10], ["maintenancePct", "Maintenance (of rent)", "%", 1], ["capexPct", "Big repairs reserve (of rent)", "%", 1], ["mgmtPct", "Property management", "%", 1], ["utilities", "Utilities you pay /mo", "$", 10]] },
  { title: "Growth & sale", fields: [["appreciationPct", "Home value growth /yr", "%", 0.5], ["rentGrowthPct", "Rent growth /yr", "%", 0.5], ["expenseGrowthPct", "Expense growth /yr", "%", 0.5], ["holdYears", "Hold for", "yr", 1], ["sellingPct", "Selling costs", "%", 0.5]] },
];

function Assumptions({ inputs, set, src }: { inputs: Inputs; set: (k: keyof Inputs) => (v: number) => void; src: Src }) {
  return (
    <div className="space-y-4 rounded-xl border border-line bg-surface p-4">
      <h2 className="font-semibold">Assumptions <span className="text-sm font-normal text-muted">(edit anything)</span></h2>
      {GROUPS.map((g) => (
        <fieldset key={g.title} className="space-y-2">
          <legend className="mb-1 text-xs font-medium uppercase tracking-wide text-muted">{g.title}</legend>
          {g.fields.map(([k, label, unit, step]) => (
            <div key={k}>
              <label className="flex items-center justify-between gap-3 text-sm">
                <span className="text-sub">{label}</span>
                <span className="relative w-32 shrink-0">
                  {unit === "$" && <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted">$</span>}
                  <input type="number" inputMode="decimal" step={step ?? 1} min={0} max={k === "holdYears" ? 30 : undefined} value={inputs[k]}
                    onChange={(e) => {
                      let v = Number(e.target.value);
                      if (!Number.isFinite(v) || v < 0) v = 0;
                      if (k === "holdYears") v = Math.max(1, Math.min(30, Math.round(v)));
                      if (k === "termYears") v = Math.max(1, Math.min(40, Math.round(v)));
                      set(k)(v);
                    }}
                    className={`num w-full rounded-md border border-line bg-bg py-1.5 text-right outline-none focus:border-accent ${unit === "$" ? "pl-6 pr-2" : "pl-2 pr-8"}`} />
                  {unit !== "$" && <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted">{unit}</span>}
                </span>
              </label>
              {src[k] && <p className="mt-0.5 text-right text-[11px] text-muted">{src[k]}</p>}
            </div>
          ))}
        </fieldset>
      ))}
    </div>
  );
}

// ------------------------------------------------------------------ results

function Results({ i, zip }: { i: Inputs; zip: ZipData | null }) {
  const m = useMemo(() => metrics(i), [i]);
  const p = useMemo(() => project(i), [i]);
  const stress = useMemo(() => stressTests(i, zip?.crash2008?.drop ?? null), [i, zip]);
  const sim = useMemo(() => simulate(i, zip?.valueVol ?? null), [i, zip]);
  const cf = m.monthly.cashFlow;
  const [bracket, setBracket] = useState(22);
  const tax = useMemo(() => taxPicture(i, bracket), [i, bracket]);
  const financing = useMemo(() => financingOptions(i, zip?.valueVol ?? null), [i, zip]);

  const verdict =
    cf < 0 ? { label: "Negative cash flow", tone: "red", text: "You'd pay to own this every month. It only works if prices rise." }
    : sim.pLoss > 0.3 ? { label: "High risk", tone: "orange", text: "It cash flows on paper, but too many realistic futures lose money." }
    : m.cashOnCash >= 0.08 && sim.pLoss < 0.1 && m.dscr >= 1.25 ? { label: "Strong deal", tone: "green", text: "Solid cash return with room for things to go wrong." }
    : { label: "Thin margins", tone: "yellow", text: "It works, but there isn't much cushion if things go wrong." };
  const toneCls = { red: "border-down/40 bg-down/10 text-down", orange: "border-orange/40 bg-orange/10 text-orange", green: "border-up/40 bg-up/10 text-up", yellow: "border-warn/40 bg-warn/10 text-warn" }[verdict.tone];

  const valueGain = p.sale.price - i.price - p.sale.costs;
  const paydown = p.loan - p.sale.payoff;
  const cashFlowTotal = p.years.reduce((s, y) => s + y.cashFlow, 0);
  const upfront = p.cashInvested;

  return (
    <div className="space-y-8">
      <section className={`rounded-2xl border p-5 ${toneCls}`}>
        <span className="text-sm font-semibold uppercase tracking-wide">{verdict.label}</span>
        <p className="mt-2 text-xl font-semibold leading-snug text-fg sm:text-2xl">
          {cf >= 0 ? "Puts" : "Costs you"} <span className={cf >= 0 ? "text-up" : "text-down"}>{money(Math.abs(cf))}/month</span> {cf >= 0 ? "in your pocket" : "out of pocket"}.
          Over {i.holdYears} years: {signedMoney(p.totalProfit)} total ({p.irr != null ? `${pct(p.irr)} a year` : "no positive return"}).
          In {sim.runs.toLocaleString()} simulated futures it loses money <span className={sim.pLoss > 0.2 ? "text-down" : ""}>{pct(sim.pLoss, 0)}</span> of the time.
        </p>
        <p className="mt-1 text-sm text-sub">{verdict.text}</p>
      </section>

      <section className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-3">
        <Tile label="Cash on cash" value={pct(m.cashOnCash)} tip="Yearly cash flow ÷ the cash you put in. 8%+ is generally considered good." good={m.cashOnCash >= 0.08} bad={m.cashOnCash < 0} />
        <Tile label="Cap rate" value={pct(m.capRate)} tip="Yearly income after expenses (before the mortgage) ÷ price. Compares properties regardless of financing." />
        <Tile label="DSCR" value={Number.isFinite(m.dscr) ? m.dscr.toFixed(2) : "–"} tip="Debt service coverage: income after expenses ÷ mortgage. Lenders usually want 1.25+." good={m.dscr >= 1.25} bad={m.dscr < 1} />
        <Tile label="Break-even occupancy" value={pct(m.breakEvenOccupancy, 0)} tip="How full the property must be just to cover costs and the mortgage. Lower is safer." good={m.breakEvenOccupancy < 0.85} bad={m.breakEvenOccupancy > 1} />
        <Tile label="1% rule" value={pct(m.onePercent, 2)} tip="Monthly rent ÷ price. A quick screen: 1%+ usually cash flows; under 0.7% rarely does." good={m.onePercent >= 0.01} bad={m.onePercent < 0.006} />
        <Tile label="Cash to buy" value={money(upfront)} tip="Down payment + closing costs + upfront repairs." />
      </section>

      <section>
        <h2 className="text-lg font-semibold">Where the rent goes each month</h2>
        <Waterfall m={m.monthly} />
      </section>

      <section>
        <h2 className="text-lg font-semibold">The next {i.holdYears} years</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <Box label="Total profit after selling" value={signedMoney(p.totalProfit)} sub={`on ${money(upfront)} invested`} />
          <Box label="Return per year (IRR)" value={p.irr != null ? pct(p.irr) : "–"} sub="includes the sale" />
          <Box label="Equity multiple" value={`${p.equityMultiple.toFixed(2)}×`} sub="money back per $1 put in" />
        </div>
        <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_260px]">
          <EquityChart rows={p.years.map((y) => ({ year: y.year, value: Math.round(y.value), loanBalance: Math.round(y.loanBalance) }))} />
          <div className="text-sm">
            <h3 className="font-medium">Where the profit comes from</h3>
            <Split rows={[["Cash flow", cashFlowTotal], ["Paying down the loan", paydown], ["Price growth (after selling costs)", valueGain], ["Closing costs & repairs", -((i.price * i.closingPct) / 100 + i.rehab)]]} />
          </div>
        </div>
      </section>

      <section>
        <h2 className="text-lg font-semibold">Financing options</h2>
        <p className="mt-1 text-sm text-sub">The same property with different loans. More borrowing means less cash in and a higher return when things go well, but more risk when they don&apos;t.</p>
        <div className="mt-3 overflow-x-auto">
          <table className="num w-full min-w-[620px] text-sm">
            <thead className="text-left text-muted">
              <tr className="border-b border-line"><th className="py-2 pr-3 font-medium">Loan</th><th className="pr-3 font-medium">Cash to buy</th><th className="pr-3 font-medium">Cash flow /mo</th><th className="pr-3 font-medium">Cash on cash</th><th className="pr-3 font-medium">{i.holdYears}-yr IRR</th><th className="pr-3 font-medium">Chance of a loss</th></tr>
            </thead>
            <tbody>
              {financing.map((f) => {
                const current = f.downPct === i.downPct && f.termYears === i.termYears;
                return (
                  <tr key={f.label} className={`border-b border-line/60 ${current ? "bg-accent/5" : ""}`}>
                    <td className="py-2 pr-3 font-medium">{f.label}{current && <span className="ml-2 text-xs text-accent">current</span>}</td>
                    <td className="pr-3">{money(f.cashIn)}</td>
                    <td className={`pr-3 ${f.cashFlow < 0 ? "text-down" : "text-up"}`}>{signedMoney(f.cashFlow)}</td>
                    <td className="pr-3">{pct(f.cashOnCash)}</td>
                    <td className="pr-3">{f.irr != null ? pct(f.irr) : "–"}</td>
                    <td className={`pr-3 ${f.pLoss > 0.2 ? "text-down" : ""}`}>{pct(f.pLoss, 0)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="text-lg font-semibold">Year-one taxes</h2>
          <label className="flex items-center gap-2 text-sm text-sub">Your tax bracket
            <select value={bracket} onChange={(e) => setBracket(Number(e.target.value))} className="rounded-md border border-line bg-bg px-2 py-1">
              {[10, 12, 22, 24, 32, 35, 37].map((b) => <option key={b} value={b}>{b}%</option>)}
            </select>
          </label>
        </div>
        <div className="mt-3 grid gap-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <Split rows={[["Rent collected", tax.rentalIncome], ["Operating expenses", -tax.operatingExpenses], ["Mortgage interest", -tax.mortgageInterest], ["Depreciation (on paper)", -tax.depreciation], ["Taxable rental income", tax.taxableIncome]]} />
          <div className="rounded-xl border border-line bg-surface p-4 text-sm">
            {tax.taxableIncome < 0 ? (
              <>
                <b className="text-base">A paper loss of {money(-tax.taxableIncome)}</b>
                <p className="mt-1 text-sub">Depreciation lets you deduct {money(tax.depreciation)} a year without spending it. At a {bracket}% bracket that loss is worth up to <b className="text-up">{money(tax.taxEffect)}</b> in lower taxes, if you can use it.</p>
                <p className="mt-2 text-xs text-muted">Rental losses are &quot;passive.&quot; Most owners can deduct up to $25,000 a year against a job&apos;s income, phasing out between $100K and $150K of income; otherwise losses carry forward. Depreciation is partly taxed back when you sell. Ask a tax professional.</p>
              </>
            ) : (
              <>
                <b className="text-base">Taxable profit of {money(tax.taxableIncome)}</b>
                <p className="mt-1 text-sub">At a {bracket}% bracket that&apos;s about <b className="text-down">{money(-tax.taxEffect)}</b> in tax, less than the {money(tax.cashFlow)} of cash flow thanks to {money(tax.depreciation)} of depreciation.</p>
              </>
            )}
          </div>
        </div>
      </section>

      <section>
        <h2 className="text-lg font-semibold">Stress tests</h2>
        <p className="mt-1 text-sm text-sub">The same deal when one thing goes wrong. &quot;Cash to add&quot; is the most you&apos;d have to pay in from your own pocket.</p>
        <div className="mt-3 overflow-x-auto">
          <table className="num w-full min-w-[620px] text-sm">
            <thead className="text-left text-muted">
              <tr className="border-b border-line"><th className="py-2 pr-3 font-medium">Scenario</th><th className="pr-3 font-medium">Worst year&apos;s cash flow</th><th className="pr-3 font-medium">Cash to add</th><th className="pr-3 font-medium">{i.holdYears}-yr profit</th><th className="pr-3 font-medium">IRR</th></tr>
            </thead>
            <tbody>
              <tr className="border-b border-line/60 text-sub"><td className="py-2 pr-3">Base case</td><td className="pr-3">{signedMoney(p.worstCashFlow)}</td><td className="pr-3">{money(p.cashNeeded)}</td><td className="pr-3">{signedMoney(p.totalProfit)}</td><td className="pr-3">{pct(p.irr)}</td></tr>
              {stress.map((s) => (
                <tr key={s.id} className="border-b border-line/60">
                  <td className="py-2 pr-3"><b className="font-medium">{s.name}</b><span className="block text-xs text-muted">{s.detail}</span></td>
                  <td className={`pr-3 ${s.result.worstCashFlow < 0 ? "text-down" : ""}`}>{signedMoney(s.result.worstCashFlow)}</td>
                  <td className={`pr-3 ${s.result.cashNeeded > 0 ? "text-down" : ""}`}>{money(s.result.cashNeeded)}</td>
                  <td className={`pr-3 ${s.result.totalProfit < 0 ? "text-down" : ""}`}>{signedMoney(s.result.totalProfit)}</td>
                  <td className={`pr-3 ${s.result.irr == null || s.result.irr < 0 ? "text-down" : ""}`}>{s.result.irr != null ? pct(s.result.irr) : s.result.totalProfit < 0 ? "lose it all" : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="text-lg font-semibold">{sim.runs.toLocaleString()} possible futures</h2>
        <p className="mt-1 text-sm text-sub">
          Prices move with {zip?.valueVol != null ? `this ZIP's real historical volatility (${pct(zip.valueVol, 0)} a year)` : "typical housing volatility"}, and bad years cluster like real housing cycles. Rent growth, vacancy and surprise repairs vary every year.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-4">
          <Box label="Chance of losing money" value={pct(sim.pLoss, 0)} sub={`over ${i.holdYears} years`} tone={sim.pLoss > 0.2 ? "bad" : sim.pLoss < 0.05 ? "good" : undefined} />
          <Box label="At least one negative year" value={pct(sim.pNegativeYear, 0)} sub="cash flow below zero" />
          <Box label="Owes more than it's worth" value={pct(sim.pUnderwater, 0)} sub="at some point (underwater)" />
          <Box label="Cash reserve to keep" value={money(sim.cashNeededP95)} sub="covers 95% of futures" />
        </div>
        <OutcomeHistogram bins={sim.histogram} />
        <p className="num text-sm text-sub">{i.holdYears}-year profit: bad case (5th percentile) <b className="text-fg">{signedMoney(sim.profitP5)}</b> · typical <b className="text-fg">{signedMoney(sim.profitP50)}</b> · good case (95th) <b className="text-fg">{signedMoney(sim.profitP95)}</b></p>
      </section>

      {zip && zip.valueHistory.length > 0 && (
        <section>
          <h2 className="text-lg font-semibold">The market in {zip.city || zip.zip}</h2>
          <div className="mt-3 grid gap-6 lg:grid-cols-2">
            <div>
              <h3 className="text-sm text-sub">Typical home value</h3>
              <HistoryChart rows={zip.valueHistory} color="var(--c-blue)" label="Home value"
                markers={zip.crash2008 ? [{ at: nearestQuarter(zip.valueHistory, zip.crash2008.peak), text: "2008 peak" }, { at: nearestQuarter(zip.valueHistory, zip.crash2008.trough), text: "bottom" }] : []} />
              {zip.crash2008 && (
                <p className="text-sm text-sub">
                  From {zip.crash2008.peak.slice(0, 4)} to {zip.crash2008.trough.slice(0, 4)} values here fell <b className="text-down">{pct(Math.abs(zip.crash2008.drop), 0)}</b>
                  {zip.crash2008.recovered ? <> and took until {zip.crash2008.recovered.slice(0, 4)} to recover.</> : <> and still haven&apos;t recovered.</>}
                  {zip.value5y != null && <> Over the last 5 years: {signedPct(zip.value5y)}.</>}
                </p>
              )}
            </div>
            {zip.rentHistory.length > 0 ? (
              <div>
                <h3 className="text-sm text-sub">Typical rent</h3>
                <HistoryChart rows={zip.rentHistory} color="var(--color-accent)" label="Rent" />
                {zip.rent1y != null && <p className="text-sm text-sub">Rent changed {signedPct(zip.rent1y)} over the last year.</p>}
              </div>
            ) : (
              <p className="self-center rounded-lg border border-dashed border-line p-4 text-sm text-sub">Zillow doesn&apos;t track rents in this ZIP, so the starting rent is an estimate from nearby ZIPs&apos; rent-to-price ratio. Check real listings and replace it.</p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

function nearestQuarter(rows: [string, number][], ym: string) {
  return rows.reduce((best, r) => (Math.abs(diff(r[0], ym)) < Math.abs(diff(best, ym)) ? r[0] : best), rows[0][0]);
}
function diff(a: string, b: string) {
  return (+a.slice(0, 4) * 12 + +a.slice(5, 7)) - (+b.slice(0, 4) * 12 + +b.slice(5, 7));
}

function Waterfall({ m }: { m: ReturnType<typeof metrics>["monthly"] }) {
  const rows: [string, number][] = [
    ["Rent" + (m.otherIncome ? " + other income" : ""), m.grossRent + m.otherIncome],
    ["Vacancy", -m.vacancy],
    ["Property tax", -m.tax],
    ["Insurance", -m.insurance],
    ...(m.hoa ? [["HOA", -m.hoa] as [string, number]] : []),
    ["Maintenance", -m.maintenance],
    ["Big repairs reserve", -m.capex],
    ...(m.mgmt ? [["Management", -m.mgmt] as [string, number]] : []),
    ...(m.utilities ? [["Utilities", -m.utilities] as [string, number]] : []),
    ["Mortgage (principal + interest)", -m.mortgage],
  ];
  const max = m.grossRent + m.otherIncome || 1;
  return (
    <div className="mt-3 space-y-1.5">
      {rows.map(([k, v]) => (
        <div key={k} className="grid grid-cols-[minmax(0,8.5rem)_minmax(0,1fr)_4.75rem] sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)_6rem] items-center gap-3 text-sm">
          <span className="truncate text-sub">{k}</span>
          <div className="h-3 rounded bg-bg"><div className="h-3 rounded" style={{ width: `${Math.min(100, (Math.abs(v) / max) * 100)}%`, background: v >= 0 ? "var(--c-blue)" : "var(--bar-neutral)" }} /></div>
          <span className="num text-right">{signedMoney(v)}</span>
        </div>
      ))}
      <div className="grid grid-cols-[minmax(0,8.5rem)_minmax(0,1fr)_4.75rem] sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)_6rem] items-center gap-3 border-t border-line pt-2 text-sm font-semibold">
        <span>Cash flow</span>
        <div className="h-3 rounded bg-bg"><div className="h-3 rounded" style={{ width: `${Math.min(100, (Math.abs(m.cashFlow) / max) * 100)}%`, background: m.cashFlow >= 0 ? "var(--color-accent)" : "var(--color-down)" }} /></div>
        <span className={`num text-right ${m.cashFlow >= 0 ? "text-up" : "text-down"}`}>{signedMoney(m.cashFlow)}</span>
      </div>
    </div>
  );
}

function Split({ rows }: { rows: [string, number][] }) {
  return (
    <dl className="mt-2 space-y-1.5">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-3"><dt className="text-sub">{k}</dt><dd className={`num ${v < 0 ? "text-down" : ""}`}>{signedMoney(v)}</dd></div>
      ))}
    </dl>
  );
}

function Tile({ label, value, tip, good, bad }: { label: string; value: string; tip: string; good?: boolean; bad?: boolean }) {
  return (
    <div className="bg-surface p-3.5" title={tip}>
      <span className="cursor-help text-xs text-sub underline decoration-dotted underline-offset-4">{label}</span>
      <b className={`num mt-1 block text-xl font-semibold ${bad ? "text-down" : good ? "text-up" : ""}`}>{value}</b>
    </div>
  );
}

function Box({ label, value, sub, tone }: { label: string; value: string; sub: string; tone?: "good" | "bad" }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <span className="text-xs text-sub">{label}</span>
      <b className={`num mt-1 block text-2xl font-semibold ${tone === "bad" ? "text-down" : tone === "good" ? "text-up" : ""}`}>{value}</b>
      <span className="text-xs text-muted">{sub}</span>
    </div>
  );
}
