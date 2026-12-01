# Underwrite

**Rental property analysis with real risk.** Enter a US ZIP code and Underwrite fills in real local rents, home
values and this week's mortgage rate, then shows whether the deal works and what happens when things go wrong.

## What it produces for every deal

| Section | What you get |
|---|---|
| **Verdict** | Strong / Thin margins / High risk / Negative cash flow, in one sentence with the monthly cash flow, 10-year profit and chance of losing money |
| **Key ratios** | Cash-on-cash return, cap rate, DSCR (what lenders check), break-even occupancy, the 1% rule, cash needed to buy |
| **Where the rent goes** | Rent → vacancy → tax, insurance, maintenance, big-repair reserve, management → mortgage → cash flow |
| **10-year projection** | Year-by-year rent, expenses, loan paydown and value; sale at the end; total profit, IRR, equity multiple; where the profit comes from |
| **6 stress tests** | 3 months empty, rent 10% lower, a large surprise repair, taxes/insurance +30%, **a repeat of this ZIP's actual 2008 crash**, and everything at once; shows the cash you'd have to add |
| **4,000 simulated futures** | Prices follow this ZIP's real historical volatility with housing-cycle persistence; rent growth, vacancy and repairs vary yearly. Chance of losing money, of a negative year, of going underwater, and the cash reserve to keep |
| **Local market** | Home value since 2000 with the 2008 peak and bottom marked, rent since 2015 |
| **My deals** | Save deals and compare them side by side |

Every assumption is editable, and pre-filled values are labeled with their source.

## Data

| Data | Source | Coverage |
|---|---|---|
| Home values | Zillow Home Value Index (ZHVI), monthly since 2000 | 28,023 ZIP codes |
| Rents | Zillow Observed Rent Index (ZORI), monthly since 2015 | 8,355 ZIPs; the other ~19,700 get an estimate from their metro's rent-to-price ratio, clearly labeled |
| Mortgage rates | Freddie Mac Primary Mortgage Market Survey, weekly | US |

The processed data lives in `public/housing/` (static JSON, one file per 3-digit ZIP prefix). To refresh it,
download the three CSVs into `data/raw/` (`pmms.csv`, `zori.csv`, `zhvi.csv`) and run `npm run data`.

Property tax defaults to the US average (1.1% of price) and insurance to 0.5% of price; both vary a lot by county,
so check them for a real deal.

## Run it

```bash
npm install
npm run dev     # http://localhost:3000
npm test        # mortgage math, cash flow, projection, stress tests, simulation
```

## Put it online

Push to GitHub and import into Vercel. No keys, databases or environment variables are needed; saved deals live in
the browser.

## How the risk numbers work

- **Stress tests** rerun the 10-year projection with one assumption changed. The 2008 scenario uses this ZIP's own
  peak-to-trough fall (for example −77% in Las Vegas 89101, −9% in Austin 78704) spread over 3 years.
- **Simulation**: home value growth is an AR(1) process (persistence 0.6) around your appreciation assumption with
  the ZIP's historical annual volatility, so bad years cluster the way real housing downturns do. Rent growth
  ~ N(your assumption, 2.5%), vacancy varies around your assumption, and each year has a 12% chance of a repair
  costing 1–3% of the price. Seeded, so the same deal always shows the same result.
- Simplifications: no income taxes or depreciation, fixed-rate mortgage, no refinancing, sale at the end of the hold.

For research and education. Not financial advice; verify every number before buying a property.
