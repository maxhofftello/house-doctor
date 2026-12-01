import { describe, expect, it } from "vitest";
import {
  align, beta, cagr, correlation, drawdowns, growthOf, maxDrawdown, quantile, returns, riskTable, valueAtRisk,
} from "@/lib/metrics";

describe("metrics", () => {
  it("computes simple returns", () => {
    const r = returns([100, 110, 99]);
    expect(r[0]).toBeCloseTo(0.1);
    expect(r[1]).toBeCloseTo(-0.1);
  });

  it("finds the worst peak-to-trough drop", () => {
    // 100 -> 120 -> 60 -> 90: worst is 60/120 - 1 = -50%
    expect(maxDrawdown([100, 120, 60, 90])).toBeCloseTo(-0.5);
    expect(drawdowns([100, 120, 60, 90])).toEqual([0, 0, -0.5, -0.25]);
  });

  it("annualizes growth", () => {
    // doubling over two years -> ~41.4% a year
    expect(cagr([100, 200], ["2020-01-01", "2022-01-01"])).toBeCloseTo(Math.SQRT2 - 1, 2);
  });

  it("aligns series on common dates", () => {
    const a = { symbol: "A", dates: ["d1", "d2", "d3"], close: [1, 2, 3] };
    const b = { symbol: "B", dates: ["d2", "d3", "d4"], close: [20, 30, 40] };
    expect(align([a, b])).toEqual({ dates: ["d2", "d3"], prices: [[2, 3], [20, 30]] });
  });

  it("gives beta 2 for a series that moves twice as much", () => {
    const b = [0.01, -0.02, 0.015, -0.005, 0.03];
    expect(beta(b.map((x) => 2 * x), b)).toBeCloseTo(2);
    expect(correlation(b.map((x) => 2 * x), b)).toBeCloseTo(1);
  });

  it("reads VaR as the 5th-percentile loss", () => {
    const rets = Array.from({ length: 101 }, (_, i) => (i - 50) / 1000); // -5% .. +5%
    expect(quantile(rets, 0.05)).toBeCloseTo(-0.045);
    expect(valueAtRisk(rets)).toBeCloseTo(0.045);
  });

  it("builds a growth-of-$10k path and a risk table", () => {
    expect(growthOf([50, 75])).toEqual([10_000, 15_000]);
    const dates = ["2024-01-01", "2024-01-02", "2024-01-03", "2025-01-01"];
    const rows = riskTable(["A", "M"], dates, [[100, 102, 101, 110], [100, 101, 100.5, 105]], 1);
    expect(rows[1].beta).toBeCloseTo(1);
    expect(rows[0].totalReturn).toBeCloseTo(0.1);
  });
});
