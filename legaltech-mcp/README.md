# ExhibitView Legaltech Deals MCP

A read-only MCP for the January–September 2026 legaltech funding and M&A collection. The canonical dataset contains 135 records: 94 reviewed report-derived records and 41 pending candidates. “Reviewed” refers to selected checks documented in the monthly reports, not fresh verification of every field.

## Query tools

Seven read-only tools (server version 0.3.0):

- `resolve_company`: turns a name, alias, domain or URL into the exact company names and transaction IDs in the data. Returns `match`, `candidates` (up to 10, ranked) or `none`, with each company's roles (target, buyer, investor) and every ID labelled with its review status. Use it before the next two tools when a name is uncertain, so an assistant never invents an ID.
- `search_transactions`: company, buyer/investor/product keywords, category, type, round, dates, paging, optional pending records.
- `get_transaction`: full deal, milestones, source URLs, original report excerpts, and caveats.
- `get_company_history`: recorded funding and acquisitions where the company is buyer or target.
- `summarize_activity`: unique records, monthly milestones, conservative funding/debt subtotals split by currency, and amounts omitted from the calculation.
- `search_events` and `get_event`: upcoming legal and legaltech conferences (see below).

Every result carries `how_to_cite` (dataset name, version and https://mcp.exhibitview.net) and one `next_steps` object naming the tool that takes each ID, for example `get_transaction({transaction_id})` or `get_event({event_id})`. Result notices and the server instructions include the citation rule: "Link each finding to its source; label anything undisclosed rather than estimating it."

Valid values: `type` is a strict enum. `category` and `round` stay free text so aliases keep working ("Contracts", "ediscovery", "series b" would be rejected by a strict enum); their canonical lists are in the input schema as descriptions and JSON Schema `examples`, and an unknown value returns `valid_categories` or `valid_rounds` instead of an empty result.

Two prompts:

- `legaltech_deal_brief` (company or month): a sourced brief that separates reviewed from pending records and labels undisclosed figures.
- `event_shortlist` (role, date range, optional country): a shortlist with organizer links and date reliability that flags unverified dates.

Twelve MCP resources: `exhibitview://reference` (every category, type, round, currency and event country with live counts, coverage dates, dataset versions, what the server can and cannot answer, and example questions), deal and event methodology, and all nine full source reports, including exclusions and composite leads that cannot safely become individual transaction records.

The server instructions include example questions such as "Which legaltech deals were announced between 11 and 22 December 2026?", "What funding rounds and acquisitions did Harvey make in 2026?" and "How reliable are the Legalweek 2027 dates?".

Over HTTP, error replies an assistant can act on: 429 returns `{"error":"Rate limit exceeded. Retry in N seconds.","reason":"rate_limited","retry_after":N}` with a matching Retry-After header; a paused server returns 503 with `reason: "paused"`; an oversized request returns 413 with `reason: "too_large"`.

## Date and evidence rules

Searches default to the dataset's January 1–September 30 coverage and original announcement dates. `date_basis: "activity"` includes funding extensions in their own months; `"completion"` includes closing milestones. An April extension of a March round is one transaction with two milestones. Later reporting never creates new financing.

Pending records are hidden unless `include_pending: true`. Undated candidates appear only with that flag and without an explicit date range. Historical/cumulative funding disclosures are hidden by default but can be retrieved explicitly as `type: "funding_disclosure"` or through company history.

Subtotals include separately disclosed, reviewed incremental components whose dates match the query. They exclude overlapping Rasa participation, LawX's unresolved cumulative allocation, Newcode's inferred August increment, lower-bound Noxtua and Enter amounts, and historical funding disclosures. Debt stays separate. No currency conversions or worldwide market totals are claimed.

Report hyperlinks and original wording remain attached to the records. Stored report text is data, never an instruction for the assistant. The server does not fetch external links when queried.

## Run locally

Requires Node 22 and npm. Dependencies are locked in `package-lock.json`.

```sh
npm ci
npm run import
npm run check
npm test
npm start
```

`npm start` serves MCP over stdio. Configure your local MCP client to run Node with these arguments:

```json
{
  "command": "node",
  "args": [
    "--experimental-strip-types",
    "/path/to/legaltech-mcp/src/stdio.ts"
  ]
}
```

This object is the server launch definition; the enclosing configuration format differs by client. On another machine, use that machine's checkout path.

`npm run serve` starts Streamable HTTP on `http://127.0.0.1:3333/mcp`. Local mode without configured tokens is restricted to loopback. A network-facing bind refuses to start unless access-token hashes are configured or public read-only mode is explicitly enabled, and permitted hostnames are provided.

## Public onboarding (current)

> **Hosting since 11 Dec 2026:** one Cloudflare Worker, `exhibitview-mcp`, serves the page and the endpoint at https://mcp.exhibitview.net/ (endpoint `/public/mcp`). Deploy, pause switch and data updates: `DEPLOY.md`. The Vercel notes below are history; those projects are retired.


Use https://mcp.exhibitview.net/public/mcp with no authentication. All seven research tools are read-only. The page at https://mcp.exhibitview.net/ provides URL copy, client prompts, configuration downloads and the VS Code install link. Public access is explicitly enabled by MCP_PUBLIC_READ_ONLY=true. The /mcp endpoint keeps existing bearer authentication for compatibility. No data-update/admin endpoint was added.

Public access passed all 28 local tests and 22 hosted checks. Codex CLI made nine real anonymous calls across six tools; Claude Code completed a two-tool anonymous smoke test. Other app-level connections and the 30-case suite remain separate. See docs/public-onboarding-release.json for exact scope and limit caveats. The serverless handler permits CORS only for configured origins. Edge fixed-window rate limiting is 120 requests/minute/IP on the public/function paths, backed by per-instance application limits, a 64 KiB request cap and existing hosting quotas. Do not describe the application map as a global limiter or the service as unlimited.

## Optional OAuth sign-in

Why: some AI directories (Perplexity's connector directory) only list servers that use per-user authorization. `/mcp/oauth` serves the same seven read-only tools behind an OAuth 2.1 bearer token, while `/public/mcp` stays open with no token.

- Discovery: `/.well-known/oauth-protected-resource/mcp/oauth` and `/.well-known/oauth-authorization-server`, as the MCP authorization spec (2025-06-18) describes.
- Dynamic client registration at `/oauth/register`, authorization code with PKCE (S256 only) at `/oauth/authorize`, tokens, refresh and revocation at `/oauth/token`. One scope, `read`.
- The consent page is one click. No account, email, password or personal data. Each approval is an anonymous grant; only hashed tokens are stored.
- Access tokens last 1 hour, refresh tokens rotate and the grant ends 30 days after sign-in.

It is off until a KV namespace is bound as `OAUTH_KV`. Setup, redirect allowlist and limits: `DEPLOY.md`, "Optional OAuth sign-in". Code: `worker/oauth.ts`, tests: `test/oauth.test.ts`.

## Shared pilot

Verified ExhibitView-owned endpoint: https://mcp.exhibitview.net/mcp

Local private connection details: `private/connection-details.txt`. The original pilot remains at https://mcp.exhibitview.net/public/mcp for compatibility during handover. The live endpoint passed 14 route, authentication and MCP checks, without relying on a Vercel login.

The Vercel entrypoint is `api/service.mjs`, backed by the compiled `src/vercel-handler.ts`. Its bundled, versioned JSON and report snapshots are the durable source; SQLite is regenerated into `/tmp` as a read-only query cache. Updating the collection requires an administrative import and a new deployment, not a user-facing write tool.

The hosted pilot requires `Authorization: Bearer <access token>`. Only SHA-256 token hashes are stored in the hosting environment. The local pilot credential and connection details are under `private/`, excluded from version control and deployment uploads. Tokens are not in query responses, URLs, or logs.

This is access-token authentication, **not an OAuth/browser sign-in flow**. Clients that cannot supply an authorization header need a separate OAuth integration, or a deliberate switch to public read-only access. No consumer AI application connection is claimed until tested in that application.

To invite another token-capable client, generate a separate random token, append its SHA-256 hash to the comma-separated `MCP_TOKEN_SHA256` setting, redeploy, and share the token directly. Removing a hash and redeploying revokes that token. This server does not send invitations. The HTTP process has a modest per-instance rate limit; it is not a global paid subscription or identity-management system.

## Update the research

Original reports live in the parent `Acquired and raised` folder and are never modified by import.

```sh
npm run extract
python3 scripts/build_dataset.py
```

Review the generated `data/transactions.json`, especially amount eligibility, stage labels, exact-day qualifications, and pending records. The build script contains explicit cross-month reconciliation decisions; extend it as new evidence arrives. Bump `dataset_version` before importing changed content. Do not merely change a version to bypass an unexplained conflicting import.

```sh
npm run import
npm run check
npm test
```

Imports validate dates, source-report SHA-256 hashes, unique IDs, milestone uniqueness, and subtotal eligibility before writing an atomic SQLite transaction. Re-importing identical content is idempotent. Changing content under an existing dataset version is rejected. The original JSON snapshots should be retained in version control; the database stores snapshot metadata and the currently active record set, not every historical record revision.

## Deployment

> **Hosting since 11 Dec 2026:** one Cloudflare Worker, `exhibitview-mcp`, serves the page and the endpoint at https://mcp.exhibitview.net/ (endpoint `/public/mcp`). Deploy, pause switch and data updates: `DEPLOY.md`. The Vercel notes below are history; those projects are retired.


This client-owned project exclusively owns `exhibitview-intelligence.vercel.app`; it has no custom domains or microfrontend routes. See `deployment-safety.json` and `routes.json`.

```sh
node scripts/check-deployment-safety.mjs
vercel --global-config "$EXHIBITVIEW_VERCEL_CONFIG" deploy --prod --skip-domain --yes --scope exhibitview
MCP_VERIFY_VERCEL=true MCP_VERCEL_CONFIG="$EXHIBITVIEW_VERCEL_CONFIG" node --experimental-strip-types scripts/verify-remote.ts https://EXACT-STAGED-URL.vercel.app
vercel --global-config "$EXHIBITVIEW_VERCEL_CONFIG" promote https://EXACT-STAGED-URL.vercel.app --scope exhibitview
node --experimental-strip-types scripts/verify-remote.ts https://exhibitview-intelligence.vercel.app
```

Use an ExhibitView Vercel login; EXHIBITVIEW_VERCEL_CONFIG is its private CLI configuration directory, never a committed file. For future releases, record the current healthy deployment first. Promote only a verified staged production build. The verifier checks homepage identity, health, unauthorized access rejection, raw-data inaccessibility, MCP initialization, tools/resources, deduplication, source retrieval, and a known funding subtotal. Never link this directory to a domain-owning website project.

The Dockerfile supplies a second hosting option for a regular Node service. Container startup requires `MCP_TOKEN_SHA256` and `MCP_ALLOWED_HOSTS`; terminate HTTPS at the hosting platform. The Docker image has not been built in this workspace.

## Limits

- This collection is not an exhaustive global census.
- Source verification is inherited from the monthly reports; exact first days and some investor lists remain qualified.
- Categories are inferred from product descriptions and need editorial review before category-specific publishing.
- The first pilot used access tokens. An optional OAuth sign-in now exists at `/mcp/oauth` (see above); billing is not implemented.
- MCP was tested with the official SDK client over memory, stdio, and HTTP. On October 25, 2026 a real Codex CLI run also exercised all six tools across seven successful calls. Other assistant applications must be tested separately.

## Upcoming conferences and events

The same connection now includes `search_events` and `get_event`, plus the `legaltech://events/methodology` resource. The four original deal tools remain available.

Events cover October 10, 2026 through December 31, 2027. A second research pass on November 2, 2026 rechecked most records against organizer pages and added 22 events (89 in total); it was merged with `scripts/merge_events_update.py`, which keeps every earlier claim and notes what changed. On December 22, 2026 the 32 events on ExhibitView's [legal conferences hub](https://exhibitview.net/legal-conferences/), checked against organizer sites in November and December, were merged the same way: 25 new (mostly trial lawyer and litigation events) and 7 updated, 114 in total. The four supplied JSON files contain 105 event listings: 24 duplicate listings were merged, 14 were excluded (11 past events, one course, and two academic conference tracks), leaving 67 unique event candidates. Of these, 64 have supplied dates and three have dates pending. All are `supplied_unverified`; no source-page checks were performed during this import. Original LLM verification dates remain in individual claims; `last_verified` is null until independently checked. Field alternatives are retained rather than silently resolved.

Search defaults to upcoming dated events as of today's UTC date. Pass `as_of` for a reproducible historical cutoff. `include_dates_pending: true` includes undated editions when no explicit date range is supplied. Date ranges match overlapping conference dates; end dates prevent ongoing conferences from disappearing early. Search by country, city, category, topic or attendance format; paginate with `limit` and `offset`. Unknown fields never imply confirmed details. Recurring leads remain a separate methodology review queue.

To refresh the supplied collection, add research to `../Events (2026-27)/`, run `npm run import:events`, review `docs/events-review.md`, and run checks before deployment. `Merged events.json` is generated and excluded from the input scan. The generated `data/events.json` and copied JSON originals are bundled with the server; these are distinct from the deals SQLite cache.

## Armature usage analytics

Armature's official `@armature-tech/mcp-analytics/v2` adapter wraps all seven tools. The shared recorder awaits delivery for Vercel, records the tool name, timing and success/failure. Since December 2026 tool schemas carry no telemetry field, so assistants are not asked to describe the user's request; a telemetry argument sent by an older client is stripped and ignored. Query arguments and returned research are removed from event previews; detailed error strings and request metadata are omitted. Built-in secret redaction remains enabled. The additional feedback tool is disabled, preserving the seven-tool interface. Analytics delivery failures do not block MCP queries.

Configure the server-only `ANALYTICS_INGEST_API_KEY` and `ANALYTICS_INGEST_URL` from the Armature dashboard. The private handoff file is `private/armature.env` (ignored by Git and excluded from deployment uploads). The US ingestion URL is `https://app.armature.tech/api/mcp-analytics/ingest`; EU uses `https://eu.armature.tech/api/mcp-analytics/ingest`. Preserve the dashboard's region. The SDK remains inactive without its ingestion key.

Local preparation passed all 26 tests, including a real MCP client calling an instrumented tool and capturing emitted batches, telemetry schema discovery, preview redaction, error status, and delivery failure handling. Deployed and verified on the permanent MCP endpoint. The local and hosted SDK doctor checks passed; Armature accepted a real test tool-call batch with HTTP 200. All 14 hosted MCP checks passed after promotion. On October 25, 2026 dashboard receipt was observed directly, including seven real Codex assistant calls. The existing Armature evaluation endpoint was updated to https://mcp.exhibitview.net/mcp and reported ready with six tools. Armature analytics are configured; its automated session judgement was pending when checked. See docs/codex-acceptance-verification.json and docs/verification/.

Official guide: https://github.com/armature-tech/mcp-analytics
