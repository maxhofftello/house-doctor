import { describe, expect, it } from "vitest";
import { DEFAULTS, type Inputs, balanceAfter, irr, metrics, monthly, monthlyPayment, project, simulate, stressTests } from "@/lib/deal";

const deal: Inputs = { ...DEFAULTS, price: 300_000, rent: 2_500, rate: 7, insurance: 1_800, mgmtPct: 0 };

describe("mortgage math", () => {
  it("matches the standard amortization formula", () => {
    // $240k, 7%, 30y -> $1,596.73/mo (standard tables)
    expect(monthlyPayment(240_000, 7, 30)).toBeCloseTo(1596.73, 1);
    expect(monthlyPayment(120_000, 0, 10)).toBeCloseTo(1000);
  });
  it("pays the loan to zero at the end of the term", () => {
    expect(balanceAfter(240_000, 7, 30, 360)).toBeCloseTo(0, 0);
    expect(balanceAfter(240_000, 7, 30, 0)).toBeCloseTo(240_000);
    expect(balanceAfter(240_000, 7, 30, 120)).toBeGreaterThan(200_000); // early payments are mostly interest
  });
  it("solves IRR", () => {
    expect(irr([-100, 110])).toBeCloseTo(0.1, 4);
    expect(irr([-1000, 100, 100, 1100])).toBeCloseTo(0.1, 4);
  });
});

describe("deal analysis", () => {
  it("builds the monthly cash flow from rent down", () => {
    const m = monthly(deal);
    expect(m.vacancy).toBeCloseTo(125);
    expect(m.tax).toBeCloseTo(275); // 1.1% of 300k / 12
    expect(m.mortgage).toBeCloseTo(1496.93, 1); // 225k at 7%
    expect(m.cashFlow).toBeCloseTo(m.noi - m.mortgage);
    expect(m.operatingExpenses).toBeCloseTo(275 + 150 + 200 + 125); // tax, insurance, maint 8%, capex 5%
  });
  it("computes the standard ratios", () => {
    const x = metrics(deal);
    expect(x.cashInvested).toBe(75_000 + 9_000);
    expect(x.capRate).toBeCloseTo((x.monthly.noi * 12) / 300_000);
    expect(x.onePercent).toBeCloseTo(2500 / 300000);
    expect(x.dscr).toBeCloseTo(x.monthly.noi / x.monthly.mortgage);
  });
  it("projects 10 years and a sale", () => {
    const p = project(deal);
    expect(p.years).toHaveLength(10);
    expect(p.years[9].value).toBeCloseTo(300_000 * 1.03 ** 10);
    expect(p.sale.proceeds).toBeCloseTo(p.years[9].value * 0.94 - p.years[9].loanBalance);
    expect(p.totalProfit).toBeCloseTo(p.years.reduce((s, y) => s + y.cashFlow, 0) + p.sale.proceeds - p.cashInvested);
    expect(p.irr).not.toBeNull();
  });
  it("stress tests make things worse than the base case", () => {
    const base = project(deal);
    for (const s of stressTests(deal, -0.4)) expect(s.result.totalProfit).toBeLessThan(base.totalProfit);
    const crash = stressTests(deal, -0.4).find((s) => s.id === "crash")!;
    expect(crash.result.years[2].value).toBeCloseTo(300_000 * 0.6, -2);
  });
  it("simulation is repeatable and its probabilities are sane", () => {
    const a = simulate(deal, 0.08, 800);
    const b = simulate(deal, 0.08, 800);
    expect(a.profitP50).toBe(b.profitP50);
    expect(a.profitP5).toBeLessThan(a.profitP50);
    expect(a.profitP50).toBeLessThan(a.profitP95);
    expect(a.pLoss).toBeGreaterThanOrEqual(0);
    expect(a.pLoss).toBeLessThanOrEqual(1);
    expect(a.histogram.reduce((s, h) => s + h.count, 0)).toBe(800);
    // more volatile market -> more chance of losing money
    expect(simulate(deal, 0.2, 800).pLoss).toBeGreaterThan(simulate(deal, 0.04, 800).pLoss);
  });
});

import { financingOptions, taxPicture } from "@/lib/deal";

describe("taxes and financing", () => {
  it("depreciates 80% of the price over 27.5 years and deducts interest", () => {
    const t = taxPicture(deal, 22);
    expect(t.depreciation).toBeCloseTo((300_000 * 0.8) / 27.5);
    // year-one interest on $225k at 7% is a bit under 7% x 225k
    expect(t.mortgageInterest).toBeGreaterThan(15_000);
    expect(t.mortgageInterest).toBeLessThan(15_750);
    expect(t.taxEffect).toBeCloseTo(-t.taxableIncome * 0.22);
  });
  it("more leverage means more cash-on-cash swing and more risk; all cash has no mortgage", () => {
    const f = financingOptions(deal, 0.08);
    const allCash = f.find((x) => x.downPct === 100)!;
    expect(allCash.cashIn).toBeCloseTo(300_000 + 9_000);
    expect(allCash.pLoss).toBeLessThanOrEqual(f[0].pLoss);
    expect(f.find((x) => x.termYears === 15)!.cashFlow).toBeLessThan(f.find((x) => x.downPct === 25 && x.termYears === 30)!.cashFlow);
  });
});

import { areaDefaults } from "@/lib/deal";
it("raises vacancy and maintenance where rent is very high relative to price", () => {
  expect(areaDefaults(300_000, 2_000).vacancyPct).toBe(5);
  expect(areaDefaults(100_000, 1_300).vacancyPct).toBe(8);
  expect(areaDefaults(52_000, 1_300).maintenancePct).toBe(15);
});
