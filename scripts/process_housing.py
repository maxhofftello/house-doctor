"""Turn Zillow ZHVI/ZORI + Freddie Mac PMMS CSVs into small static JSON files for the site.

Outputs (in OUT):
  rates.json            weekly 30y/15y mortgage rates since 2000
  zips/{prefix}.json    per 3-digit ZIP prefix: summary + quarterly value/rent history per ZIP
  index.json            counts, data dates
"""
import csv, json, os, sys
from datetime import datetime

RAW, OUT = sys.argv[1], sys.argv[2]
os.makedirs(os.path.join(OUT, "zips"), exist_ok=True)

def num(x):
    try:
        return float(x) if x not in ("", None) else None
    except ValueError:
        return None

# ---- mortgage rates
rates = []
with open(os.path.join(RAW, "pmms.csv"), newline="") as f:
    for r in csv.DictReader(f):
        d = datetime.strptime(r["date"].strip('"'), "%m/%d/%Y")
        if d.year < 2000:
            continue
        rates.append([d.strftime("%Y-%m-%d"), num(r["pmms30"]), num(r["pmms15"])])
json.dump({"source": "Freddie Mac Primary Mortgage Market Survey", "rows": rates}, open(os.path.join(OUT, "rates.json"), "w"), separators=(",", ":"))

def load(path):
    with open(path, newline="") as f:
        rd = csv.reader(f)
        head = next(rd)
        dcols = [i for i, h in enumerate(head) if h[:2] in ("19", "20")]
        rows = {}
        for r in rd:
            meta = dict(zip(head[:dcols[0]], r[:dcols[0]]))
            rows[meta["RegionName"].zfill(5)] = (meta, [num(r[i]) for i in dcols])
        return [head[i] for i in dcols], rows

vdates, values = load(os.path.join(RAW, "zhvi.csv"))
rdates, rents = load(os.path.join(RAW, "zori.csv"))

def last(series, dates):
    for i in range(len(series) - 1, -1, -1):
        if series[i] is not None:
            return i, series[i]
    return None, None

def ago(series, i, months):
    j = i - months
    return series[j] if i is not None and j >= 0 else None

def quarterly(series, dates, since):
    out = []
    for d, v in zip(dates, series):
        if d >= since and d[5:7] in ("03", "06", "09", "12") and v is not None:
            out.append([d[:7], round(v)])
    return out

def crash(series, dates):
    """Peak (2004-2008) to trough (2009-2013) drop in home values: the local 2008 crash."""
    pk = [(v, d) for v, d in zip(series, dates) if v and "2004" <= d[:4] <= "2008"]
    tr = [(v, d) for v, d in zip(series, dates) if v and "2009" <= d[:4] <= "2013"]
    if not pk or not tr:
        return None
    p = max(pk)
    t = min(tr)
    # Recovery: first month after the trough back at the old peak.
    rec = next((d for v, d in zip(series, dates) if v and d > t[1] and v >= p[0]), None)
    return {"peak": p[1][:7], "trough": t[1][:7], "drop": round(t[0] / p[0] - 1, 4), "recovered": rec[:7] if rec else None}

import math, statistics

def vol(series):
    """Std dev of 12-month log changes in home value (annual price volatility)."""
    ch = [math.log(series[i] / series[i - 12]) for i in range(12, len(series)) if series[i] and series[i - 12]]
    return round(statistics.stdev(ch[::12]), 4) if len(ch) >= 36 else None

def cagr(series, dates):
    pts = [(d, v) for d, v in zip(dates, series) if v]
    if len(pts) < 60:
        return None
    (d0, v0), (d1, v1) = pts[0], pts[-1]
    yrs = (int(d1[:4]) - int(d0[:4])) + (int(d1[5:7]) - int(d0[5:7])) / 12
    return round((v1 / v0) ** (1 / yrs) - 1, 4)

groups = {}
for z in sorted(set(values) | set(rents)):
    vm, vs = values.get(z, (None, None))
    rm, rs = rents.get(z, (None, None))
    meta = vm or rm
    vi, v = last(vs, vdates) if vs else (None, None)
    ri, r = last(rs, rdates) if rs else (None, None)
    if v is None and r is None:
        continue
    rec = {
        "zip": z,
        "city": meta.get("City", ""),
        "state": meta.get("State", ""),
        "metro": meta.get("Metro", ""),
        "county": meta.get("CountyName", ""),
        "value": round(v) if v else None,
        "valueDate": vdates[vi][:7] if vi is not None else None,
        "value1y": round(v / ago(vs, vi, 12) - 1, 4) if v and ago(vs, vi, 12) else None,
        "value5y": round(v / ago(vs, vi, 60) - 1, 4) if v and ago(vs, vi, 60) else None,
        "rent": round(r) if r else None,
        "rentDate": rdates[ri][:7] if ri is not None else None,
        "rent1y": round(r / ago(rs, ri, 12) - 1, 4) if r and ago(rs, ri, 12) else None,
        "crash2008": crash(vs, vdates) if vs else None,
        "valueVol": vol(vs) if vs else None,
        "valueCagr": cagr(vs, vdates) if vs else None,
        "rentEstimated": False,
        "valueHistory": quarterly(vs, vdates, "2000") if vs else [],
        "rentHistory": quarterly(rs, rdates, "2015") if rs else [],
    }
    groups.setdefault(z[:3], {})[z] = rec

# Estimate rent where Zillow has no rent index: the metro's median rent-to-value ratio x this ZIP's value.
ratios = {}
for g in groups.values():
    for r in g.values():
        if r["rent"] and r["value"] and r["metro"]:
            ratios.setdefault(r["metro"], []).append(r["rent"] / r["value"])
by_state = {}
for g in groups.values():
    for r in g.values():
        if r["rent"] and r["value"]:
            by_state.setdefault(r["state"], []).append(r["rent"] / r["value"])
est = 0
for g in groups.values():
    for r in g.values():
        if not r["rent"] and r["value"]:
            pool = ratios.get(r["metro"]) if len(ratios.get(r["metro"], [])) >= 3 else by_state.get(r["state"])
            if pool and len(pool) >= 3:
                r["rent"] = round(statistics.median(pool) * r["value"])
                r["rentEstimated"] = True
                r["rentDate"] = r["valueDate"]
                est += 1
print("estimated rents:", est)

for prefix, recs in groups.items():
    json.dump(recs, open(os.path.join(OUT, "zips", f"{prefix}.json"), "w"), separators=(",", ":"))

json.dump({
    "zips": sum(len(g) for g in groups.values()),
    "withRent": sum(1 for g in groups.values() for r in g.values() if r["rent"] and not r["rentEstimated"]),
    "withEstimatedRent": sum(1 for g in groups.values() for r in g.values() if r["rentEstimated"]),
    "valuesThrough": vdates[-1][:7],
    "rentsThrough": rdates[-1][:7],
    "ratesThrough": rates[-1][0],
    "sources": ["Zillow Home Value Index (ZHVI)", "Zillow Observed Rent Index (ZORI)", "Freddie Mac PMMS"],
}, open(os.path.join(OUT, "index.json"), "w"), indent=1)
print(json.load(open(os.path.join(OUT, "index.json"))))
