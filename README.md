# ExhibitView Legaltech Intelligence

ExhibitView-owned project for legaltech funding and acquisition research, upcoming event candidates, and read-only AI access.

## Project contents
- `legaltech-mcp/`: TypeScript MCP server with six research tools, source reports, data import and tests.
- `MCP/`: HTML connection page, client setup prompts and ExhibitView product introduction.
- `Capital dashboard/`: Interactive HTML funding/acquisitions dashboard with sources, timelines and CSV export.

## Run the MCP locally
Use Node.js 22. In `legaltech-mcp/`, run `npm ci`, `npm run import`, `npm run check`, `npm test`, then `npm start` (stdio) or `npm run serve` (local HTTP).

The public research endpoint is https://mcp.exhibitview.net/public/mcp . No account or token is required. `/mcp` serves the same public read-only tools. No credentials are included in this repository.

## Data boundaries
Deals cover 1 January to 11 December 2026 (dataset 2026-12-11.2). Events cover October 2026–December 2027 and remain supplied research candidates awaiting independent verification. Report-derived reviewed records are not a fresh verification of every field. The collection is not an exhaustive global census. Preserve original source links, dates, pending status and funding/acquisition reconciliation rules.

## Ownership and rollout
This repository belongs to ExhibitView. Since 11 Dec 2026 the MCP and its connection page run as one Cloudflare Worker, `exhibitview-mcp`, at https://mcp.exhibitview.net/ (endpoint https://mcp.exhibitview.net/public/mcp). The old Vercel projects stopped on about 2 Nov 2026 and are retired. Deploy, pause switch and data updates: `legaltech-mcp/DEPLOY.md`. The endpoints are paused since 12 Dec 2026 (`MCP_PAUSED`); the page still loads. The capital dashboard remains a local preview.

No private credentials, dependencies, SQLite caches or local hosting credentials are included. The `launch/` directory inside the MCP project contains evaluation questions and remaining launch work. No open-source license has been selected yet, so all rights are reserved by ExhibitView. Use the hosted endpoint above to query the data.
