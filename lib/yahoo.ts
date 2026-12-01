import "server-only";
import YahooFinance from "yahoo-finance2";

/** One shared client. Yahoo's endpoints are unofficial: every call here can fail, so callers catch. */
export const yf = new YahooFinance({ suppressNotices: ["yahooSurvey"] });

export const RANGES = { "1y": 1, "3y": 3, "5y": 5, "10y": 10, max: 20 } as const;
export type Range = keyof typeof RANGES;

export function rangeStart(range: string): Date {
  const years = RANGES[range as Range] ?? 5;
  const d = new Date();
  d.setFullYear(d.getFullYear() - years);
  return d;
}

/** Ticker symbols: letters, digits, dot, dash, caret, equals (e.g. BRK-B, ^GSPC, EURUSD=X). */
export function cleanSymbols(raw: string | null, max = 8): string[] {
  return [...new Set((raw ?? "").split(",").map((s) => s.trim().toUpperCase()))]
    .filter((s) => /^[A-Z0-9.^=-]{1,15}$/.test(s))
    .slice(0, max);
}
