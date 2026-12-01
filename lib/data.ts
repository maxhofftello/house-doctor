"use client";

/** Market data for a ZIP code, served as static JSON built by scripts/process_housing.py. */
export type ZipData = {
  zip: string; city: string; state: string; metro: string; county: string;
  value: number | null; valueDate: string | null; value1y: number | null; value5y: number | null;
  rent: number | null; rentDate: string | null; rent1y: number | null; rentEstimated: boolean;
  crash2008: { peak: string; trough: string; drop: number; recovered: string | null } | null;
  valueVol: number | null; valueCagr: number | null;
  valueHistory: [string, number][]; rentHistory: [string, number][];
};

export type Rates = { source: string; rows: [string, number | null, number | null][] };

const cache = new Map<string, Promise<unknown>>();
function getJson<T>(url: string): Promise<T> {
  if (!cache.has(url)) cache.set(url, fetch(url).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))))));
  return cache.get(url) as Promise<T>;
}

export async function loadZip(zip: string): Promise<ZipData | null> {
  if (!/^\d{5}$/.test(zip)) return null;
  try {
    const group = await getJson<Record<string, ZipData>>(`/housing/zips/${zip.slice(0, 3)}.json`);
    return group[zip] ?? null;
  } catch {
    return null;
  }
}

export async function loadRates(): Promise<{ date: string; rate30: number; rate15: number | null; rows: Rates["rows"] } | null> {
  try {
    const r = await getJson<Rates>("/housing/rates.json");
    const last = [...r.rows].reverse().find((x) => x[1] != null)!;
    return { date: last[0], rate30: last[1]!, rate15: last[2], rows: r.rows };
  } catch {
    return null;
  }
}
