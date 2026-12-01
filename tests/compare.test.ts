import { describe, expect, it } from "vitest";
import { blend, bootstrap, monthlyReturns, summarize } from "@/lib/compare";

describe("compare", () => {
  it("turns daily prices into month-end returns", () => {
    const dates = ["2024-01-02", "2024-01-31", "2024-02-01", "2024-02-29", "2024-03-15"];
    const close = [100, 110, 108, 121, 133.1];
    const r = monthlyReturns(dates, close);
    expect(r).toHaveLength(2);
    expect(r[0]).toBeCloseTo(0.1); // Jan 110 -> Feb 121
    expect(r[1]).toBeCloseTo(0.1); // Feb 121 -> Mar 133.1
  });

  it("blends series by weight on their common recent months", () => {
    const b = blend([[0.1, 0.2, 0.3], [0, 0]], [50, 50]);
    expect(b).toEqual([0.1, 0.15]);
  });

  it("a constant 1%/month asset compounds exactly", () => {
    const o = bootstrap(Array(120).fill(0.01), 10_000, 10, 50);
    expect(o.profits[0]).toBeCloseTo(10_000 * (1.01 ** 120 - 1), 4);
    expect(o.worstDrops[0]).toBe(0);
    expect(summarize(o).pLoss).toBe(0);
  });

  it("is repeatable and orders its percentiles", () => {
    const hist = Array.from({ length: 240 }, (_, i) => Math.sin(i * 0.7) * 0.04 + 0.006);
    const a = summarize(bootstrap(hist, 50_000, 10, 1000));
    const b = summarize(bootstrap(hist, 50_000, 10, 1000));
    expect(a).toEqual(b);
    expect(a.p5).toBeLessThan(a.p50);
    expect(a.p50).toBeLessThan(a.p95);
    expect(a.typicalWorstDrop).toBeLessThan(0);
  });
});
