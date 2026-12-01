"use client";

import type { Holding } from "./risk";

/** Portfolios live in this browser's localStorage, like research projects. */
export type Portfolio = { id: string; name: string; holdings: Holding[]; createdAt: number; updatedAt: number };

const KEY = "finance-lab:portfolios:v1";

export function loadPortfolios(): Portfolio[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]") as Portfolio[];
    return Array.isArray(v) ? v.sort((a, b) => b.updatedAt - a.updatedAt) : [];
  } catch {
    return [];
  }
}

function saveAll(list: Portfolio[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* storage blocked: keep working in memory */
  }
}

export const getPortfolio = (id: string) => loadPortfolios().find((p) => p.id === id);

export function savePortfolio(p: Portfolio) {
  saveAll([{ ...p, updatedAt: Date.now() }, ...loadPortfolios().filter((x) => x.id !== p.id)]);
}

export function deletePortfolio(id: string) {
  saveAll(loadPortfolios().filter((p) => p.id !== id));
}

export function newPortfolio(name: string, holdings: Holding[] = []): Portfolio {
  const now = Date.now();
  return { id: Math.random().toString(36).slice(2, 10), name, holdings, createdAt: now, updatedAt: now };
}

/** Starting points that show off different risk profiles. */
export const PORTFOLIO_TEMPLATES: { name: string; why: string; holdings: Holding[] }[] = [
  {
    name: "Classic 60/40",
    why: "60% stocks, 40% bonds. The textbook balanced portfolio, and the one 2022 hurt most.",
    holdings: [{ symbol: "VTI", amount: 42000 }, { symbol: "VEU", amount: 18000 }, { symbol: "BND", amount: 40000 }],
  },
  {
    name: "Big Tech",
    why: "Five mega-cap tech stocks. High returns, but how concentrated is the risk?",
    holdings: [{ symbol: "AAPL", amount: 20000 }, { symbol: "MSFT", amount: 20000 }, { symbol: "NVDA", amount: 20000 }, { symbol: "AMZN", amount: 20000 }, { symbol: "GOOGL", amount: 20000 }],
  },
  {
    name: "All-weather mix",
    why: "Stocks, long bonds, gold and commodities, built to hold up in different economies.",
    holdings: [{ symbol: "VTI", amount: 30000 }, { symbol: "TLT", amount: 40000 }, { symbol: "IEF", amount: 15000 }, { symbol: "GLD", amount: 7500 }, { symbol: "DBC", amount: 7500 }],
  },
];
