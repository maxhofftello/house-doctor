import { NextResponse } from "next/server";
import { cleanSymbols, rangeStart, yf } from "@/lib/yahoo";

export const revalidate = 3600;

/** GET /api/prices?symbols=TTWO,EA&range=5y -> daily adjusted closes per symbol. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const symbols = cleanSymbols(url.searchParams.get("symbols"), 20);
  if (!symbols.length) return NextResponse.json({ error: "No valid symbols" }, { status: 400 });
  const period1 = rangeStart(url.searchParams.get("range") ?? "5y");

  const results = await Promise.all(
    symbols.map(async (symbol) => {
      try {
        const c = await yf.chart(symbol, { period1, interval: "1d" });
        const points = c.quotes
          .filter((q) => (q.adjclose ?? q.close) != null)
          .map((q) => [q.date.toISOString().slice(0, 10), Number((q.adjclose ?? q.close)!.toFixed(4))] as const);
        if (points.length < 2) throw new Error("no prices");
        return {
          symbol,
          name: c.meta.longName ?? c.meta.shortName ?? symbol,
          currency: c.meta.currency ?? "USD",
          dates: points.map((p) => p[0]),
          close: points.map((p) => p[1]),
        };
      } catch {
        return { symbol, error: `Couldn't load prices for ${symbol}` };
      }
    }),
  );
  return NextResponse.json({ series: results });
}
