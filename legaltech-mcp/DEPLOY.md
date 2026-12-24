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

## Before every data update

Why: each update can quietly break a known answer, a way of asking, a source link or the server itself. `npm run check:live` runs the three manual test rounds as one command: known answers, different phrasings, bad input, data hygiene, source links and server checks. It uses plain HTTP and no AI calls, so it costs nothing. It exits 1 on any failure and saves every result to `check-live-report.json` (not committed).

Names that must never appear in public output (people, suppliers) are passed in `PRIVATE_TERMS`, comma-separated, and kept out of the repo. Without it the private-name checks are skipped with a warning.

Order, between steps 3 and 5 above:

1. Run it locally before deploying, with the source link check (takes about 2 minutes):
   `npm run site:cf && npx wrangler dev`, then in a second terminal
   `PRIVATE_TERMS="..." npm run check:live -- http://localhost:8787/public/mcp`
2. Fix every FAIL, rebuild, run it again. Dead links fail; WARN lines are links that refuse scripts (open the "check" ones in a browser) and are fine to ship.
3. Deploy (step 4), then run the quick version against production:
   `PRIVATE_TERMS="..." npm run check:live -- --skip-links`
4. If production fails where local passed, roll back (see Rollback) and look at the report.

The expected answers (December deals, Harvey's acquisitions, Legalweek dates and so on) sit in the `FACTS` block at the top of `scripts/check-live.ts`. When the data changes them on purpose, update that block in the same commit. `MCP_URL` works instead of the URL argument.

## On/off switch

`"MCP_PAUSED": "true"` in `wrangler.jsonc` makes `/public/mcp` and `/mcp` return 503 with a short message; the page and sign-ups keep working. Set it to `"false"` and deploy to turn the MCP back on, then check `/health` says `ok`.

## ChatGPT app directory domain check

Why: OpenAI's plugin directory checks that the publisher controls the MCP host before it scans the tools. It shows a token in the dashboard and fetches `https://mcp.exhibitview.net/.well-known/openai-apps-challenge`, expecting exactly that token as plain text.

1. Copy the token from the dashboard.
2. `npx wrangler secret put OPENAI_APPS_CHALLENGE` and paste it. A secret takes effect without a code change, once this route is deployed.
3. Check: `curl https://mcp.exhibitview.net/.well-known/openai-apps-challenge` prints only the token. Without the secret the path returns 404.

## Analytics

Armature records the tool name, timing and success or failure of each call. Tool schemas carry no `telemetry` field, so assistants are never asked to summarise the user's request. Query arguments and returned research are removed before anything is sent.

## Limits

A per-IP rate limit runs at the edge on the sign-up path only (20 requests per 10 seconds). In the Worker, two rate-limit bindings allow 600 MCP requests and 5 sign-ups per minute per IP, plus an in-memory per-isolate limit of 600 per minute. MCP limits are generous on purpose: Claude.ai and ChatGPT users share platform IP addresses, and one question can take 10 or more calls. A 429 response gives a real Retry-After time.

## Rollback

`npx wrangler rollback` returns to the previous Worker version. Data changes are plain JSON in git, so `git revert` and a redeploy undo them.
