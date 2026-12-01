/**
 * Rental property underwriting: monthly cash flow, returns, a 10-year projection with sale,
 * stress tests and a Monte Carlo of possible futures. Pure functions, tested in tests/deal.test.ts.
 *
 * Percent inputs are in percent units (7.2 = 7.2%), matching what people type.
 */

export type Inputs = {
  price: number;
  downPct: number;
  rate: number; // mortgage APR, %
  termYears: number;
  closingPct: number; // buyer closing costs, % of price
  rehab: number; // upfront repairs, $
  rent: number; // monthly
  otherIncome: number; // monthly (parking, laundry, pets)
  vacancyPct: number; // % of rent lost to empty months
  taxPct: number; // property tax, % of price per year
  insurance: number; // $ per year
  hoa: number; // $ per month
  maintenancePct: number; // % of rent
  capexPct: number; // % of rent saved for big replacements (roof, HVAC)
  mgmtPct: number; // property manager, % of collected rent
  utilities: number; // $ per month paid by owner
  appreciationPct: number; // % per year
  rentGrowthPct: number; // % per year
  expenseGrowthPct: number; // % per year
  holdYears: number;
  sellingPct: number; // % of sale price (agent + closing)
};

export const DEFAULTS: Omit<Inputs, "price" | "rent" | "rate"> = {
  downPct: 25, termYears: 30, closingPct: 3, rehab: 0, otherIncome: 0, vacancyPct: 5, taxPct: 1.1,
  insurance: 0, hoa: 0, maintenancePct: 8, capexPct: 5, mgmtPct: 8, utilities: 0, appreciationPct: 3,
  rentGrowthPct: 3, expenseGrowthPct: 3, holdYears: 10, sellingPct: 6,
};

// ------------------------------------------------------------------ mortgage math

export function monthlyPayment(loan: number, ratePct: number, years: number): number {
  const r = ratePct / 100 / 12;
  const n = years * 12;
  if (loan <= 0) return 0;
  if (r === 0) return loan / n;
  return (loan * r) / (1 - (1 + r) ** -n);
}

export function balanceAfter(loan: number, ratePct: number, years: number, months: number): number {
  const r = ratePct / 100 / 12;
  const pmt = monthlyPayment(loan, ratePct, years);
  if (r === 0) return Math.max(0, loan - pmt * months);
  return Math.max(0, loan * (1 + r) ** months - (pmt * ((1 + r) ** months - 1)) / r);
}

/** Internal rate of return of yearly cash flows (cf[0] is the upfront outlay, negative). Bisection. */
export function irr(cf: number[]): number | null {
  const npv = (r: number) => cf.reduce((s, c, t) => s + c / (1 + r) ** t, 0);
  let lo = -0.99;
  let hi = 2;
  if (npv(lo) * npv(hi) > 0) return null;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (npv(lo) * npv(mid) <= 0) hi = mid;
    else lo = mid;
  }
  return (lo + hi) / 2;
}

// ------------------------------------------------------------------ year-one snapshot

export type Monthly = {
  grossRent: number; otherIncome: number; vacancy: number; effectiveIncome: number;
  tax: number; insurance: number; hoa: number; maintenance: number; capex: number; mgmt: number; utilities: number;
  operatingExpenses: number; noi: number; mortgage: number; cashFlow: number;
};

export function monthly(i: Inputs): Monthly {
  const loan = i.price * (1 - i.downPct / 100);
  const grossRent = i.rent;
  const vacancy = (grossRent + i.otherIncome) * (i.vacancyPct / 100);
  const effectiveIncome = grossRent + i.otherIncome - vacancy;
  const tax = (i.price * i.taxPct) / 100 / 12;
  const insurance = i.insurance / 12;
  const maintenance = grossRent * (i.maintenancePct / 100);
  const capex = grossRent * (i.capexPct / 100);
  const mgmt = effectiveIncome * (i.mgmtPct / 100);
  const operatingExpenses = tax + insurance + i.hoa + maintenance + capex + mgmt + i.utilities;
  const noi = effectiveIncome - operatingExpenses;
  const mortgage = monthlyPayment(loan, i.rate, i.termYears);
  return {
    grossRent, otherIncome: i.otherIncome, vacancy, effectiveIncome, tax, insurance, hoa: i.hoa, maintenance, capex, mgmt,
    utilities: i.utilities, operatingExpenses, noi, mortgage, cashFlow: noi - mortgage,
  };
}

// ------------------------------------------------------------------ multi-year projection

/** Year-by-year overrides used by stress tests and simulations (index 0 = year 1). */
export type Path = {
  appreciation?: number[]; // decimal per year
  rentGrowth?: number[]; // decimal per year (applied from year 2 on)
  rentShock?: number; // one-time multiplier on starting rent
  vacancy?: number[]; // decimal per year
  extraCost?: number[]; // $ per year (surprise repairs)
  expenseShock?: number; // multiplier on tax + insurance
};

