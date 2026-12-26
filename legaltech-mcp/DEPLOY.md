# Deploying and updating the MCP

## Why this exists

The MCP and its connection page run as one Cloudflare Worker (free tier). This file covers what anyone maintaining it needs: the config, the on/off switch, the data update every two weeks and rollback. Account-specific settings stay out of the repo.

## Live addresses

- Page: https://mcp.exhibitview.net/
- MCP endpoint: https://mcp.exhibitview.net/public/mcp (`/mcp` serves the same public read-only tools)
- Optional OAuth endpoint (off until `OAUTH_KV` is bound): https://mcp.exhibitview.net/mcp/oauth, see "Optional OAuth sign-in" below
- Health: `/health` (dataset and events versions), `/service` (coverage)

## Config

`wrangler.jsonc` is not committed because it names the hosting account's zone. Copy `wrangler.example.jsonc` to `wrangler.jsonc` and fill in the route's zone and the KV namespace id. Secrets are set with `npx wrangler secret put`: `TURNSTILE_SECRET` (sign-up bot check), `RESEND_API_KEY` (sign-up notification email) and the analytics ingest values.

## Data update (every two weeks)

1. Collect the period's research as JSON (funding rounds and acquisitions, with source links).
2. Add it as one update file in `data/source-reports/` (shape documented at the top of `scripts/add_research_updates.py`). Bump `dataset_version` and `coverage_end`. An update can list `supersedes`: undated leads that a dated record now replaces.
3. Run `npm run data:build` and `npm test`.
4. Deploy: `SITE_URL=https://mcp.exhibitview.net npm run deploy:cf`
5. Check `/health` shows the new `dataset_version`, and edit the coverage dates on the page (`../MCP/index.html`, `usage.html`, `llms.txt`), then run `npm run docs:md` so the markdown copies (`index.md`, `usage.md`, `terms.md`) match. Run `npm run export:datasets` too, so the release files in `datasets/` carry the new data.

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

## Muse connector platform ownership check

Why: Muse (platform.muse.ai) asks the submitter to prove they run the MCP host before it tests the connector ("Verify MCP server"). The portal issues a token and fetches `https://mcp.exhibitview.net/.well-known/muse-challenge/<token>`, which must return HTTP 200 with exactly `muse-challenge=<token>` as plain text, with no redirect or sign-in. Muse's tokens expire within days, so set it right before clicking Verify.

1. One time: add `"/.well-known/muse-challenge/*"` to `assets.run_worker_first` in `wrangler.jsonc` (as in `wrangler.example.jsonc`) and deploy. Without it the static site answers the path with 404.
2. `npx wrangler secret put MUSE_CHALLENGE` and paste the token, or the whole `muse-challenge=<token>` line from the portal. For a renewal overlap, paste both tokens separated by a comma.
3. Check: `curl -i https://mcp.exhibitview.net/.well-known/muse-challenge/<token>` returns 200 and only `muse-challenge=<token>`. Any other token, and every token while the secret is unset, returns 404. Then click Verify in the portal.

## Bluesky domain handle

Why: a Bluesky account can use `@mcp.exhibitview.net` as its handle, which shows that the account belongs to whoever runs this site. Bluesky checks it by fetching `https://mcp.exhibitview.net/.well-known/atproto-did` and expecting the account's DID as plain text.

1. One time: add `"/.well-known/atproto-did"` to `assets.run_worker_first` in `wrangler.jsonc` (as in `wrangler.example.jsonc`) and deploy. Without it the static site answers the path with 404.
2. In Bluesky, Settings, then Account, then Handle, then "I have my own domain", choose "No DNS panel" and copy the DID (`did:plc:...`).
3. `npx wrangler secret put BLUESKY_DID` and paste the DID. Anything that is not a DID is ignored (404).
4. Check: `curl https://mcp.exhibitview.net/.well-known/atproto-did` prints only the DID. Then click Verify in Bluesky.

## Conference calendar feed

Why: people who follow legal conferences keep them in a calendar. `/events.ics` (and `/api/v1/events.ics`) serves every upcoming dated event as one iCalendar file (`worker/calendar.ts`, tests in `test/calendar.test.ts`), with stable UIDs so a research update changes events in subscribers' calendars instead of duplicating them. Same per-IP limit as the MCP. The `MCP_PAUSED` switch does not apply: a paused feed would empty every subscriber's calendar.

