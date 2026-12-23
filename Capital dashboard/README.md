# Legaltech Capital & Acquisitions dashboard

Open `index.html` with the adjacent `assets` folder, or use the local preview at http://127.0.0.1:8767 while the preview server is running. This is standalone HTML, CSS and JavaScript. No deployment or changes to the existing MCP/site were made.

Uses an embedded snapshot of `../legaltech-mcp/data/transactions.json`, dataset 2026-10-10.2. No access tokens are included. The dashboard computes reviewed-core metrics locally; company launches and pending candidates do not enter the displayed metrics. It contains no conference dashboard.

Includes period/currency/category filters, original-announcement counts, eligible incremental equity totals, month-on-month changes, a three-observation research brief, monthly funding/count charts, the biggest-round exclusion switch, category comparisons, buyer/target relationships, full company histories, original evidence and qualifications, a searchable paginated milestone table, CSV export, and copyable MCP research prompts.

Counts and currencies are separated. The activity table can include an extension or closing without counting it as a new round/acquisition announcement. Month-on-month comparisons describe the collection, not global market growth. No prior-period percentage is shown for January; amounts without eligible disclosed components are not treated as zero funding. Approximate amounts and qualified dates retain their limitations. Debt and other transaction types remain visible separately; cumulative funding disclosures remain in company histories rather than new-money metrics.

`verification.json` records the checks. All nine months were compared with original funding/acquisition counts and eligible USD components. UI checks cover filtering, deduplication, timelines, chart modes, largest-deal exclusion, missing amounts, CSV, clipboard and no horizontal page overflow at 1440px, 1280px and 390px. The evidence table scrolls horizontally on narrow screens. Video/LLM APIs are not involved; copied research prompts require a separately connected MCP assistant.

To refresh the embedded research, run `python3 refresh_data.py`, then recheck the resulting dashboard. Source research itself is not changed by the refresh.

## Visual revision

The dashboard now uses connected monthly trend charts with a fixed month/value/change readout rather than native hover tooltips. The largest-round toggle retains the original chart scale and shows the original total as a dashed comparison. Missing disclosed amounts create gaps rather than zero-valued observations. Funding and acquisition counts use separate trend lines. The category cadence strip shows original round counts for each month and supports month/category drilldown.

Buyer cards are compact relationship rows. Tables use subtle row highlights and brief arrival transitions; KPI changes and chart transitions animate only on interaction/render. Reduced-motion preferences disable the motion. There is no simulated live activity. Additional checks are recorded in `motion-verification.json`.
