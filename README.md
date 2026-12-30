# Runway Lab

**Make room for tomorrow.** A local-first founder's cash notebook for comparing three cash scenarios and understanding how receipts, recurring costs, one-offs and financing assumptions affect possible runway.

A small, dependency-free planning tool with an editorial finance dashboard rather than an opaque prediction model.

## Start here

- Open `index.html` in a modern desktop or mobile browser.
- Or, with Node 18+: run `npm start`, then open `http://127.0.0.1:4174`.
- Run `npm test` for the deterministic model and DOM contract smoke checks (not a real-browser visual test).
- Run `npm run build` to create `dist/Runway-Lab.html`, a single file that can be opened offline with no server.
- No npm install, external API, or account required.

## What it does

1. Enter opening cash, the forecast horizon and a display currency (USD, INR, EUR, GBP or AED).
2. Edit three independently configurable scenarios: Base, Upside and Downside.
3. Set recurring month-one receipts and payments, compounded monthly growth rates, a one-off payment and a hypothetical financing inflow.
4. Compare all three scenarios on a live cash chart, review recurring burn and break-even, and inspect a fully reconciled monthly ledger.
5. Export all scenario rows to CSV. Inputs save locally when browser storage is permitted.

There is no currency conversion; changing currency only relabels values. The sample data is entirely fictional. Changes persist in the browser; reset actions ask first because they replace local assumptions.

## Model

For month m >= 1:

- Receipts(m) = rounded(month-one receipts × (1 + monthly receipt growth)^(m−1))
- Payments(m) = rounded(month-one recurring payments × (1 + monthly payment growth)^(m−1))
- Net = receipts − payments − one-off payment + financing inflow
- Closing cash = opening cash + net
- Next month's opening cash = previous month's closing cash

Forecast rows are rounded to two decimal places. Growth applies from month 2. One-off events outside the selected horizon do not enter the model. Inputs support non-negative amounts up to 1 billion, monthly growth from −95% to +25%, and a 3–36 month model (five preset horizon selections in the UI). The chart is based on end-of-month cash; an intra-month shortfall may happen sooner.

**Runway** = first month-end cash is at or below zero, or month 0 if opening cash is zero. The model retains negative balances and does not erase an earlier shortfall if cash later recovers. “>18 months” means no projected depletion in the 18-month horizon, not an unlimited runway.

**First-month recurring burn** = recurring payments minus receipts, excluding financing and one-offs. A negative burn is a recurring surplus.

**Recurring break-even** = first month receipts cover recurring payments, excluding one-off expenses and financing. This does not imply accounting profitability.

## Design

Inspired by the clarity of editorial financial reports: a cool porcelain surface, midnight navy masthead, ultramarine feature panel, warm amber accents, crisp typographic hierarchy and dense but legible charts and ledger. The broad direction was researched using Pinterest's [dashboard design notes](https://guide.pinterest.com/design/dashboard-with-tiles/) and [Sandhill planner reference](https://in.pinterest.com/pin/1136314549765762881/). The interface, chart implementation and logo are original and do not use downloaded reference artwork.

## Architecture

- `engine.js`: pure normalization, simulation, comparison and CSV export functions, loaded in browser and Node.
- `app.js`: UI events, localStorage persistence, accessible dashboard and chart.
- `index.html` / `styles.css`: semantic responsive interface; system typography and CSS, no external assets.
- `serve.js`: minimal loopback-only static server, serving an explicit allowlist.
- `build.js`: offline HTML packaging.
- `tests/`: built-in Node test runner.
- `.github/workflows/ci.yml`: runs tests and offline build on GitHub Actions.

## Privacy and limitations

Inputs never leave the application. There are no analytics, network requests, server databases or API keys. Local storage is not encrypted; avoid using sensitive real data on shared browsers. Downloaded CSV files are not encrypted.

This is an educational scenario illustration, not an accounting system, financial advice, or a guarantee of available financing. It simplifies cash timing, tax, debt, FX, working capital and other complexities. Validate actual cash receipts and payments with qualified professionals before making consequential business decisions.

## License

MIT.

### Verification scope

The automated suite includes 25 engine tests and 12 browser-entry contract smoke tests using a minimal DOM/storage fixture. They exercise the shipped event handlers and calculations, including scenario selection, local restore, copy/reset confirmations, input validation, horizon and currency controls, and CSV generation. Actual browser visual rendering, screen reader behavior and native download behavior still need manual browser review.
