/**
 * Portfolio risk engine: Value at Risk, stress tests, risk attribution, concentration and a VaR backtest.
 * Pure functions on daily price data; no I/O. Tested in tests/risk.test.ts.
 *
 * Conventions: risk is measured on the portfolio as it is held TODAY (current weights applied to past
 * daily returns, i.e. "historical simulation"). Losses are reported as positive numbers.
 */
import { covariance, mean, quantile, std } from "./metrics";

export type Holding = { symbol: string; amount: number };

export function weights(holdings: Holding[]): number[] {
  const total = holdings.reduce((s, h) => s + h.amount, 0);
  return holdings.map((h) => h.amount / total);
}

/** Daily returns of a price row, NaN where either day is missing. */
export function dailyReturns(prices: number[]): number[] {
  const out: number[] = [];
  for (let i = 1; i < prices.length; i++) out.push(prices[i] / prices[i - 1] - 1);
  return out;
}

/** Portfolio daily returns: each day, the weighted sum of the holdings' returns (today's weights). */
export function portfolioReturns(assetReturns: number[][], w: number[]): number[] {
  const n = assetReturns[0]?.length ?? 0;
  const out = new Array<number>(n).fill(0);
  for (let i = 0; i < assetReturns.length; i++) for (let t = 0; t < n; t++) out[t] += w[i] * assetReturns[i][t];
  return out;
}

/** Historical VaR: the loss exceeded on (1 - level) of days, as a positive fraction. */
export function historicalVaR(r: number[], level: number): number {
  return Math.max(0, -quantile(r, 1 - level));
}

/** Expected shortfall (CVaR): the average loss on the days worse than the VaR cutoff. */
export function expectedShortfall(r: number[], level: number): number {
  const cut = quantile(r, 1 - level);
  const tail = r.filter((x) => x <= cut);
  return tail.length ? Math.max(0, -mean(tail)) : 0;
}

const Z: Record<string, number> = { "0.95": 1.6449, "0.99": 2.3263 };
/** Parametric (normal) VaR, for comparison with historical: assumes bell-curve returns. */
export function parametricVaR(r: number[], level: number): number {
  return Math.max(0, -(mean(r) - (Z[String(level)] ?? 1.6449) * std(r)));
}

/** Each holding's share of total portfolio volatility. Shares sum to 1; a hedge can be negative. */
export function riskContributions(assetReturns: number[][], w: number[]): number[] {
  const k = assetReturns.length;
  const cov = assetReturns.map((a) => assetReturns.map((b) => covariance(a, b)));
  const marginal = cov.map((row) => row.reduce((s, c, j) => s + c * w[j], 0));
  const total = w.reduce((s, wi, i) => s + wi * marginal[i], 0);
  return Array.from({ length: k }, (_, i) => (total > 0 ? (w[i] * marginal[i]) / total : 0));
}

/** How many equally sized positions this portfolio "acts like" (1 / sum of squared weights). */
export function effectiveHoldings(w: number[]): number {
  return 1 / w.reduce((s, x) => s + x * x, 0);
}

export function maxDrawdownOf(r: number[]): number {
  let wealth = 1;
  let peak = 1;
  let worst = 0;
  for (const x of r) {
    wealth *= 1 + x;
    peak = Math.max(peak, wealth);
    worst = Math.min(worst, wealth / peak - 1);
  }
  return worst;
}

export function betaOf(asset: number[], market: number[]): number {
  return covariance(asset, market) / std(market) ** 2;
}

// ---------------------------------------------------------------- stress tests

