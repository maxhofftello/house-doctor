"use client";

import type { Inputs } from "./deal";

export type SavedDeal = { id: string; name: string; zip: string | null; inputs: Inputs; savedAt: number };
const KEY = "underwrite:deals:v1";

export function loadDeals(): SavedDeal[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]") as SavedDeal[];
    return Array.isArray(v) ? v.sort((a, b) => b.savedAt - a.savedAt) : [];
  } catch {
    return [];
  }
}

export function saveDeal(d: Omit<SavedDeal, "savedAt">) {
  try {
    localStorage.setItem(KEY, JSON.stringify([{ ...d, savedAt: Date.now() }, ...loadDeals().filter((x) => x.id !== d.id)]));
  } catch {
    /* storage blocked */
  }
}

export function deleteDeal(id: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify(loadDeals().filter((x) => x.id !== id)));
  } catch {
    /* ignore */
  }
}
