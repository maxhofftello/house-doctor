import { NextResponse } from "next/server";
import markets from "@/data/markets.json";
import rates from "@/public/housing/rates.json";
import { DEFAULTS, areaDefaults, metrics } from "@/lib/deal";
import { dealHealth } from "@/lib/health";

type Row = [string, string, string, string, number, number, number, number | null, number | null, number | null, number | null, number | null, number | null];
const ROWS = markets as Row[];
const LATEST = [...(rates.rows as [string, number | null, number | null][])].reverse().find((r) => r[1] != null)!;

export type MarketRow = {
  zip: string; city: string; state: string; metro: string; value: number; rent: number; rentEstimated: boolean;
  value1y: number | null; value5y: number | null; rent1y: number | null; crash: number | null; recovered: number | null;
  rentRatio: number; cashFlow: number; cashOnCash: number; capRate: number; dscr: number; breakEven: number;
  health: number; grade: string; topFinding: string;
};

const SORTS: Record<string, (r: MarketRow) => number> = {
  health: (r) => r.health * 1e6 + r.cashFlow,
  cashflow: (r) => r.cashFlow,
  coc: (r) => r.cashOnCash,
  cap: (r) => r.capRate,
  ratio: (r) => r.rentRatio,
  growth: (r) => r.value5y ?? -9,
  resilient: (r) => r.crash ?? -9,
};

/**
 * GET /api/markets?state=OH&minPrice=&maxPrice=&realRent=1&down=25&sort=cashflow&limit=100
 * Every ZIP underwritten as a typical home with the standard assumptions at this week's mortgage rate.
 */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const state = (q.get("state") ?? "").toUpperCase();
  const minPrice = Number(q.get("minPrice")) || 0;
  const maxPrice = Number(q.get("maxPrice")) || Infinity;
  const realRent = q.get("realRent") === "1";
  const down = Math.min(100, Math.max(3, Number(q.get("down")) || 25));
  const sort = SORTS[q.get("sort") ?? "health"] ? (q.get("sort") ?? "health") : "health";
  const limit = Math.min(500, Math.max(1, Number(q.get("limit")) || 100));
  const rate = LATEST[1]!;

  let positive = 0;
  let considered = 0;
  const rows: MarketRow[] = [];
  for (const r of ROWS) {
    const [zip, city, st, metro, value, rent, est, value1y, value5y, rent1y, crash, recovered] = r;
    if (state && st !== state) continue;
    if (value < minPrice || value > maxPrice) continue;
    if (realRent && est) continue;
    const m = metrics({ ...DEFAULTS, ...areaDefaults(value, rent), downPct: down, price: value, rent, rate, insurance: Math.round(value * 0.005) });
    considered++;
    if (m.monthly.cashFlow > 0) positive++;
    const h = dealHealth({ cashFlow: m.monthly.cashFlow, rent, dscr: m.dscr, breakEven: m.breakEvenOccupancy, pLoss: null, crashDrop: crash, rentRatio: rent / value });
    rows.push({
      zip, city, state: st, metro, value, rent, rentEstimated: est === 1, value1y, value5y, rent1y, crash, recovered,
      rentRatio: rent / value, cashFlow: m.monthly.cashFlow, cashOnCash: m.cashOnCash, capRate: m.capRate, dscr: m.dscr, breakEven: m.breakEvenOccupancy,
      health: h.score, grade: h.grade, topFinding: h.findings[0]?.text ?? "",
    });
  }
  const key = SORTS[sort];
  rows.sort((a, b) => key(b) - key(a));
  const states = [...new Set(ROWS.map((r) => r[2]))].filter(Boolean).sort();
  return NextResponse.json({ rate, rateDate: LATEST[0], down, considered, positive, rows: rows.slice(0, limit), states });
}