1. One time: add `"/events.ics"` to `assets.run_worker_first` in `wrangler.jsonc` (as in `wrangler.example.jsonc`) and deploy. `/api/v1/events.ics` is already covered by `"/api/v1/*"`.
2. Check: `curl -sI https://mcp.exhibitview.net/events.ics` shows `content-type: text/calendar; charset=utf-8`, and the body starts with `BEGIN:VCALENDAR`.

## Dataset release files

Why: Zenodo, Kaggle and Hugging Face are where researchers look for datasets. `npm run export:datasets` writes `datasets/` (deals and events as CSV and JSON, reviewed and dated records only, the Kaggle `dataset-metadata.json` and the Hugging Face card `README.md`) plus `.zenodo.json` and `CITATION.cff` at the repo root. Run it after every data update and commit the result; `npm test` fails while the files are out of date. All files use the data license, CC BY 4.0.

- Zenodo: with the GitHub integration switched on for this repository, each GitHub release is archived with the metadata in `.zenodo.json`.
- Kaggle: `kaggle datasets create -p datasets` the first time, then `kaggle datasets version -p datasets -m "<dataset versions>"`. The `id` in `dataset-metadata.json` must match the Kaggle account's username.
- Hugging Face: upload the contents of `datasets/` to a dataset repository; the card's `configs` point at the two CSV files.

## REST API for Power Platform

Why: Power Platform connectors (Power Automate, Power Apps) call plain REST operations described in an OpenAPI 2.0 file and can't speak MCP. Microsoft does not accept MCP-type connectors from independent publishers, so the connector in `power-platform-connector/` (repo root) calls `/api/v1/*` instead. Each GET maps to one MCP tool and runs the same query code (`worker/rest.ts`, tests in `test/rest.test.ts`). Read-only, no auth, no CORS, the same per-IP limits as the MCP (one shared budget, `worker/limits.ts`) and the same `MCP_PAUSED` switch. Pausing the MCP also pauses the API, which breaks the connector for its users while paused.

1. One time: add `"/api/v1"` and `"/api/v1/*"` to `assets.run_worker_first` in `wrangler.jsonc` (as in `wrangler.example.jsonc`) and deploy. Without them the static site answers with 404.
2. Check: `curl -s 'https://mcp.exhibitview.net/api/v1/deals?company=harvey.ai&limit=1'` returns JSON with `transactions`, and `curl -s https://mcp.exhibitview.net/api/v1/events/legalweek-new-york-2027` returns an `event` (or a JSON 404 if that id is gone).
3. The connector's response schemas must keep matching the answers: `test/rest.test.ts` checks every deal and event against `power-platform-connector/ExhibitView Legaltech Intelligence/apiDefinition.swagger.json`. If a data update adds a field type the schema doesn't allow (a new null, for example), that test fails; fix the schema and send the connector update to Microsoft as a pull request.

## Optional OAuth sign-in

