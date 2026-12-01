export const pct = (x: number | null | undefined, digits = 1) =>
  x == null || !Number.isFinite(x) ? "–" : `${(x * 100).toFixed(digits)}%`;

export const signedPct = (x: number | null | undefined, digits = 1) =>
  x == null || !Number.isFinite(x) ? "–" : `${x > 0 ? "+" : ""}${(x * 100).toFixed(digits)}%`;

export const num = (x: number | null | undefined, digits = 2) =>
  x == null || !Number.isFinite(x) ? "–" : x.toFixed(digits);

export function money(x: number | null | undefined, currency = "USD") {
  if (x == null || !Number.isFinite(x)) return "–";
  return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: Math.abs(x) >= 100 || x === 0 ? 0 : 2 }).format(x);
}

/** $44.5B, $820M, -$1.1B */
export function bigMoney(x: number | null | undefined) {
  if (x == null || !Number.isFinite(x)) return "–";
  const a = Math.abs(x);
  const sign = x < 0 ? "-" : "";
  if (a >= 1e12) return `${sign}$${(a / 1e12).toFixed(2)}T`;
  if (a >= 1e9) return `${sign}$${(a / 1e9).toFixed(1)}B`;
  if (a >= 1e6) return `${sign}$${(a / 1e6).toFixed(0)}M`;
  return `${sign}$${a.toFixed(0)}`;
}

/** Validated categorical palette for a dark surface, assigned in this order; the benchmark is neutral gray. */
export const PALETTE = ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23", "#9887ef", "#eb6263"];
export const BENCH_COLOR = "#8c8c8c";

export function colorFor(symbol: string, tickers: string[], benchmark: string | null) {
  if (benchmark && symbol === benchmark && !tickers.includes(symbol)) return BENCH_COLOR;
  const i = tickers.indexOf(symbol);
  return PALETTE[(i < 0 ? 0 : i) % PALETTE.length];
}