export type Year = {
  year: number; rent: number; income: number; expenses: number; noi: number; debt: number; cashFlow: number;
  value: number; loanBalance: number; equity: number; cumulativeCashFlow: number;
};

export type Projection = {
  loan: number;
  cashInvested: number;
  years: Year[];
  sale: { price: number; costs: number; payoff: number; proceeds: number };
  totalProfit: number;
  irr: number | null;
  equityMultiple: number;
  worstCashFlow: number;
  cashNeeded: number; // most cash you'd have had to add from your pocket at any point
};

export function project(i: Inputs, path: Path = {}, years = i.holdYears): Projection {
  const loan = i.price * (1 - i.downPct / 100);
  const cashInvested = i.price * (i.downPct / 100) + (i.price * i.closingPct) / 100 + i.rehab;
  const debt = monthlyPayment(loan, i.rate, i.termYears) * 12;
  let value = i.price;
  let rent = i.rent * (path.rentShock ?? 1);
  let other = i.otherIncome;
  let fixed = ((i.price * i.taxPct) / 100 + i.insurance) * (path.expenseShock ?? 1) + (i.hoa + i.utilities) * 12;
  let cum = 0;
  let lowest = 0;
  const out: Year[] = [];
  for (let y = 1; y <= years; y++) {
    if (y > 1) {
      const g = path.rentGrowth?.[y - 1] ?? i.rentGrowthPct / 100;
      rent *= 1 + g;
      other *= 1 + g;
      fixed *= 1 + i.expenseGrowthPct / 100;
    }
    const vac = path.vacancy?.[y - 1] ?? i.vacancyPct / 100;
    const gross = (rent + other) * 12;
    const income = gross * (1 - vac);
    const variable = rent * 12 * ((i.maintenancePct + i.capexPct) / 100) + income * (i.mgmtPct / 100);
    const expenses = fixed + variable + (path.extraCost?.[y - 1] ?? 0);
    const noi = income - expenses;
    const cashFlow = noi - debt;
    cum += cashFlow;
    lowest = Math.min(lowest, cum);
    value *= 1 + (path.appreciation?.[y - 1] ?? i.appreciationPct / 100);
    const loanBalance = balanceAfter(loan, i.rate, i.termYears, y * 12);
    out.push({ year: y, rent, income, expenses, noi, debt, cashFlow, value, loanBalance, equity: value - loanBalance, cumulativeCashFlow: cum });
  }
  const last = out[out.length - 1];
  const costs = (last.value * i.sellingPct) / 100;
  const proceeds = last.value - costs - last.loanBalance;
  const flows = [-cashInvested, ...out.map((y, k) => y.cashFlow + (k === out.length - 1 ? proceeds : 0))];
  const totalProfit = flows.reduce((a, b) => a + b, 0);
  return {
    loan,
    cashInvested,
    years: out,
    sale: { price: last.value, costs, payoff: last.loanBalance, proceeds },
    totalProfit,
    irr: irr(flows),
    equityMultiple: (totalProfit + cashInvested) / cashInvested,
    worstCashFlow: Math.min(...out.map((y) => y.cashFlow)),
    cashNeeded: -lowest,
  };
}

export type Metrics = {
  monthly: Monthly;
  cashInvested: number;
  capRate: number;
  cashOnCash: number;
  dscr: number;
  breakEvenOccupancy: number;
  onePercent: number;
  grm: number;
};

export function metrics(i: Inputs): Metrics {
  const m = monthly(i);
  const cashInvested = i.price * (i.downPct / 100) + (i.price * i.closingPct) / 100 + i.rehab;
  const gross = (i.rent + i.otherIncome) * 12;
  // Costs that don't go away when the unit is empty, over the rent it could bring in.
  const fixedish = (m.tax + m.insurance + m.hoa + m.utilities + m.maintenance + m.capex + m.mortgage) * 12;
  return {
    monthly: m,
    cashInvested,
    capRate: (m.noi * 12) / (i.price + i.rehab),
    cashOnCash: (m.cashFlow * 12) / cashInvested,
    dscr: m.mortgage > 0 ? m.noi / m.mortgage : Infinity,
    breakEvenOccupancy: gross > 0 ? fixedish / (gross * (1 - i.mgmtPct / 100)) : Infinity,
    onePercent: i.rent / (i.price + i.rehab),
    grm: (i.price + i.rehab) / (i.rent * 12),
  };
}

// ------------------------------------------------------------------ stress tests

export type Stress = { id: string; name: string; detail: string; result: Projection };

