> For AI agents: the documentation index is at [https://mcp.exhibitview.net/llms.txt](https://mcp.exhibitview.net/llms.txt). A markdown version of every page is available by adding .md to its URL (the home page is https://mcp.exhibitview.net/index.md).

MCP tools reference

# The seven research tools.

The ExhibitView MCP gives your assistant seven read-only tools: five for legaltech deals and two for legal and legaltech conferences. None of them change any data. Each section below lists what the tool does, its inputs, an example question and the arguments an assistant would send, what comes back, and a short real result.

The example results were captured from the live server at https://mcp.exhibitview.net/public/mcp on 26 December 2026 (deals dataset 2026-12-22.6, events dataset events-2026-12-22.4). They are trimmed: long fields are shortened and some fields are left out. Your results will show the dataset version they came from.

## How the tools fit together

- Start with `search_transactions` or `summarize_activity` for a question about a period, a category or an investor.
- Use `resolve_company` when you have a company name, domain or URL. It returns the exact name and the deal ids the other tools accept.
- Use `get_company_history` for everything one company raised or bought, and `get_transaction` for the full evidence on one deal.
- Use `search_events` to find conferences and `get_event` for one event's sources, claims and conflicts.

Every result includes the dataset version, a verification notice and a `how_to_cite` line. Most results also include `next_steps`, which name the follow-up call to make. Pending and borderline deal records are hidden unless you ask for them, and every result says how many were hidden.

## search_transactions

Searches legaltech deals by keywords or a short question, or by company, buyer, investor, category, round, type and date. Words like acquired, raised, contracts or IP in the query filter by type or category. Close spellings are used only when nothing matches exactly, and the result says so. Filters are case and accent insensitive. Results include source links and paging.

### Inputs

All inputs are optional.

- `query` (text, up to 200 characters): keywords or a short question. Every meaningful word must match.
- `company` (text): company name, domain or URL, such as harvey.ai. Matches the company as target and as buyer.
- `buyer` (text): the acquirer, for deals where this company is the buyer.
- `investor` (text): an investor name, for rounds this investor took part in.
- `type`: one of funding, funding_disclosure, debt_financing, acquisition, merger, majority_investment, asset_purchase or unresolved. funding_disclosure (historical totals) is shown only when asked for; unresolved means pending leads.
- `category`: one of contracts, litigation_and_discovery, intellectual_property, legal_research, legal_operations, billing, courts, immigration, other_legaltech or unclassified. Aliases such as ediscovery, IP and legal ops work. An unknown value returns the valid list.
- `round`: one of Pre-seed, Seed, Pre-Series A, Series A to Series E, Growth or Strategic. "Series A" includes "Series A-1". An unknown value returns the valid list.
- `start_date`, `end_date` (dates, YYYY-MM-DD).
- `date_basis`: announcement (default, the original deal date), activity (announcements and extensions) or completion (closing milestones).
- `include_pending` (true or false, default false): include unresolved, borderline and supplied-only records. They stay labelled.
- `limit` (1 to 100, default 20) and `offset` (default 0) for paging.

### Example

Question: "Show Harvey's September 2026 funding with source links."

```json
{"company": "harvey.ai", "type": "funding", "start_date": "2026-09-01", "end_date": "2026-09-30"}
```

### What comes back

The coverage window, the number of matches, `next_offset` for the next page (null on the last page), and a list of deals. Each deal has its id, company, type, category, announcement date, buyer or investors, round, review status, dated milestones with amounts and currencies, and source links.

```json
{
  "dataset_version": "2026-12-22.6",
  "coverage": {"start": "2026-01-01", "end": "2026-12-22", "exhaustive": false},
  "date_basis": "announcement",
  "total_matches": 1,
  "next_offset": null,
  "transactions": [
    {
      "id": "harvey-2026-09-09-funding",
      "company": "Harvey",
      "type": "funding",
      "category": "legal_research",
      "announcement_date": "2026-09-09",
      "review_status": "reviewed",
      "milestones": [
        {"date": "2026-09-09", "kind": "announcement",
         "amount": {"value": 550000000, "currency": "USD", "qualifier": "reported"}},
        {"date": "2026-09-24", "kind": "extension",
         "amount": {"value": 50000000, "currency": "USD", "qualifier": "reported"},
         "notes": "US$50M extension to the September 9 US$550M round; combined total US$600M."}
      ],
      "sources": [
        {"url": "https://www.harvey.ai/blog/harvey-raises-dollar550m-at-a-dollar155b-valuation-to-help-legal-teams-own-their-intelligence"}
      ]
    }
  ],
  "how_to_cite": "ExhibitView legaltech deals dataset, version 2026-12-22.6, https://mcp.exhibitview.net"
}
```

## resolve_company

Turns a company name, alias, domain or URL into the exact names and transaction ids in the dataset. Matching is case and accent insensitive. The names and ids it returns are the values `get_company_history` and `get_transaction` accept.

### Inputs

- `name` (text, required): company name, alias, domain or URL.

### Example

Question: "What has Harvey raised in 2026, and what has it acquired?" An assistant usually resolves the name first.

```json
{"name": "harvey.ai"}
```

### What comes back

A `status` of match (one exact company), candidates (up to 10 ranked options) or none. Each match lists its roles (target, buyer, investor) and its deal ids, each labelled with a review status. Pending ids are unconfirmed.

```json
{
  "dataset_version": "2026-12-22.6",
  "query": "harvey.ai",
  "status": "match",
  "matches": [
    {
      "company": "Harvey",
      "company_id": "harvey",
      "roles": ["target", "buyer"],
      "ids": [
        {"id": "harvey-2026-09-09-funding", "role": "target", "review_status": "reviewed"},
        {"id": "aida-2026-10-29-acquisition", "role": "buyer", "review_status": "reviewed"},
        {"id": "hexus-2026-01-23-acquisition", "role": "buyer", "review_status": "pending"}
      ],
      "website": "https://www.harvey.ai"
    }
  ],
  "how_to_cite": "ExhibitView legaltech deals dataset, version 2026-12-22.6, https://mcp.exhibitview.net"
}
```

Trimmed: the full result lists eight ids for Harvey.

## get_transaction

Gets one deal with all its milestones, source links, original report excerpts and noted conflicts. An unknown id returns a not found message.

### Inputs

- `transaction_id` (text, required): an id from `search_transactions`, `get_company_history` or `resolve_company`.

### Example

Question: "When did Harvey acquire Aida, and was a price disclosed?"

```json
{"transaction_id": "aida-2026-10-29-acquisition"}
```

### What comes back

The full record: company, product description, category, type, dates, buyer or investors, round, each milestone with its evidence level and notes, sources and notes on scope. An evidence note explains that the evidence comes from the research reports and that links were not checked again at import.

```json
{
  "dataset_version": "2026-12-22.6",
  "transaction": {
    "id": "aida-2026-10-29-acquisition",
    "company_name": "Aida",
    "category": "other_legaltech",
    "type": "acquisition",
    "announcement_date": "2026-10-29",
    "buyer": "Harvey",
    "milestones": [
      {"date": "2026-10-29", "kind": "announcement", "amount": null,
       "review_status": "reviewed", "evidence_level": "report_primary",
       "notes": "Terms not disclosed. Co-founders and search/ML engineers join Harvey product and engineering. Harvey's fifth acquisition of 2026."}
    ],
    "review_status": "reviewed",
    "sources": [
      {"url": "https://legaltechnology.com/harvey-makes-fifth-acquisition-of-2026-with-aida/"},
      {"url": "https://www.artificiallawyer.com/2026/10/29/harvey-buys-aida-5th-purchase-in-2026/"}
    ],
    "notes": ["Adjacent scope: legaltech buyer, non-legal target (acqui-hire for Harvey's context layer)."]
  },
  "how_to_cite": "ExhibitView legaltech deals dataset, version 2026-12-22.6, https://mcp.exhibitview.net"
}
```

## get_company_history

Gets every recorded funding round and acquisition for one company, as buyer or target, with the original evidence. It includes historical disclosures and earlier deals whose completion falls in the coverage period.

### Inputs

- `company` (text, required): company name, domain or URL. `resolve_company` returns the exact name to use.
- `include_pending` (true or false, default false): include pending and borderline records.

### Example

Question: "Show Harvey's recorded funding history and separate extensions from separate rounds."

```json
{"company": "Harvey"}
```

### What comes back

The number of deals, how many pending records were hidden (with a hint to repeat the call with `include_pending`), and each deal in full, including report excerpts.

```json
{
  "dataset_version": "2026-12-22.6",
  "company_query": "Harvey",
  "total_transactions": 4,
  "pending_records_hidden": 4,
  "hint": "4 pending or borderline record(s) also match. Repeat with include_pending=true to see them, and describe them as unconfirmed.",
  "transactions": [
    {"id": "harvey-2026-03-25-funding", "type": "funding", "round": "Growth", "announcement_date": "2026-03-25",
     "milestones": [{"kind": "announcement", "amount": {"value": 200000000, "currency": "USD"}}]},
    {"id": "harvey-2026-07-28-funding", "type": "funding", "round": "Strategic", "announcement_date": "2026-07-28",
     "milestones": [{"kind": "announcement", "amount": null}]},
    {"id": "harvey-2026-09-09-funding", "type": "funding", "announcement_date": "2026-09-09",
     "milestones": [{"kind": "announcement", "amount": {"value": 550000000, "currency": "USD"}},
                    {"kind": "extension", "amount": {"value": 50000000, "currency": "USD"}}]},
    {"id": "aida-2026-10-29-acquisition", "type": "acquisition", "buyer": "Harvey", "announcement_date": "2026-10-29",
     "milestones": [{"kind": "announcement", "amount": null}]}
  ],
  "how_to_cite": "ExhibitView legaltech deals dataset, version 2026-12-22.6, https://mcp.exhibitview.net"
}
```

## summarize_activity

Counts unique deals and dated milestones and works out cautious subtotals of disclosed funding and debt, kept separate by currency. It does not claim global market totals. Paging inputs do not limit the calculation, and the result lists the ids it counted so you can fetch their sources.

### Inputs

The same inputs as `search_transactions`: `query`, `company`, `buyer`, `investor`, `type`, `category`, `round`, `start_date`, `end_date`, `date_basis`, `include_pending`, `limit` and `offset`. All are optional.

### Example

Question: "How many legaltech acquisitions were announced in October 2026?"

```json
{"type": "acquisition", "start_date": "2026-10-01", "end_date": "2026-10-31"}
```

### What comes back

The number of unique deals, counts by type and by month, disclosed amount subtotals per currency, anything left out of the subtotals, the ids counted and the rules behind the numbers.

```json
{
  "dataset_version": "2026-12-22.6",
  "date_basis": "announcement",
  "unique_transactions": 9,
  "by_type": {"acquisition": 9},
  "by_month": {"2026-10": {"unique_transactions": 9, "milestones": 9}},
  "disclosed_amount_subtotals": {},
  "omitted_from_subtotals": [],
  "transaction_ids": ["bundledocs-2026-10-01-acquisition", "kl-software-technologies-2026-10-06-acquisition",
    "technologies-leya-2026-10-07-acquisition", "forentec-2026-10-14-acquisition", "revir-technologies-2026-10-15-acquisition",
    "page-2026-10-26-acquisition", "aida-2026-10-29-acquisition", "andri-2026-10-29-acquisition", "lexpera-2026-10-30-acquisition"],
  "rules": [
    "Counts cover this collection, not every global deal.",
    "Equity and debt, and different currencies, stay separate. Acquisition prices are not financing."
  ],
  "how_to_cite": "ExhibitView legaltech deals dataset, version 2026-12-22.6, https://mcp.exhibitview.net"
}
```

## search_events

Searches upcoming legal and legaltech conferences by keywords, dates, year, place, category and format. Query, country, city and category are case and accent insensitive (Zurich finds Zürich), and country and city accept aliases such as USA, UK, England, Swiss and NYC. Past events are left out, relative to today unless you set `as_of`. Events without confirmed dates are hidden unless you ask for them. Recurring leads are not scheduled events. The event data is research that has not been independently verified; results keep conflicts and sources.

### Inputs

All inputs are optional.

- `query` (text): keywords or a short question, such as "legaltech conferences in New York". Every meaningful word must match.
- `country`, `city` (text): names or aliases.
- `category` (text): for example dedicated_legaltech, broader_legal_industry, legal_operations, litigation_ediscovery, bar_association, technology_law or in_house_counsel. An unknown value returns the valid list.
- `attendance_format`: in-person, hybrid or virtual.
- `year`: 2026 or 2027.
- `start_date`, `end_date` (dates, YYYY-MM-DD): events whose dates overlap this range.
- `as_of` (date): the day that counts as today when leaving out past events.
- `include_dates_pending` (true or false, default false): include editions without confirmed dates.
- `limit` (1 to 100, default 25) and `offset` (default 0) for paging.

### Example

Question: "Which legaltech conferences are in New York?"

```json
{"query": "legaltech conferences in New York", "limit": 2}
```

### What comes back

The coverage window, the number of matches, `next_offset` and a list of events. Each event has its id, name, aliases, dates, city, country, venue, format, organizer, categories, topics, audience, source links, review status, schedule status, conflicting values and notes.

```json
{
  "dataset_version": "events-2026-12-22.4",
  "as_of": "2026-12-26",
  "coverage": {"start": "2026-10-10", "end": "2027-12-31"},
  "total_matches": 3,
  "next_offset": 2,
  "events": [
    {
      "id": "legalweek-new-york-2027",
      "name": "Legalweek 2027",
      "start_date": "2027-03-01",
      "end_date": "2027-03-03",
      "city": "New York",
      "country": "United States",
      "venue": "North Javits",
      "attendance_format": "in-person",
      "organizer": "ALM",
      "official_website": "https://www.event.law.com/legalweek",
      "review_status": "supplied_unverified",
      "schedule_status": "dated"
    },
    {"id": "nacdl-national-voir-dire-college-2027", "start_date": "2027-06-24", "city": "New York"}
  ],
  "how_to_cite": "ExhibitView legal events research, version events-2026-12-22.4, https://mcp.exhibitview.net"
}
```

## get_event

Gets one deduplicated event edition with the original research claims, source links, notes and conflicting field values. Verification dates in the supplied research are claims, not independent verification. An unknown id returns a not found message.

### Inputs

- `event_id` (text, required): an id from `search_events`.

### Example

Question: "How reliable are the Legalweek 2027 dates?"

```json
{"event_id": "legalweek-new-york-2027"}
```

### What comes back

Everything `search_events` returns for the event, plus the original claims from each research file that mentioned it.

```json
{
  "dataset_version": "events-2026-12-22.4",
  "event": {
    "id": "legalweek-new-york-2027",
    "name": "Legalweek 2027",
    "start_date": "2027-03-01",
    "end_date": "2027-03-03",
    "venue": "North Javits",
    "review_status": "supplied_unverified",
    "last_verified": null,
    "research_as_of": "2026-12-22",
    "conflicts": {
      "venue": ["North Javits Center, 445 11th Ave.", "North Javits Center"],
      "organizer": ["ALM / Law.com", "ALM"]
    },
    "registration_url": "https://www.event.law.com/legalweek/",
    "notes": [
      "Organizer page is under 2026-exhibitors path but has 2027 heading and dates. Third-party calendars show March 8-11; organizer takes precedence.",
      "2026-12-22 research: checked on the organizer site."
    ]
  },
  "how_to_cite": "ExhibitView legal events research, version events-2026-12-22.4, https://mcp.exhibitview.net"
}
```

## Prompts and reference

The server also offers five ready-made prompts: `legaltech_deal_brief` (one company or one month), `market_roundup` (a month, quarter or year), `acquirer_activity` (what one buyer bought), `category_landscape` (one segment, such as contracts) and `event_shortlist` (events for a role and date range). The `exhibitview://reference` resource lists the valid filter values with live counts, the coverage dates, the dataset versions and what the server can and cannot answer.

## Calling the tools directly

The server speaks MCP over Streamable HTTP at `https://mcp.exhibitview.net/public/mcp` with no sign-in. Most people connect it to an assistant (see the [setup guides](https://mcp.exhibitview.net/setup)), but you can also call it with any HTTP client. To list the tools:

```text
curl -s -X POST https://mcp.exhibitview.net/public/mcp \
  -H 'content-type: application/json' \
  -H 'accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

To call one:

```text
curl -s -X POST https://mcp.exhibitview.net/public/mcp \
  -H 'content-type: application/json' \
  -H 'accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"resolve_company","arguments":{"name":"harvey.ai"}}}'
```

The result comes back as JSON text in `content` and as `structuredContent`. Requests are rate limited: on HTTP 429, wait for the time in Retry-After before trying again. See [usage and analytics](https://mcp.exhibitview.net/usage).

## REST API

The same data is also available as plain read-only JSON at `https://mcp.exhibitview.net/api/v1/`, for spreadsheets, scripts and low-code tools that can't speak MCP. No sign-in or API key, GET only, HTTPS only, no CORS headers (call it from a server or tool, not from browser code). Each endpoint matches one tool above and takes the same filters as query parameters:

- `GET /api/v1/deals`: search deals (`query`, `company`, `buyer`, `investor`, `type`, `category`, `round`, `start_date`, `end_date`, `limit`, `offset`), like search_transactions
- `GET /api/v1/deals/{id}`: one deal with sources, like get_transaction
- `GET /api/v1/summary`: totals by type, month and currency, like summarize_activity
- `GET /api/v1/companies/resolve?name=`: match a company name or domain, like resolve_company
- `GET /api/v1/companies/history?company=`: a company's rounds and acquisitions, like get_company_history
- `GET /api/v1/events`: search legal conferences (`query`, `country`, `city`, `year`, `start_date`, `end_date`, `limit`), like search_events
- `GET /api/v1/events/{id}`: one event, like get_event
- `GET /events.ics`: every upcoming conference as a calendar feed you can subscribe to

```text
curl -s 'https://mcp.exhibitview.net/api/v1/deals?company=Harvey&limit=5'
```

Every answer includes a `how_to_cite` line. The data is CC BY 4.0, and the same rate limits apply as for the MCP server.

## Questions or help

For what the data covers and how it is sourced, see [data coverage and sources](https://mcp.exhibitview.net/data). Email [growth@exhibitview.net](mailto:growth@exhibitview.net) with questions or to report a problem with a tool.
