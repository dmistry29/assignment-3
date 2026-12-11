# Priced Out

An interactive D3 exploration of how home values, household incomes, mortgage rates, and location affect home purchasing power. Created for CMSC471 Assignment 3.

## Run

From this repository's root:

```sh
python3 -m http.server 8000
```

Open http://localhost:8000/. VS Code Live Server also works. Do not open the HTML as a file: the browser must fetch local CSV and JSON assets over HTTP. No build step or API key is needed. D3 and TopoJSON are included locally; optional Google Fonts fall back to system fonts when offline.

For GitHub Pages, publish this repository's relevant branch and visit the published site’s root URL. Hosting has not been configured or deployed by this implementation.

## Views

- Indexed national home-value and household-income timeline, with linked year selection.
- Historical mortgage payments against a fixed-rate counterfactual.
- State choropleth using the visitor's entered income, down payment, and mortgage rate.
- National, state, and metro location selector; payment and supported-price calculator.
- Historical snapshot comparisons with consistent assumptions.

## Data and transformations

Supplied files: Zillow national/metro ZHVI (895 records), Zillow state ZHVI (51 records), Census/FRED median household income (42 annual observations), and Freddie Mac/FRED mortgage rates (2,907 weekly observations). The original housing tables have metadata columns followed by monthly date columns; income and rate files use `observation_date` and a named numeric series column.

The JavaScript reshapes housing rows into year/value maps. Home values require 12 valid monthly observations per year and are averaged annually. Rates are averaged from weekly observations. The national shared coverage is 2001–2025. Missing values are not zero-filled or interpolated. Each location must have its own complete annual observations. Dollar values are nominal. National income is household income, not wages or income specific to young adults.

The map uses the same entered income in each state; no state-income dataset was supplied. It must not be described as measuring the typical resident's affordability. Historical comparisons use national income and rates, 20% down, and a 30-year fixed loan. Simulator settings are independent and stay fixed when the year changes; the button explicitly copies the selected year's rate, rounded to one decimal place.

The calculator covers principal and interest only. Taxes, insurance, mortgage insurance, maintenance, HOA fees, closing costs, and other debts are excluded. The 30% budget is an illustrative assumption, not a lending decision. Historical snapshot years do not represent generational cohorts.

## Sources and acknowledgments

- Zillow Research: https://www.zillow.com/research/data/
- U.S. Census Bureau via FRED: https://fred.stlouisfed.org/series/MEHOINUSA646N
- Freddie Mac via FRED: https://fred.stlouisfed.org/series/MORTGAGE30US
- Census-derived U.S. Atlas boundaries: https://github.com/topojson/us-atlas (states-10m.json, version 3)
- D3 v7: https://d3js.org/ (ISC license; copyright notice retained in vendor file)
- TopoJSON Client v3: https://github.com/topojson/topojson-client (ISC license; copyright notice retained in vendor file)
- Course exercises informed filtering, linked views, data joins, and tooltip interactions.

## Submission details still needed

Add the actual team member names and Canvas group number before submission; these were not supplied. The assignment also requires a PDF write-up and live demo/repository URLs. No team identity or deployment URL has been invented.

## Verification

JavaScript syntax checked with `node --check`. Computational checks cover the standard loan formula, zero-interest behavior, inverse affordability calculations, complete-year coverage, all state-name joins, and finite map paths. Browser visual and interaction QA could not run because the browser access host was unavailable.
