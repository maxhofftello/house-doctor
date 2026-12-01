/**
 * Health scores: one 0-100 number per investment, built from the same metrics the pages already show,
 * with plain-language "findings" explaining what pushed the score down. Tested in tests/health.test.ts.
 */

export type Grade = "Healthy" | "Stable" | "Watch" | "Critical";
export type Finding = { tone: "good" | "warn" | "bad"; text: string };
export type Health = { score: number; grade: Grade; findings: Finding[] };

/** Linear 0..1 between a bad and a good value (either direction), clamped. */
export function scale(x: number, bad: number, good: number): number {
  const t = (x - bad) / (good - bad);
  return Math.max(0, Math.min(1, t));
}

export function gradeOf(score: number): Grade {
  return score >= 75 ? "Healthy" : score >= 55 ? "Stable" : score >= 35 ? "Watch" : "Critical";
}

export const GRADE_COLOR: Record<Grade, string> = {
  Healthy: "var(--color-up)",
  Stable: "var(--c-teal)",
  Watch: "var(--color-warn)",
  Critical: "var(--color-down)",
};

const money = (x: number) => `$${Math.abs(Math.round(x)).toLocaleString("en-US")}`;
const pct = (x: number) => `${Math.round(x * 100)}%`;

/** Rental property. `pLoss` and `crashDrop` may be null (screener rows have no simulation). */
export function dealHealth(d: {
  cashFlow: number; rent: number; dscr: number; breakEven: number; pLoss: number | null; crashDrop: number | null;
  /** Monthly rent ÷ price. Very high ratios usually mean a riskier area (turnover, missed rent, old housing). */
  rentRatio?: number | null;
}): Health {
  const parts: [number, number][] = []; // [weight, 0..1]
  const findings: Finding[] = [];
  const cfRatio = d.rent > 0 ? d.cashFlow / d.rent : -1;
  parts.push([25, scale(cfRatio, -0.1, 0.2)]);
  if (d.cashFlow < 0) findings.push({ tone: "bad", text: `Negative cash flow: costs ${money(d.cashFlow)} a month to own` });
  else if (cfRatio < 0.05) findings.push({ tone: "warn", text: `Thin cash flow: ${money(d.cashFlow)} a month, little room for surprises` });
  else findings.push({ tone: "good", text: `Healthy cash flow: ${money(d.cashFlow)} a month after every cost` });

  parts.push([15, scale(Number.isFinite(d.dscr) ? d.dscr : 3, 0.8, 1.4)]);
  if (d.dscr < 1) findings.push({ tone: "bad", text: `Rent doesn't cover the mortgage after expenses (DSCR ${d.dscr.toFixed(2)})` });
  else if (d.dscr < 1.25) findings.push({ tone: "warn", text: `Below what most lenders want (DSCR ${d.dscr.toFixed(2)} vs 1.25)` });

  parts.push([15, scale(d.breakEven, 1.0, 0.75)]);
  if (d.breakEven > 0.95) findings.push({ tone: "bad", text: `Needs ${pct(Math.min(d.breakEven, 9.99))} occupancy just to break even` });

  if (d.pLoss != null) {
    parts.push([30, scale(d.pLoss, 0.5, 0)]);
    findings.push(d.pLoss > 0.2 ? { tone: "bad", text: `Loses money in ${pct(d.pLoss)} of simulated futures` }
      : d.pLoss > 0.08 ? { tone: "warn", text: `Loses money in ${pct(d.pLoss)} of simulated futures` }
      : { tone: "good", text: `Loses money in only ${pct(d.pLoss)} of simulated futures` });
  }
  if (d.rentRatio != null) {
    parts.push([15, scale(d.rentRatio, 0.026, 0.012)]);
    if (d.rentRatio >= 0.018) findings.push({ tone: "warn", text: `Rent is ${(d.rentRatio * 100).toFixed(1)}% of the price a month: usually a higher-risk area (turnover, missed rent, older homes)` });
  }
  const crash = d.crashDrop;
  parts.push([15, crash == null ? 0.5 : scale(crash, -0.7, 0)]);
  if (crash != null && crash < -0.4) findings.push({ tone: "bad", text: `This ZIP lost ${pct(-crash)} of its value in the 2008 crash` });
  else if (crash != null && crash > -0.15) findings.push({ tone: "good", text: `Held up in 2008 (only ${pct(-crash)} down)` });

  const total = parts.reduce((s, [w]) => s + w, 0);
  const score = Math.round((parts.reduce((s, [w, v]) => s + w * v, 0) / total) * 100);
  const order = { bad: 0, warn: 1, good: 2 };
  return { score, grade: gradeOf(score), findings: findings.sort((a, b) => order[a.tone] - order[b.tone]) };
}

/** Stock/ETF portfolio from its risk report. */
export function portfolioHealth(p: {
  var95Pct: number; maxDrawdown: number; effectiveN: number; topSector: number | null; zone: "green" | "yellow" | "red" | null; worstCrashPct: number | null;
}): Health {
  const findings: Finding[] = [];
  const parts: [number, number][] = [
    [25, scale(p.var95Pct, 0.035, 0.008)],
    [20, scale(p.maxDrawdown, -0.5, -0.1)],
    [20, scale(p.effectiveN, 1.5, 8)],
    [20, p.worstCrashPct == null ? 0.5 : scale(p.worstCrashPct, -0.6, -0.15)],
    [15, p.zone == null ? 0.6 : p.zone === "green" ? 1 : p.zone === "yellow" ? 0.4 : 0],
  ];
  if (p.var95Pct > 0.025) findings.push({ tone: "bad", text: `Big daily swings: a 1-in-20 day loses ${(p.var95Pct * 100).toFixed(1)}%` });
  else if (p.var95Pct < 0.012) findings.push({ tone: "good", text: `Calm day to day: a 1-in-20 day loses ${(p.var95Pct * 100).toFixed(1)}%` });
  if (p.effectiveN < 3) findings.push({ tone: "bad", text: `Concentrated: acts like only ${p.effectiveN.toFixed(1)} equal positions` });
  if (p.topSector != null && p.topSector > 0.4) findings.push({ tone: "warn", text: `${pct(p.topSector)} of the money is in one sector` });
  if (p.worstCrashPct != null && p.worstCrashPct < -0.4) findings.push({ tone: "bad", text: `Would lose ${pct(-p.worstCrashPct)} in a 2008-style crash` });
  else if (p.worstCrashPct != null && p.worstCrashPct > -0.2) findings.push({ tone: "good", text: `Worst historical crisis costs ${pct(-p.worstCrashPct)}` });
  if (p.zone === "red") findings.push({ tone: "bad", text: "Risk model failed its backtest: real losses broke the limit too often" });
  else if (p.zone === "yellow") findings.push({ tone: "warn", text: "Risk model is borderline: losses broke the limit more than expected" });
  const total = parts.reduce((s, [w]) => s + w, 0);
  const score = Math.round((parts.reduce((s, [w, v]) => s + w * v, 0) / total) * 100);
  const order = { bad: 0, warn: 1, good: 2 };
  return { score, grade: gradeOf(score), findings: findings.sort((a, b) => order[a.tone] - order[b.tone]) };
}
