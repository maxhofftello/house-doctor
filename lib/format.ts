export const money = (x: number | null | undefined, digits = 0) =>
  x == null || !Number.isFinite(x)
    ? "–"
    : `${x < 0 ? "-" : ""}$${Math.abs(x).toLocaleString("en-US", { maximumFractionDigits: digits, minimumFractionDigits: digits })}`;

export const signedMoney = (x: number | null | undefined) =>
  x == null || !Number.isFinite(x) ? "–" : `${x > 0 ? "+" : x < 0 ? "-" : ""}$${Math.abs(Math.round(x)).toLocaleString("en-US")}`;

export const pct = (x: number | null | undefined, digits = 1) =>
  x == null || !Number.isFinite(x) ? "–" : `${(x * 100).toFixed(digits)}%`;

export const signedPct = (x: number | null | undefined, digits = 1) =>
  x == null || !Number.isFinite(x) ? "–" : `${x > 0 ? "+" : ""}${(x * 100).toFixed(digits)}%`;

/** $412K, $1.2M */
export function compact(x: number | null | undefined) {
  if (x == null || !Number.isFinite(x)) return "–";
  const a = Math.abs(x);
  const s = x < 0 ? "-" : "";
  if (a >= 1e6) return `${s}$${(a / 1e6).toFixed(a >= 1e7 ? 0 : 1)}M`;
  if (a >= 1e4) return `${s}$${Math.round(a / 1e3)}K`;
  if (a >= 1e3) return `${s}$${(a / 1e3).toFixed(1)}K`;
  return `${s}$${Math.round(a)}`;
}