export const SCENARIOS = [
  { id: "gfc", name: "2008 financial crisis", start: "2007-10-09", end: "2009-03-09", note: "Banks failed; US stocks fell more than 50% over 17 months." },
  { id: "2011", name: "2011 US debt downgrade", start: "2011-07-22", end: "2011-10-03", note: "S&P downgraded US government debt; Europe's debt crisis spread." },
  { id: "2015", name: "2015–16 China & oil selloff", start: "2015-11-03", end: "2016-02-11", note: "China slowdown fears and oil below $30." },
  { id: "2018", name: "2018 Q4 rate scare", start: "2018-09-20", end: "2018-12-24", note: "The Fed kept raising rates; stocks fell about 20% into Christmas Eve." },
  { id: "covid", name: "2020 COVID crash", start: "2020-02-19", end: "2020-03-23", note: "The fastest crash on record: about a third in five weeks." },
  { id: "2022", name: "2022 inflation & rate shock", start: "2022-01-03", end: "2022-10-12", note: "Stocks and bonds fell together as rates rose fast." },
  { id: "2025", name: "2025 tariff shock", start: "2025-02-19", end: "2025-04-08", note: "New US tariffs; the S&P 500 fell about 19% in seven weeks." },
] as const;

export type PriceTable = { dates: string[]; prices: Record<string, (number | null)[]> };

/** First index with date >= d, or -1. */
function indexOnOrAfter(dates: string[], d: string): number {
  return dates.findIndex((x) => x >= d);
}
function lastOnOrBefore(dates: string[], d: string): number {
  for (let i = dates.length - 1; i >= 0; i--) if (dates[i] <= d) return i;
  return -1;
}

export type StressResult = {
  id: string;
  name: string;
  note: string;
  start: string;
  end: string;
  loss: number; // dollar change (negative = loss)
  pct: number;
  market: number | null; // benchmark % move over the same window
  perHolding: { symbol: string; change: number; proxied: boolean }[];
  proxied: string[]; // holdings estimated from beta x market because they weren't trading yet
};

/**
 * Replay a historical window on today's holdings (buy-and-hold through it). Holdings that didn't
 * trade then are estimated as beta x the benchmark move, the standard "proxy" approach, and flagged.
 */
export function replay(holdings: Holding[], table: PriceTable, scenario: (typeof SCENARIOS)[number], betas: Record<string, number>, bench: string): StressResult | null {
  const i0 = indexOnOrAfter(table.dates, scenario.start);
  const i1 = lastOnOrBefore(table.dates, scenario.end);
  if (i0 < 0 || i1 <= i0) return null;
  const move = (s: string): number | null => {
    const a = table.prices[s]?.[i0];
    const b = table.prices[s]?.[i1];
    return a != null && b != null ? b / a - 1 : null;
  };
  const market = move(bench);
  const proxied: string[] = [];
  const perHolding = holdings.map((h) => {
    let m = move(h.symbol);
    let isProxy = false;
    if (m == null) {
      if (market == null) return { symbol: h.symbol, change: 0, proxied: true };
      m = (betas[h.symbol] ?? 1) * market;
      isProxy = true;
      proxied.push(h.symbol);
    }
    return { symbol: h.symbol, change: h.amount * m, proxied: isProxy };
  });
  const total = holdings.reduce((s, h) => s + h.amount, 0);
  const loss = perHolding.reduce((s, p) => s + p.change, 0);
  return { id: scenario.id, name: scenario.name, note: scenario.note, start: scenario.start, end: scenario.end, loss, pct: loss / total, market, perHolding, proxied };
}

/** Hypothetical "market moves X%" shock, translated to each holding through its beta. */
export function marketShock(holdings: Holding[], betas: Record<string, number>, shock: number) {
  const perHolding = holdings.map((h) => ({ symbol: h.symbol, change: h.amount * (betas[h.symbol] ?? 1) * shock }));
  return { loss: perHolding.reduce((s, p) => s + p.change, 0), perHolding };
}

// ---------------------------------------------------------------- VaR backtest

export type Backtest = {
  days: { date: string; ret: number; varLimit: number; breach: boolean }[];
  breaches: number;
  expected: number;
  kupiecLR: number;
  kupiecPass: boolean;
  zone: "green" | "yellow" | "red";
};

/**
 * Backtest a 99% one-day historical VaR the way bank regulators do: each day, compute VaR from the
 * previous `window` days, then check whether that day's loss was worse. Over 250 days you expect about
 * 2.5 breaches. Kupiec's test asks if the breach count is plausible; the Basel "traffic light" grades it.
 */
