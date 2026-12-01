/**
 * Compare investments on equal terms: the same cash, the same number of years, simulated outcomes.
 * Market assets use a block bootstrap of their real monthly returns (12-month blocks keep crashes and
 * recoveries intact); the rental uses the deal simulation in lib/deal.ts. Tested in tests/compare.test.ts.
 */

/** Month-end prices -> monthly returns. `dates` are YYYY-MM-DD, ascending. */
export function monthlyReturns(dates: string[], close: number[]): number[] {
  const ends: number[] = [];
  for (let i = 0; i < dates.length; i++) {
    const last = i === dates.length - 1 || dates[i + 1].slice(0, 7) !== dates[i].slice(0, 7);
    if (last) ends.push(close[i]);
  }
  const out: number[] = [];
  for (let i = 1; i < ends.length; i++) out.push(ends[i] / ends[i - 1] - 1);
  return out;
}

/** Weighted mix of several monthly return series (aligned to the shortest, most recent months). */
export function blend(series: number[][], weights: number[]): number[] {
  const n = Math.min(...series.map((s) => s.length));
  const total = weights.reduce((a, b) => a + b, 0);
  return Array.from({ length: n }, (_, t) => series.reduce((s, r, i) => s + (weights[i] / total) * r[r.length - n + t], 0));
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Outcome = {
  profits: number[]; // sorted, in dollars
  worstDrops: number[]; // sorted, worst peak-to-trough fall along each path (negative)
};

/**
 * Simulate `years` of an asset by stitching together random 12-month blocks of its real history.
 * Returns each run's dollar profit on `amount` and the deepest fall along the way.
 */
export function bootstrap(monthly: number[], amount: number, years: number, runs = 4000, seed = 11, block = 12): Outcome {
  const next = rng(seed);
  const months = years * 12;
  const maxStart = Math.max(1, monthly.length - block);
  const profits: number[] = [];
  const worstDrops: number[] = [];
  for (let k = 0; k < runs; k++) {
    let v = 1;
    let peak = 1;
    let worst = 0;
    for (let m = 0; m < months; ) {
      const s = Math.floor(next() * maxStart);
      for (let j = 0; j < block && m < months; j++, m++) {
        v *= 1 + monthly[(s + j) % monthly.length];
        peak = Math.max(peak, v);
        worst = Math.min(worst, v / peak - 1);
      }
    }
    profits.push(amount * (v - 1));
    worstDrops.push(worst);
  }
  profits.sort((a, b) => a - b);
  worstDrops.sort((a, b) => a - b);
  return { profits, worstDrops };
}

export type Summary = { p5: number; p25: number; p50: number; p75: number; p95: number; pLoss: number; typicalWorstDrop: number | null };

export function quantile(sorted: number[], q: number): number {
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(q * (sorted.length - 1))))];
}

export function summarize(o: Outcome | { profits: number[]; worstDrops?: number[] }): Summary {
  const p = o.profits;
  const d = o.worstDrops && o.worstDrops.length ? o.worstDrops : null;
  return {
    p5: quantile(p, 0.05), p25: quantile(p, 0.25), p50: quantile(p, 0.5), p75: quantile(p, 0.75), p95: quantile(p, 0.95),
    pLoss: p.filter((x) => x < 0).length / p.length,
    typicalWorstDrop: d ? quantile(d, 0.5) : null,
  };
}
