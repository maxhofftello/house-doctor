import { NextResponse } from "next/server";
import { cleanSymbols, yf } from "@/lib/yahoo";

export const revalidate = 86400;

export type Profile = {
  symbol: string;
  name: string;
  type: string;
  assetClass: "Stocks" | "Bonds" | "Commodities" | "Crypto" | "Cash" | "Other";
  /** Sector weights; for funds this is a look-through of what the fund holds. Sums to ~1 for stock exposure. */
  sectors: Record<string, number>;
  price: number | null;
};

const SECTOR_NAMES: Record<string, string> = {
  realestate: "Real Estate", consumer_cyclical: "Consumer Cyclical", basic_materials: "Basic Materials",
  consumer_defensive: "Consumer Defensive", technology: "Technology", communication_services: "Communication Services",
  financial_services: "Financial Services", utilities: "Utilities", industrials: "Industrials", energy: "Energy", healthcare: "Healthcare",
};

/** GET /api/profile?symbols=NKE,SPY,TLT -> asset class and sector exposure per holding. */
export async function GET(req: Request) {
  const symbols = cleanSymbols(new URL(req.url).searchParams.get("symbols"), 25);
  if (!symbols.length) return NextResponse.json({ error: "No valid symbols" }, { status: 400 });
  const profiles = await Promise.all(symbols.map(profile));
  return NextResponse.json({ profiles });
}

async function profile(symbol: string): Promise<Profile> {
  const base: Profile = { symbol, name: symbol, type: "", assetClass: "Other", sectors: {}, price: null };
  try {
    const r = await yf.quoteSummary(symbol, { modules: ["quoteType", "assetProfile", "fundProfile", "topHoldings", "price"] });
    const type = r.quoteType?.quoteType ?? "";
    const name = r.price?.longName ?? r.price?.shortName ?? symbol;
    const price = r.price?.regularMarketPrice ?? null;
    if (type === "EQUITY") {
      const sector = r.assetProfile?.sector ?? "Other";
      return { symbol, name, type, assetClass: "Stocks", sectors: { [sector]: 1 }, price };
    }
    if (type === "CRYPTOCURRENCY") return { symbol, name, type, assetClass: "Crypto", sectors: {}, price };
    const category = (r.fundProfile?.categoryName ?? "").toLowerCase();
    const sectors: Record<string, number> = {};
    for (const entry of r.topHoldings?.sectorWeightings ?? []) {
      for (const [k, v] of Object.entries(entry)) if (typeof v === "number" && v > 0) sectors[SECTOR_NAMES[k] ?? k] = v;
    }
    const stockShare = Object.values(sectors).reduce((a, b) => a + b, 0);
    const assetClass: Profile["assetClass"] =
      /government|bond|treasury|corporate|muni|credit|income|duration|inflation/.test(category) ? "Bonds"
      : /money market|ultrashort|cash/.test(category) ? "Cash"
      : /commodit|precious|gold|energy limited/.test(category) ? "Commodities"
      : /digital|crypto|bitcoin/.test(category) ? "Crypto"
      : stockShare > 0.5 ? "Stocks"
      : "Other";
    return { symbol, name, type, assetClass, sectors: assetClass === "Stocks" ? sectors : {}, price };
  } catch {
    return base;
  }
}