/** Deterministic what-ifs. `crashDrop` is this ZIP's real 2008 peak-to-trough fall (e.g. -0.42). */
export function stressTests(i: Inputs, crashDrop: number | null): Stress[] {
  const n = i.holdYears;
  const base = i.appreciationPct / 100;
  const fill = (v: number) => Array(n).fill(v);
  const drop = crashDrop != null ? Math.min(crashDrop, -0.05) : -0.25;
  const perYear = (1 + drop) ** (1 / 3) - 1;
  const repair = Math.max(15_000, Math.round(i.price * 0.03 / 1000) * 1000);
  const tests: [string, string, string, Path][] = [
    ["vacancy", "Empty for 3 months", "The tenant leaves and it takes 3 months to re-rent in year 1.", { vacancy: [0.25, ...fill(i.vacancyPct / 100).slice(1)] }],
    ["rent", "Rent comes in 10% lower", "You can only get 90% of the expected rent, and it grows from there.", { rentShock: 0.9 }],
    ["repair", `${money(repair)} surprise repair`, "A roof, HVAC or foundation bill lands in year 2.", { extraCost: [0, repair] }],
    ["costs", "Taxes and insurance jump 30%", "Reassessment or an insurance spike (common in FL, CA, TX).", { expenseShock: 1.3 }],
    ["crash", crashDrop != null ? `This ZIP's 2008 crash again (${pctStr(drop)})` : "A 2008-style crash (−25%)",
      "Prices fall over 3 years, rents dip 5%, vacancy doubles, then normal growth resumes.",
      { appreciation: [perYear, perYear, perYear, ...fill(base)].slice(0, n), rentShock: 0.95, vacancy: [...fill(Math.min(0.2, (i.vacancyPct / 100) * 2)).slice(0, 3), ...fill(i.vacancyPct / 100)].slice(0, n) }],
    ["all", "Everything goes wrong", "Empty 3 months, rent 10% lower, the repair, and taxes/insurance +30%.",
      { vacancy: [0.25, ...fill(i.vacancyPct / 100).slice(1)], rentShock: 0.9, extraCost: [0, repair], expenseShock: 1.3 }],
  ];
  return tests.map(([id, name, detail, path]) => ({ id, name, detail, result: project(i, path) }));
}

// ------------------------------------------------------------------ Monte Carlo

export type Simulation = {
  runs: number;
  profits: number[]; // sorted
  irrs: number[]; // sorted, finite only
  pLoss: number;
  pNegativeYear: number;
  pUnderwater: number;
  profitP5: number; profitP50: number; profitP95: number;
  cashNeededP50: number; cashNeededP95: number;
  histogram: { from: number; to: number; count: number }[];
};

/** Seeded PRNG so the same deal always shows the same simulation. */
function rng(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const normal = () => {
    const u = Math.max(next(), 1e-12);
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * next());
  };
  return { next, normal };
}

/**
 * Simulate `runs` possible futures. Home prices follow a persistent random walk (AR(1), so bad years
 * cluster like real housing cycles) with this ZIP's historical volatility; rent growth, vacancy and
 * surprise repairs vary year to year.
 */
export function simulate(i: Inputs, priceVol: number | null, runs = 4000, seed = 7): Simulation {
  const { next, normal } = rng(seed);
  const n = i.holdYears;
  const mu = i.appreciationPct / 100;
  const sigma = Math.max(0.03, priceVol ?? 0.08);
  const phi = 0.6;
  const shock = sigma * Math.sqrt(1 - phi * phi);
  const profits: number[] = [];
  const irrs: number[] = [];
  const needs: number[] = [];
  let neg = 0;
  let under = 0;
  for (let k = 0; k < runs; k++) {
    const appreciation: number[] = [];
    const rentGrowth: number[] = [];
    const vacancy: number[] = [];
    const extraCost: number[] = [];
    let prev = mu;
    for (let y = 0; y < n; y++) {
      prev = mu + phi * (prev - mu) + shock * normal();
      appreciation.push(Math.max(-0.35, prev));
      rentGrowth.push(Math.max(-0.1, i.rentGrowthPct / 100 + 0.025 * normal()));
      vacancy.push(Math.min(0.5, Math.max(0, i.vacancyPct / 100 + (i.vacancyPct / 100) * 1.2 * normal())));
      // A roof or furnace costs about the same whatever the house is worth, so repairs have a dollar floor.
      extraCost.push(next() < 0.12 ? Math.max(i.price * (0.01 + 0.02 * next()), 4_000 + 8_000 * next()) : 0);
    }
    const p = project(i, { appreciation, rentGrowth, vacancy, extraCost });
    profits.push(p.totalProfit);
    if (p.irr != null) irrs.push(p.irr);
    needs.push(p.cashNeeded);
    if (p.years.some((y) => y.cashFlow < 0)) neg++;
    if (p.years.some((y) => y.value < y.loanBalance)) under++;
  }
  profits.sort((a, b) => a - b);
  irrs.sort((a, b) => a - b);
  needs.sort((a, b) => a - b);
  const q = (xs: number[], p: number) => xs[Math.min(xs.length - 1, Math.max(0, Math.floor(p * (xs.length - 1))))];
  const lo = q(profits, 0.01);
  const hi = q(profits, 0.99);
  const bins = 24;
  const width = (hi - lo) / bins || 1;
  const histogram = Array.from({ length: bins }, (_, b) => ({ from: lo + b * width, to: lo + (b + 1) * width, count: 0 }));
  for (const x of profits) {
    const b = Math.min(bins - 1, Math.max(0, Math.floor((x - lo) / width)));
    histogram[b].count++;
  }
  return {
    runs,
    profits,
    irrs,
    pLoss: profits.filter((x) => x < 0).length / runs,
    pNegativeYear: neg / runs,
    pUnderwater: under / runs,
    profitP5: q(profits, 0.05),
    profitP50: q(profits, 0.5),
    profitP95: q(profits, 0.95),
    cashNeededP50: q(needs, 0.5),
    cashNeededP95: q(needs, 0.95),
    histogram,
  };
}

