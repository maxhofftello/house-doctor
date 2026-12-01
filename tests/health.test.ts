import { describe, expect, it } from "vitest";
import { dealHealth, gradeOf, portfolioHealth, scale } from "@/lib/health";

describe("health scores", () => {
  it("scales and grades", () => {
    expect(scale(5, 0, 10)).toBe(0.5);
    expect(scale(-1, 0, 10)).toBe(0);
    expect(scale(0.2, 0.5, 0)).toBeCloseTo(0.6); // lower is better
    expect(gradeOf(80)).toBe("Healthy");
    expect(gradeOf(60)).toBe("Stable");
    expect(gradeOf(40)).toBe("Watch");
    expect(gradeOf(10)).toBe("Critical");
  });

  it("a strong rental scores high, a money-loser scores low", () => {
    const good = dealHealth({ cashFlow: 500, rent: 2000, dscr: 1.6, breakEven: 0.7, pLoss: 0.02, crashDrop: -0.1 });
    const bad = dealHealth({ cashFlow: -900, rent: 2000, dscr: 0.6, breakEven: 1.3, pLoss: 0.55, crashDrop: -0.65 });
    expect(good.score).toBeGreaterThanOrEqual(85);
    expect(good.grade).toBe("Healthy");
    expect(bad.score).toBeLessThan(10);
    expect(bad.grade).toBe("Critical");
    expect(bad.findings[0].tone).toBe("bad");
  });

  it("works without a simulation (screener rows)", () => {
    const h = dealHealth({ cashFlow: 200, rent: 1500, dscr: 1.3, breakEven: 0.85, pLoss: null, crashDrop: null });
    expect(h.score).toBeGreaterThan(0);
    expect(h.score).toBeLessThan(100);
  });

  it("portfolio: concentrated and volatile scores worse than diversified and calm", () => {
    const calm = portfolioHealth({ var95Pct: 0.009, maxDrawdown: -0.12, effectiveN: 6, topSector: 0.2, zone: "green", worstCrashPct: -0.18 });
    const wild = portfolioHealth({ var95Pct: 0.04, maxDrawdown: -0.55, effectiveN: 1.2, topSector: 0.9, zone: "red", worstCrashPct: -0.6 });
    expect(calm.score).toBeGreaterThan(80);
    expect(wild.score).toBeLessThan(10);
  });
});

it("very high rent-to-price lowers the score and says why", () => {
  const base = { cashFlow: 400, rent: 1300, dscr: 1.8, breakEven: 0.7, pLoss: null, crashDrop: -0.1 };
  const normal = dealHealth({ ...base, rentRatio: 0.01 });
  const distressed = dealHealth({ ...base, rentRatio: 0.028 });
  expect(distressed.score).toBeLessThan(normal.score - 10);
  expect(distressed.findings.some((f) => f.text.includes("higher-risk area"))).toBe(true);
});
