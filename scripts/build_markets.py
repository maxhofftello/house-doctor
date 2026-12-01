"""Build data/markets.json: one compact row per ZIP for the Markets screener.

Reads the per-prefix files in public/housing/zips/ (made by process_housing.py).
Row: [zip, city, state, metro, value, rent, rentEstimated, value1y, value5y, rent1y, crashDrop, recoveredYear, vol]
"""
import glob, json, os, sys

src = sys.argv[1] if len(sys.argv) > 1 else "public/housing/zips"
out = sys.argv[2] if len(sys.argv) > 2 else "data/markets.json"
rows = []
for f in sorted(glob.glob(os.path.join(src, "*.json"))):
    for z, r in json.load(open(f)).items():
        if not r.get("value") or not r.get("rent"):
            continue
        # Zillow's rent index misreads a few luxury vacation ZIPs (summer rentals as monthly rent). Skip them.
        if r["rent"] > 15000 or (r["value"] > 500000 and r["rent"] / r["value"] > 0.02):
            continue
        c = r.get("crash2008") or {}
        rows.append([
            z, r["city"], r["state"], r["metro"], r["value"], r["rent"], 1 if r["rentEstimated"] else 0,
            r["value1y"], r["value5y"], r["rent1y"], c.get("drop"), int(c["recovered"][:4]) if c.get("recovered") else None,
            r.get("valueVol"),
        ])
json.dump(rows, open(out, "w"), separators=(",", ":"))
print(len(rows), "rows", os.path.getsize(out) // 1024, "KB")
