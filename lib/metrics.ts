/**
 * Return and risk math on daily price series. Pure functions, no I/O, tested in tests/metrics.test.ts.
 * Conventions: 252 trading days a year, simple daily returns, risk-free rate as an annual decimal.
 */

export const TRADING_DAYS = 252;

export type Series = { symbol: string; dates: string[]; close: number[] };

/** Keep only dates every series has, so returns line up day by day. */
export function align(series: Series[]): { dates: string[]; prices: number[][] } {
  if (!series.length) return { dates: [], prices: [] };
  const maps = series.map((s) => new Map(s.dates.map((d, i) => [d, s.close[i]])));
  const dates = series[0].dates.filter((d) => maps.every((m) => m.has(d)));
  return { dates, prices: maps.map((m) => dates.map((d) => m.get(d)!)) };
}

export function returns(prices: number[]): number[] {
  const out: number[] = [];
  for (let i = 1; i < prices.length; i++) out.push(prices[i] / prices[i - 1] - 1);
  return out;
}

export function mean(xs: number[]): number {
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

export function std(xs: number[]): number {
  const m = mean(xs);
  return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1));
}

/** Compound annual growth rate between the first and last price. */
export function cagr(prices: number[], dates: string[]): number {
  const years = (Date.parse(dates[dates.length - 1]) - Date.parse(dates[0])) / (365.25 * 864e5);
  return (prices[prices.length - 1] / prices[0]) ** (1 / years) - 1;
}

export function totalReturn(prices: number[]): number {
  return prices[prices.length - 1] / prices[0] - 1;
}

export function annualVolatility(rets: number[]): number {
  return std(rets) * Math.sqrt(TRADING_DAYS);
}

export function sharpe(rets: number[], rf = 0.04): number {
  return ((mean(rets) - rf / TRADING_DAYS) / std(rets)) * Math.sqrt(TRADING_DAYS);
}

/** Percent below the running high at each point (0 at a new high, -0.3 = 30% below). */
export function drawdowns(prices: number[]): number[] {
  let peak = -Infinity;
  return prices.map((p) => {
    peak = Math.max(peak, p);
    return p / peak - 1;
  });
}

export function maxDrawdown(prices: number[]): number {
  return Math.min(...drawdowns(prices));
}

/** Linear-interpolated quantile, q in [0, 1]. */
export function quantile(xs: number[], q: number): number {
  const s = [...xs].sort((a, b) => a - b);
  const pos = (s.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return s[lo] + (s[hi] - s[lo]) * (pos - lo);
}

/** Historical one-day Value at Risk: the loss exceeded on (1 - level) of days, as a positive fraction. */
export function valueAtRisk(rets: number[], level = 0.95): number {
  return -quantile(rets, 1 - level);
}

export function covariance(a: number[], b: number[]): number {
  const ma = mean(a);
  const mb = mean(b);
  let s = 0;
  for (let i = 0; i < a.length; i++) s += (a[i] - ma) * (b[i] - mb);
  return s / (a.length - 1);
}

export function correlation(a: number[], b: number[]): number {
  return covariance(a, b) / (std(a) * std(b));
}

/** How much an asset moves for each 1% move in the benchmark. */
export function beta(asset: number[], bench: number[]): number {
  return covariance(asset, bench) / std(bench) ** 2;
}

/** Value of `start` dollars invested at the first price. */
export function growthOf(prices: number[], start = 10_000): number[] {
  return prices.map((p) => (p / prices[0]) * start);
}

export type RiskRow = {
  symbol: string;
  totalReturn: number;
  cagr: number;
  volatility: number;
  sharpe: number;
  maxDrawdown: number;
  var95: number;
  beta: number | null;
};

export function riskTable(symbols: string[], dates: string[], prices: number[][], benchIndex: number | null, rf = 0.04): RiskRow[] {
  const rets = prices.map(returns);
  return symbols.map((symbol, i) => ({
    symbol,
    totalReturn: totalReturn(prices[i]),
    cagr: cagr(prices[i], dates),
    volatility: annualVolatility(rets[i]),
    sharpe: sharpe(rets[i], rf),
    maxDrawdown: maxDrawdown(prices[i]),
    var95: valueAtRisk(rets[i]),
    beta: benchIndex == null ? null : beta(rets[i], rets[benchIndex]),
  }));
}

export function correlationMatrix(prices: number[][]): number[][] {
  const rets = prices.map(returns);
  return rets.map((a) => rets.map((b) => correlation(a, b)));
}
