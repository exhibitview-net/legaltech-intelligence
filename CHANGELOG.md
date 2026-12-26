# Changelog

Why this file exists: the server, its data and the packages around it change often. This is the one place to see what changed and when. Dates are when the change went live on mcp.exhibitview.net.

## 26 December 2026

### Added
- Optional OAuth 2.1 sign-in at `/mcp/oauth` (dynamic client registration, PKCE S256, scope `read`, 1-hour access tokens, rotated refresh tokens) for platforms that need per-user authorization. The public endpoint is unchanged.
- Docs pages for setup (`/setup`), every tool (`/tools`) and data coverage and sources (`/data`).
- Markdown copy of every docs page (add `.md`), markdown for clients that send `Accept: text/markdown`, and `llms.txt` in the llms.txt format.
- Legaltech deals web app at `/app`: search deals, events and company histories, installable as an app, works offline for the shell.
- Read-only REST API at `/api/v1/` with the same data, rate limit and pause switch as the MCP server.
- Browser extension for Chrome, Edge and Firefox (`browser-extension/`).
- VS Code extension that registers the server (`vscode-extension/`).
- Agent skill (`skills/exhibitview-legaltech/`) for skills.sh, ClawHub and other agents that read skills.
- Hermes Agent portable plugin (`hermes-plugin/`).
- Power Platform connector definition (`power-platform-connector/`).
- Ownership check routes for directories that verify a server by a file on its domain.
- Conference calendar feed at `/events.ics` (also `/api/v1/events.ics`): every upcoming dated conference as iCalendar, to subscribe to from Google Calendar, Outlook or Apple Calendar. Linked from `/data` and `llms.txt`.
- Bluesky domain handle route `/.well-known/atproto-did`, answered from the `BLUESKY_DID` secret.
- Dataset release files in `datasets/` (deals and events as CSV and JSON, reviewed and dated records only), with a Kaggle `dataset-metadata.json`, a Hugging Face dataset card, `.zenodo.json` and `CITATION.cff`. Rebuilt with `npm run export:datasets`.

### Changed
- Browser extensions and the site's own web app may call the public endpoint from the browser. Other websites are still refused, and the sign-in endpoint keeps its own origin list.

## 24 December 2026

### Added
- Published to the official MCP Registry as `io.github.exhibitview-net/legaltech-intelligence` (version 0.3.0).
- Tool titles and read-only annotations on all seven tools; `/terms` page.

### Removed
- The telemetry input on tools.

## 22 December 2026

- Deals dataset 2026-12-22.6 (223 deals, 1 January to 22 December 2026) and events dataset events-2026-12-22.4 (113 events, October 2026 to December 2027).
