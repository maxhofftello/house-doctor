import { NextResponse } from "next/server";
import { cleanSymbols, yf } from "@/lib/yahoo";

export const revalidate = 300;

/** GET /api/quote?symbols=TTWO,EA -> name, price, market value, P/E, type. */
export async function GET(req: Request) {
  const symbols = cleanSymbols(new URL(req.url).searchParams.get("symbols"));
  if (!symbols.length) return NextResponse.json({ error: "No valid symbols" }, { status: 400 });
  const quotes = await Promise.all(
    symbols.map(async (symbol) => {
      try {
        const q = await yf.quote(symbol);
        return {
          symbol,
          name: q.longName ?? q.shortName ?? symbol,
          type: q.quoteType ?? "",
          price: q.regularMarketPrice ?? null,
          change: q.regularMarketChangePercent ?? null,
          marketCap: q.marketCap ?? null,
          pe: q.trailingPE ?? null,
          forwardPe: q.forwardPE ?? null,
          currency: q.currency ?? "USD",
        };
      } catch {
        return { symbol, name: symbol, type: "", price: null, change: null, marketCap: null, pe: null, forwardPe: null, currency: "USD" };
      }
    }),
  );
  return NextResponse.json({ quotes });
}