export function backtestVaR(dates: string[], r: number[], level = 0.99, window = 250, testDays = 250): Backtest | null {
  if (r.length < window + 20) return null;
  const n = Math.min(testDays, r.length - window);
  const start = r.length - n;
  const days = [];
  for (let t = start; t < r.length; t++) {
    const v = historicalVaR(r.slice(t - window, t), level);
    days.push({ date: dates[t + 1] ?? dates[t], ret: r[t], varLimit: v, breach: r[t] < -v });
  }
  const x = days.filter((d) => d.breach).length;
  const p = 1 - level;
  const kupiecLR = kupiec(x, n, p);
  // Basel zones are defined for 250 days at 99%; scale the cutoffs if the sample is shorter.
  const scale = n / 250;
  const zone = x <= 4 * scale ? "green" : x <= 9 * scale ? "yellow" : "red";
  return { days, breaches: x, expected: n * p, kupiecLR, kupiecPass: kupiecLR < 3.841, zone };
}

/** Kupiec proportion-of-failures likelihood ratio; compare with 3.841 (chi-square, 1 dof, 95%). */
export function kupiec(x: number, n: number, p: number): number {
  const ll = (q: number) => (n - x) * Math.log(1 - q) + (x > 0 ? x * Math.log(q) : 0);
  const phat = x / n;
  if (x === 0) return -2 * ll(p);
  if (x === n) return -2 * (ll(p) - 0);
  return -2 * (ll(p) - ll(phat));
}

// ---------------------------------------------------------------- full report

export type Report = {
  total: number;
  lookbackDays: number;
  from: string;
  to: string;
  var95: number;
  var99: number;
  es95: number;
  paramVar95: number;
  var10d99: number;
  volatility: number;
  beta: number | null;
  maxDrawdown: number;
  worstDay: { date: string; ret: number };
  bestDay: { date: string; ret: number };
  contributions: { symbol: string; money: number; risk: number; beta: number | null; vol: number }[];
  effectiveN: number;
  series: { date: string; value: number }[];
  returns: number[];
  returnDates: string[];
};

/**
 * Build the core report from aligned prices (same dates for every symbol) over the lookback window.
 * `benchIndex` points at the benchmark row in `prices` (not part of the holdings), or -1.
 */
export function buildReport(holdings: Holding[], dates: string[], prices: number[][], benchIndex: number): Report {
  const w = weights(holdings);
  const total = holdings.reduce((s, h) => s + h.amount, 0);
  const assetR = holdings.map((_, i) => dailyReturns(prices[i]));
  const r = portfolioReturns(assetR, w);
  const benchR = benchIndex >= 0 ? dailyReturns(prices[benchIndex]) : null;
  const rDates = dates.slice(1);
  let worst = 0;
  let best = 0;
  r.forEach((x, i) => { if (x < r[worst]) worst = i; if (x > r[best]) best = i; });
  const contrib = riskContributions(assetR, w);
  let wealth = total;
  const series = [{ date: dates[0], value: total }, ...r.map((x, i) => ({ date: rDates[i], value: (wealth *= 1 + x) }))];
  const var99 = historicalVaR(r, 0.99);
  return {
    total,
    lookbackDays: r.length,
    from: dates[0],
    to: dates[dates.length - 1],
    var95: historicalVaR(r, 0.95) * total,
    var99: var99 * total,
    es95: expectedShortfall(r, 0.95) * total,
    paramVar95: parametricVaR(r, 0.95) * total,
    var10d99: var99 * Math.sqrt(10) * total,
    volatility: std(r) * Math.sqrt(252),
    beta: benchR ? betaOf(r, benchR) : null,
    maxDrawdown: maxDrawdownOf(r),
    worstDay: { date: rDates[worst], ret: r[worst] },
    bestDay: { date: rDates[best], ret: r[best] },
    contributions: holdings.map((h, i) => ({
      symbol: h.symbol,
      money: w[i],
      risk: contrib[i],
      beta: benchR ? betaOf(assetR[i], benchR) : null,
      vol: std(assetR[i]) * Math.sqrt(252),
    })),
    effectiveN: effectiveHoldings(w),
    series,
    returns: r,
    returnDates: rDates,
  };
}
