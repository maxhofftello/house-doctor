import { NextResponse } from "next/server";
import { yf } from "@/lib/yahoo";

/** GET /api/search?q=nike -> matching tickers (stocks, ETFs, indexes). */
export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 40);
  if (!q) return NextResponse.json({ results: [] });
  try {
    const res = await yf.search(q, { quotesCount: 8, newsCount: 0 });
    const results = res.quotes
      .filter((x): x is typeof x & { symbol: string } => "symbol" in x && typeof x.symbol === "string")
      .filter((x) => ["EQUITY", "ETF", "INDEX", "MUTUALFUND", "CRYPTOCURRENCY"].includes(String(x.quoteType)))
      .map((x) => ({
        symbol: x.symbol,
        name: ("longname" in x && x.longname) || ("shortname" in x && x.shortname) || x.symbol,
        type: String(x.quoteType),
        exchange: "exchDisp" in x ? String(x.exchDisp ?? "") : "",
      }));
    return NextResponse.json({ results });
  } catch {
    return NextResponse.json({ results: [] });
  }
}
