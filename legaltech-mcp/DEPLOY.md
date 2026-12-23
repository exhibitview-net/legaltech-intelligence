# Deploying and updating the MCP

## Why this exists

The MCP and its connection page run as one Cloudflare Worker (free tier). This file covers what anyone maintaining it needs: the config, the on/off switch, the data update every two weeks and rollback. Account-specific settings stay out of the repo.

## Live addresses

- Page: https://mcp.exhibitview.net/
- MCP endpoint: https://mcp.exhibitview.net/public/mcp (`/mcp` serves the same public read-only tools)
- Health: `/health` (dataset and events versions), `/service` (coverage)

## Config

`wrangler.jsonc` is not committed because it names the hosting account's zone. Copy `wrangler.example.jsonc` to `wrangler.jsonc` and fill in the route's zone and the KV namespace id. Secrets are set with `npx wrangler secret put`: `TURNSTILE_SECRET` (sign-up bot check), `RESEND_API_KEY` (sign-up notification email) and the analytics ingest values.

## Data update (every two weeks)

1. Collect the period's research as JSON (funding rounds and acquisitions, with source links).
2. Add it as one update file in `data/source-reports/` (shape documented at the top of `scripts/add_research_updates.py`). Bump `dataset_version` and `coverage_end`. An update can list `supersedes`: undated leads that a dated record now replaces.
3. Run `npm run data:build` and `npm test`.
4. Deploy: `SITE_URL=https://mcp.exhibitview.net npm run deploy:cf`
5. Check `/health` shows the new `dataset_version`, and edit the coverage dates on the page (`../MCP/index.html`, `usage.html`, `llms.txt`).

Events research is merged with `scripts/merge_events_update.py <update.json> <dataset_version>`, which keeps every earlier claim and notes what changed.

## On/off switch

`"MCP_PAUSED": "true"` in `wrangler.jsonc` makes `/public/mcp` and `/mcp` return 503 with a short message; the page and sign-ups keep working. Set it to `"false"` and deploy to turn the MCP back on, then check `/health` says `ok`.

## Limits

A per-IP rate limit runs at the edge on the sign-up path only (20 requests per 10 seconds). In the Worker, two rate-limit bindings allow 600 MCP requests and 5 sign-ups per minute per IP, plus an in-memory per-isolate limit of 600 per minute. MCP limits are generous on purpose: Claude.ai and ChatGPT users share platform IP addresses, and one question can take 10 or more calls. A 429 response gives a real Retry-After time.

## Rollback

`npx wrangler rollback` returns to the previous Worker version. Data changes are plain JSON in git, so `git revert` and a redeploy undo them.