Why: some directories (Perplexity's connector directory) only list servers that use per-user authorization or a tenant allowlist. `/mcp/oauth` serves the same seven read-only tools as `/public/mcp`, behind an OAuth 2.1 bearer token. The public endpoint does not change and needs no token. Code: `worker/oauth.ts`, on Cloudflare's `@cloudflare/workers-oauth-provider`. Tests: `test/oauth.test.ts`.

How it works:

- Discovery: `/.well-known/oauth-protected-resource/mcp/oauth` (RFC 9728, also served at `/.well-known/oauth-protected-resource`) and `/.well-known/oauth-authorization-server` (RFC 8414).
- Clients register themselves at `/oauth/register` (RFC 7591, public clients, no secret), send the user to `/oauth/authorize` with PKCE (S256 only) and swap the code at `/oauth/token`. The same `/oauth/token` URL handles refresh and RFC 7009 revocation, as the metadata says.
- The consent page is one click: "ExhibitView Legaltech Intelligence wants to connect. Free and read-only, no account needed." No email, password or personal data. Each approval is an anonymous grant with a random id; KV stores only hashed tokens, the grant and the client registration.
- One scope, `read`. Access tokens last 1 hour; refresh tokens rotate on use and the grant ends 30 days after sign-in, then the user clicks Connect again.
- A missing, wrong, expired or revoked token gets `401` with `WWW-Authenticate: Bearer ... resource_metadata="https://mcp.exhibitview.net/.well-known/oauth-protected-resource/mcp/oauth", scope="read"`.
- The pause switch, rate limits and request size limit apply to `/mcp/oauth` exactly as to `/public/mcp`.

Turning it on (one time):

1. `npx wrangler kv namespace create OAUTH_KV` and copy the id it prints.
2. In `wrangler.jsonc`, copy from `wrangler.example.jsonc`: the `OAUTH_KV` entry in `kv_namespaces` (with the new id), the `OAUTH_LIMITER` rate limit, and the OAuth paths in `assets.run_worker_first` (`/mcp/oauth`, `/oauth/*`, `/.well-known/oauth-protected-resource`, `/.well-known/oauth-protected-resource/*`, `/.well-known/oauth-authorization-server`).
3. `npm test`, then deploy as usual: `SITE_URL=https://mcp.exhibitview.net npm run deploy:cf`.
4. Check: `curl https://mcp.exhibitview.net/.well-known/oauth-authorization-server` returns JSON, `curl -i -X POST https://mcp.exhibitview.net/mcp/oauth` returns 401 with the header above, and `npm run check:live -- --skip-links` still passes against `/public/mcp`.

No secrets are needed: the library generates and stores its own keys in KV.

Turning it off: remove the `OAUTH_KV` binding and deploy. The OAuth paths then return 404 and nothing else changes. Existing tokens stop working.

Redirect URIs: every client registers its own and each authorization must match one exactly (https, or http on localhost). Perplexity's callback is `https://www.perplexity.ai/rest/connections/oauth_callback` (`https://enterprise.perplexity.ai/rest/connections/oauth_callback` for Enterprise). To allow only known clients (the tenant allowlist option), set a comma-separated list in `vars` as `OAUTH_REDIRECT_ALLOWLIST`, for example `"https://www.perplexity.ai/rest/connections/oauth_callback,https://enterprise.perplexity.ai/rest/connections/oauth_callback"`. A trailing `*` matches a prefix. Unset, any client with a valid redirect URI may register, which is what the MCP spec expects. Add more callbacks to that list when another directory asks. Muse registers `https://agent.meta.ai/api/hatch/oauth/callback`; its portal sign-in test uses `https://platform.muse.ai/oauth/credential-test/callback` and its client metadata document names `https://muse.ai/api/hatch/oauth/callback` (all three are `MUSE_CALLBACKS` in `worker/oauth.ts`). If the allowlist is ever set, add all three.

Pre-registered clients: some platforms (a Zapier integration with OAuth v2) need a fixed client id and secret instead of registering themselves. Dynamic registrations expire after 90 days, so create a permanent confidential client instead: `node scripts/oauth-client.mjs --name "Zapier" --redirect <the platform's redirect URL>`. It prints the client id and secret once and the `npx wrangler kv key put --binding OAUTH_KV --remote ...` command that stores the client (secret hashed, no expiry). Nothing in the Worker changes. The token endpoint accepts the secret in the POST body or as HTTP Basic, PKCE is optional for these clients, and the consent page and `read` scope are the same. To remove one, run the delete command the script prints; its access tokens then end within the hour and refreshes fail. The allowlist above applies only to self-registration, not to clients created this way.

KV cost: the free tier allows 1,000 KV writes a day (deletes and lists have their own 1,000). One sign-in uses about six writes and each token refresh about two. Clients refresh only when the hourly token has expired and the user asks something, so a person using it through a working day costs up to about 20 writes. That fits a few dozen daily users. If usage grows, raise `ACCESS_TOKEN_TTL` in `worker/oauth.ts` (fewer refreshes) before thinking about a paid plan. The daily write limit is shared by every Worker on the account, so if it is hit the sign-up form stops saving too; the public endpoint uses no KV and keeps working.

## Analytics

Armature records the tool name, timing and success or failure of each call. Tool schemas carry no `telemetry` field, so assistants are never asked to summarise the user's request. Query arguments and returned research are removed before anything is sent.

## Limits

A per-IP rate limit runs at the edge on the sign-up path only (20 requests per 10 seconds). In the Worker, two rate-limit bindings allow 600 MCP requests and 5 sign-ups per minute per IP, plus an in-memory per-isolate limit of 600 per minute. MCP limits are generous on purpose: Claude.ai and ChatGPT users share platform IP addresses, and one question can take 10 or more calls. A 429 response gives a real Retry-After time.

## Rollback

`npx wrangler rollback` returns to the previous Worker version. Data changes are plain JSON in git, so `git revert` and a redeploy undo them.
