# WoW Forever gold guide

Serve the HTML pages, JavaScript, assets, `prices.json` and `market-history.json` together on a static host. Current AH purchases and sales use **EU Normal – Alliance** TSM `minBuyout` in copper (10,000 copper = 1 gold). The lowest listed buyout does not guarantee a sale. Snapshot version 9 declares `priceField: "minBuyout"`. Only positive finite buyouts are usable. The seven required calculator rows retain `null` for unknown prices and unavailable optional prices are omitted. Manual overrides can still be zero. No bulk CSV is published.

Pricing data from TradeSkillMaster: https://tradeskillmaster.com/forever/eu/normal-alliance . Source: https://public-data.tradeskillmaster.com/forever/eu/realm/normal-alliance/items.csv . No API key, scraping or secrets.

Run `python3 scripts/update_prices.py`. Conditional Last-Modified reuse requires the exact source, subset version and requested IDs plus a valid snapshot; 304 preserves bytes. Failed validation/fetch preserves last good data. `fetchedAt` is local retrieval/seed processing time; `updatedAt` is TSM source time. Conditional requests also require a matching price field. The pinned bank and blacksmithing captures come from `tests/fixtures/alliance-buyout-prices.json` (TSM source time 2026-12-17T21:03:17Z).

The existing Actions workflow conditionally fetches once per scheduled run, updates source-dated history, commits changed snapshot/history together and deploys an explicit public-file allowlist. It runs at `17 */3 * * *` UTC, on main pushes or manually. TSM updates roughly every three hours; GitHub schedules may be delayed. No exact delivery time is promised. Source data older than 48 hours receives a warning.

Active history (schema 2, `priceField: "minBuyout"`) begins with the first verified buyout snapshot. Earlier Alliance `marketValue` observations are preserved unchanged in `docs/data/market-history-alliance-marketValue-archive.json`. The previous 16 regional dates are preserved byte-identically in `docs/data/market-history-eu-region-archive.json`, a historical, non-deployed archive. Regional and Alliance observations cannot be mixed. Git seeding skips other scopes and price fields. UTC day deduplication, 90-day bounds and weekday coverage requirements remain; best weekdays are insufficient until enough Alliance dates exist.

Tests: `node --test tests/*.test.cjs` and `python3 -m unittest discover -s tests -v`.

The calculator shares a total Alchemy-alt count; Tailoring occupies the second primary-profession slot instead of Leatherworking. Monthly production is 15 Arcanite per total alt, 10 salt per Leatherworking alt and a conservative 7 Mooncloth per Tailoring alt (95-hour cooldown). All three products independently select AH net margin or a direct commission with player-supplied materials. Products with zero production contribute zero even without prices. One-time leveling/tool costs and essences are excluded.

DOM-handler tests and syntax: `node --test tests/*.test.cjs`. All Node test files and Python tests run in CI.


The **Alt voorbereiden** tab adds a Dutch, mobile-friendly preparation route. Goldfarm
remains the default tab; its calculations, IDs, checklist and TSM links are retained.
Tabs support Left/Right, Home/End and normal button activation. Both panels remain
readable without JavaScript; the interactive route details require JavaScript.

The independent preparation planner defaults to one identical alt, Alchemy 275 /
Leatherworking 250, and 0% extra procurement reserve. Optional primary 300 has a
manual choice of two complete Alchemy 250–300 blocks. This is a price-conscious
source route with a bounded material-cost comparison, not a globally cheapest
optimizer. Counts are guide estimates; yellow/green skills may need extra crafts.
The planner subtracts its own intermediate production and shows KEEP leftovers.
A Stone is crafted once per alt. The bought Salt Shaker, training and recipe costs
belong in the separate manual allowance (default 0 / not included). Vendor recovery
is also manually entered, never assumed revenue. Secondary leveling is outside the
cost estimate; Dedicated Study remains optional and essences stay out of income.

Gold/item overrides and plan settings persist under `forever-preparation-v1` in
localStorage. Empty override uses source, 0 is valid, invalid input preserves the
last valid price. **Herstel bronprijzen** clears overrides without changing settings
or the Goldfarm calculator. Unknown prices give partial coverage and a known
subtotal, never a fictitious zero or all-in total. Vendor supplies are editable TSM
estimates when available, not asserted fixed vendor prices.

Read [route provenance and count algebra](docs/route-provenance.md) for the source
check date (2026-11-24), complete route derivations, exact production shopping list,
recipe restrictions and evidence limits. `fetchedAt` is processing time; source
row timestamps and actual HTTP Last-Modified are retained separately.

Verification commands (no dependencies or package.json):

```sh
node --test tests/*.test.cjs
python3 -m unittest discover -s tests -v
python3 scripts/update_prices.py
```

The Node DOM adapter covers event handlers, arithmetic and persistence. The release
was also exercised in headless Chromium 148 at widths 1440, 768, 390 and 320:
tab clicks/keyboard navigation, price edits and reload persistence, multi-alt
multiplication, exact route endpoints, optional route selection, offline/partial
feeds, original calculator interaction and mobile overflow. Browser checks found
and fixed a duplicate input/change rerender that detached the next price field.
Live WoW behavior was not tested; the routes remain source-based estimates.


`bank-alt.html` is a standalone Dutch bank-alt tool: eight source-derived green
armor ilvl brackets, expected gross/net material values, buffered buy ceilings,
per-session consumable costs and optional actual-purchase estimates. It includes
a concrete Enchanting 1–140 guide with two bounded price comparisons, shopping and
KEEP tools. The original calculator only gains a link and a small character-level
focus overview in Alt voorbereiden.

Bank prices use the same EU Normal – Alliance `prices.json`, with a labeled, fixed 25-item real
TSM capture embedded for offline/download use. Online valid data takes precedence;
missing values stay unknown. Only gold/item price overrides persist under
`forever-bank-alt-prices-v1`; reset restores the latest loaded source. The embedded
capture intentionally stays dated when online prices move on. Formulas and
all evidence limits are documented in [bank-alt provenance](docs/bank-alt-provenance.md).
Tests use the relevant original extracted sheet fixture in `tests/fixtures`;
no `/reference` folder is needed to run the application or tests.