function money(x: number) {
  return "$" + Math.round(x).toLocaleString("en-US");
}
function pctStr(x: number) {
  return `${x < 0 ? "−" : ""}${Math.abs(Math.round(x * 100))}%`;
}

// ------------------------------------------------------------------ taxes (year one)

export type TaxPicture = {
  rentalIncome: number;
  operatingExpenses: number;
  mortgageInterest: number;
  depreciation: number;
  taxableIncome: number; // negative = a "paper loss"
  taxEffect: number; // + saves tax (if the loss is usable), - owes tax
  cashFlow: number;
};

/**
 * Year-one tax picture for a US residential rental. The building (not the land) is depreciated over
 * 27.5 years; mortgage interest and operating expenses are deductible. Whether a loss can offset other
 * income depends on passive-activity rules, which the UI explains.
 */
export function taxPicture(i: Inputs, bracketPct: number, buildingShare = 0.8): TaxPicture {
  const m = monthly(i);
  const loan = i.price * (1 - i.downPct / 100);
  const principal = loan - balanceAfter(loan, i.rate, i.termYears, 12);
  const mortgageInterest = m.mortgage * 12 - principal;
  const depreciation = ((i.price + i.rehab) * buildingShare) / 27.5;
  const rentalIncome = m.effectiveIncome * 12;
  // Big-repair reserve is savings, not a deductible expense until spent.
  const operatingExpenses = (m.operatingExpenses - m.capex) * 12;
  const taxableIncome = rentalIncome - operatingExpenses - mortgageInterest - depreciation;
  return {
    rentalIncome, operatingExpenses, mortgageInterest, depreciation, taxableIncome,
    taxEffect: -taxableIncome * (bracketPct / 100),
    cashFlow: m.cashFlow * 12,
  };
}

// ------------------------------------------------------------------ financing options

export type FinancingOption = { label: string; downPct: number; termYears: number; cashIn: number; cashFlow: number; cashOnCash: number; irr: number | null; pLoss: number };

/** The same property under different down payments and loan terms. */
export function financingOptions(i: Inputs, priceVol: number | null): FinancingOption[] {
  const combos: [number, number][] = [[20, 30], [25, 30], [25, 15], [50, 30], [100, 30]];
  return combos.map(([downPct, termYears]) => {
    const x = { ...i, downPct, termYears };
    const m = metrics(x);
    const p = project(x);
    return {
      label: downPct === 100 ? "All cash" : `${downPct}% down, ${termYears}-yr`,
      downPct, termYears, cashIn: m.cashInvested, cashFlow: m.monthly.cashFlow, cashOnCash: m.cashOnCash, irr: p.irr,
      pLoss: simulate(x, priceVol, 1000).pLoss,
    };
  });
}

/**
 * Standard assumptions, raised for areas where rent is very high relative to price. A high
 * rent-to-price ratio usually means more turnover, missed rent and older homes that cost more to keep
 * up, so underwriters budget more for vacancy and maintenance there.
 */
export function areaDefaults(price: number, rent: number): { vacancyPct: number; maintenancePct: number; note: string | null } {
  const ratio = rent / price;
  if (ratio >= 0.018) return { vacancyPct: 12, maintenancePct: 15, note: "raised: very high rent-to-price areas usually see more vacancy, missed rent and repairs" };
  if (ratio >= 0.012) return { vacancyPct: 8, maintenancePct: 11, note: "raised: high rent-to-price areas usually see more vacancy and repairs" };
  return { vacancyPct: DEFAULTS.vacancyPct, maintenancePct: DEFAULTS.maintenancePct, note: null };
}
