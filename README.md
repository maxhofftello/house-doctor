# House Doctor

**A checkup for every investment.** Every rental property and portfolio gets a 0–100 health score (Healthy / Stable / Watch / Critical) with the findings behind it, vital signs, stress tests and a prognosis from simulated futures.

**Know what can go wrong before you put money in.** Rental properties, stocks, funds and crypto, analyzed the way
professional risk teams do it: real data, stress tests through real crises, and thousands of simulated futures.

| Tool | What it does |
|---|---|
| **Property checkup** (`/analyze`) | Any US ZIP: cash flow, returns, financing options, year-one taxes, 10-year projection, six stress tests, 4,000 simulated futures |
| **Market scan** (`/markets`) | All ~28,000 ZIP codes underwritten at this week's mortgage rate and ranked: where does a typical rental still cash flow? Filter by state, price, down payment |
| **Portfolio checkup** (`/portfolio`) | Stocks, ETFs, crypto: 1-day Value at Risk (95/99%), expected shortfall, 7 historical crisis replays, risk contribution, look-through sector exposure, a Basel/Kupiec VaR backtest, PDF export |
| **Second opinion** (`/compare`) | Same cash and years: a rental vs. the S&P 500, Nasdaq-100, 60/40, bonds, gold or your own mix; typical, bad and good outcomes and the chance of a loss |
| **My patients** (`/deals`) | Saved rental deals side by side |

## Rental analyzer: what it produces for every deal

| Section | What you get |
|---|---|
| **Verdict** | Strong / Thin margins / High risk / Negative cash flow, in one sentence with the monthly cash flow, 10-year profit and chance of losing money |
| **Key ratios** | Cash-on-cash return, cap rate, DSCR (what lenders check), break-even occupancy, the 1% rule, cash needed to buy |
| **Where the rent goes** | Rent → vacancy → tax, insurance, maintenance, big-repair reserve, management → mortgage → cash flow |
| **10-year projection** | Year-by-year rent, expenses, loan paydown and value; sale at the end; total profit, IRR, equity multiple; where the profit comes from |
| **6 stress tests** | 3 months empty, rent 10% lower, a large surprise repair, taxes/insurance +30%, **a repeat of this ZIP's actual 2008 crash**, and everything at once; shows the cash you'd have to add |
| **4,000 simulated futures** | Prices follow this ZIP's real historical volatility with housing-cycle persistence; rent growth, vacancy and repairs vary yearly. Chance of losing money, of a negative year, of going underwater, and the cash reserve to keep |
| **Financing options** | 20/25/50/100% down and 15- vs 30-year loans: cash in, cash flow, return and chance of a loss |
| **Year-one taxes** | Depreciation (27.5 years), mortgage interest and expenses: taxable income or paper loss and what it's worth at your bracket, with the passive-loss rules explained |
| **Local market** | Home value since 2000 with the 2008 peak and bottom marked, rent since 2015 |
| **My deals** | Save deals and compare them side by side |

Every assumption is editable, and pre-filled values are labeled with their source.

## Data

| Data | Source | Coverage |
|---|---|---|
| Home values | Zillow Home Value Index (ZHVI), monthly since 2000 | 28,023 ZIP codes |
| Rents | Zillow Observed Rent Index (ZORI), monthly since 2015 | 8,355 ZIPs; the other ~19,700 get an estimate from their metro's rent-to-price ratio, clearly labeled |
| Mortgage rates | Freddie Mac Primary Mortgage Market Survey, weekly | US |
| Stocks, ETFs, crypto | Yahoo Finance (via `yahoo-finance2`, server side) | Daily adjusted prices, sectors, fund holdings |

The processed data lives in `public/housing/` (static JSON, one file per 3-digit ZIP prefix). To refresh it,
download the three CSVs into `data/raw/` (`pmms.csv`, `zori.csv`, `zhvi.csv`), run `npm run data`, then
`python3 scripts/build_markets.py` to rebuild the screener table (`data/markets.json`).

Where rent is very high relative to price (1.2%+ a month), vacancy and maintenance defaults are raised (8–12% and
11–15%), since those areas usually see more turnover, missed rent and repairs. A dozen luxury vacation ZIPs whose
Zillow rent reflects seasonal rentals are excluded from the screener and flagged in the analyzer.

Property tax defaults to the US average (1.1% of price) and insurance to 0.5% of price; both vary a lot by county,
so check them for a real deal.

## Run it

```bash
npm install
npm run dev     # http://localhost:3000
npm test        # deal math, taxes, financing, simulation, portfolio risk, comparisons, health scores (36 tests)
```

## Put it online

Import the repo into Vercel and deploy. No keys, databases or environment variables are needed; saved deals and
portfolios live in the browser. Market prices come from Yahoo Finance's unofficial endpoints, which can be slow or
briefly unavailable.

## How the risk numbers work

- **Stress tests** rerun the 10-year projection with one assumption changed. The 2008 scenario uses this ZIP's own
  peak-to-trough fall (for example −77% in Las Vegas 89101, −9% in Austin 78704) spread over 3 years.
- **Simulation**: home value growth is an AR(1) process (persistence 0.6) around your appreciation assumption with
  the ZIP's historical annual volatility, so bad years cluster the way real housing downturns do. Rent growth
  ~ N(your assumption, 2.5%), vacancy varies around your assumption, and each year has a 12% chance of a repair
  costing 1–3% of the price. Seeded, so the same deal always shows the same result.
- **Compare** resamples each fund's real monthly returns in 12-month blocks (keeping crashes and recoveries
  together) from about 2006 on, including 2008. The rental is bought with the same cash (25% down + closing).
- Simplifications: taxes shown for year one only; fixed-rate mortgage, no refinancing, sale at the end of the hold.

For research and education. Not financial advice; verify every number before buying a property.

## Health scores

`lib/health.ts` turns the existing metrics into one 0–100 score with plain-language findings.
- **Property**: cash flow vs. rent (25), DSCR (15), break-even occupancy (15), simulated chance of a loss (30),
  the ZIP's 2008 crash (15), and rent-to-price as an area-risk signal (15). The Market scan has no simulation, so
  its scores use the other parts only.
- **Portfolio**: 1-day 95% VaR (25), max drawdown (20), effective number of holdings (20), worst historical crisis
  (20), and the VaR backtest zone (15).
Grades: 75+ Healthy, 55–74 Stable, 35–54 Watch, under 35 Critical.
