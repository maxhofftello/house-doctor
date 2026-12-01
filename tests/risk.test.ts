import { describe, expect, it } from "vitest";
import {
  SCENARIOS, backtestVaR, buildReport, effectiveHoldings, expectedShortfall, historicalVaR, kupiec, marketShock,
  portfolioReturns, replay, riskContributions, weights,
} from "@/lib/risk";

describe("risk engine", () => {
  it("weights and portfolio returns", () => {
    const w = weights([{ symbol: "A", amount: 6000 }, { symbol: "B", amount: 4000 }]);
    expect(w).toEqual([0.6, 0.4]);
    const r = portfolioReturns([[0.1, -0.05], [0, 0.05]], w);
    expect(r[0]).toBeCloseTo(0.06);
    expect(r[1]).toBeCloseTo(-0.01);
  });

  it("historical VaR and expected shortfall on a known distribution", () => {
    const r = Array.from({ length: 101 }, (_, i) => (i - 50) / 1000); // -5%..+5%
    expect(historicalVaR(r, 0.95)).toBeCloseTo(0.045);
    expect(historicalVaR(r, 0.99)).toBeCloseTo(0.049);
    // tail at or below -4.5%: -5.0..-4.5 -> mean -4.75%
    expect(expectedShortfall(r, 0.95)).toBeCloseTo(0.0475);
  });

  it("risk contributions sum to 1 and a 5x-volatile asset dominates", () => {
    const n = 400;
    let s = 1;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647 - 0.5);
    const a = Array.from({ length: n }, () => rnd() * 0.05);
    const b = Array.from({ length: n }, () => rnd() * 0.01);
    const c = riskContributions([a, b], [0.5, 0.5]);
    expect(c[0] + c[1]).toBeCloseTo(1);
    expect(c[0]).toBeGreaterThan(0.9);
  });

  it("effective number of holdings", () => {
    expect(effectiveHoldings([0.25, 0.25, 0.25, 0.25])).toBeCloseTo(4);
    expect(effectiveHoldings([0.9, 0.1])).toBeCloseTo(1.22, 2);
  });

  it("replays a crash, proxying holdings that didn't trade yet", () => {
    const covid = SCENARIOS.find((x) => x.id === "covid")!;
    const table = {
      dates: ["2020-02-19", "2020-03-02", "2020-03-23"],
      prices: { SPY: [100, 85, 66], OLD: [50, 45, 40], NEW: [null, null, null] },
    };
    const res = replay([{ symbol: "OLD", amount: 1000 }, { symbol: "NEW", amount: 1000 }], table, covid, { NEW: 1.5 }, "SPY")!;
    expect(res.market).toBeCloseTo(-0.34);
    expect(res.perHolding[0].change).toBeCloseTo(-200); // 50 -> 40
    expect(res.perHolding[1].change).toBeCloseTo(1000 * 1.5 * -0.34); // beta proxy
    expect(res.proxied).toEqual(["NEW"]);
  });

  it("market shock scales by beta", () => {
    expect(marketShock([{ symbol: "A", amount: 1000 }], { A: 2 }, -0.1).loss).toBeCloseTo(-200);
  });

  it("Kupiec test: expected breach count passes, far too many fails", () => {
    expect(kupiec(2, 250, 0.01)).toBeLessThan(3.841);
    expect(kupiec(12, 250, 0.01)).toBeGreaterThan(3.841);
    expect(kupiec(0, 250, 0.01)).toBeCloseTo(5.03, 1); // zero breaches in 250 at 99% is borderline-suspicious
  });

  it("backtests VaR over rolling windows", () => {
    const r = Array.from({ length: 600 }, (_, i) => Math.sin(i * 1.7) * 0.01);
    const dates = Array.from({ length: 601 }, (_, i) => `d${i}`);
    const bt = backtestVaR(dates, r)!;
    expect(bt.days).toHaveLength(250);
    expect(bt.expected).toBeCloseTo(2.5);
    expect(["green", "yellow", "red"]).toContain(bt.zone);
  });

  it("builds a report with dollar VaR scaled to the portfolio", () => {
    const dates = Array.from({ length: 300 }, (_, i) => `2025-${String(1 + Math.floor(i / 28)).padStart(2, "0")}-${String(1 + (i % 28)).padStart(2, "0")}`);
    const pa = dates.map((_, i) => 100 * (1 + 0.01 * Math.sin(i)));
    const pb = dates.map((_, i) => 50 * (1 + 0.002 * Math.cos(i)));
    const rep = buildReport([{ symbol: "A", amount: 8000 }, { symbol: "B", amount: 2000 }], dates, [pa, pb, pa], 2);
    expect(rep.total).toBe(10000);
    expect(rep.var99).toBeGreaterThan(rep.var95);
    expect(rep.contributions.reduce((s, c) => s + c.risk, 0)).toBeCloseTo(1);
    expect(rep.series[0].value).toBe(10000);
  });
});
