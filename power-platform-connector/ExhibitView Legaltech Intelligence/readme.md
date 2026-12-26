# ExhibitView Legaltech Intelligence

ExhibitView Legaltech Intelligence is a free research dataset of legaltech funding rounds, acquisitions and upcoming legal and legaltech conferences, with a source link on every record. This connector lets flows, apps and agents search deals by company, buyer, investor, category, round or date, read a company's full deal history, summarize activity by month and currency, and find conferences by place and date. It is read-only and needs no account or key.

## Publisher: ExhibitView

**Stack owner:** ExhibitView

**Contact:** growth@exhibitview.net

## Prerequisites

There are no prerequisites from ExhibitView: no account, sign-up or API key. Independent publisher connectors are premium connectors, so you need a plan that includes premium connectors.

## Supported Operations

Each operation has a **Try it** line with an input checked against the live data on 26 December 2026. Results change when the data is updated (every two weeks).

### Search deals

Searches legaltech funding rounds and acquisitions by words, company, buyer, investor, deal type, category, round and date. Each result includes its dated milestones, disclosed amounts and source links. Pending and borderline records are hidden unless Include pending is set, and the answer says how many were hidden. Results are paged: use Next offset for the next page.

**Try it:** Company = `harvey.ai`. Returns Harvey's 2026 funding rounds and the deals where Harvey was the buyer.

### Get deal details

Gets one deal with every milestone, source link and the excerpt from the research report that covers it. Use a deal ID from Search deals, Get company history or Find company.

**Try it:** Deal ID = `harvey-2026-03-25-funding`.

### Summarize deal activity

Counts the deals that match the filters by type and by month, and adds up disclosed funding and debt amounts per currency. Amounts that overlap, are cumulative or were not disclosed are listed under Omitted from subtotals with the reason, instead of being estimated. Takes the same filters as Search deals.

**Try it:** Start date = `2026-01-01`, End date = `2026-12-31`.

### Find company

Turns a company name, alias, domain or web address into the exact names and deal IDs the dataset uses. The status is match for one company, candidates for up to 10 ranked options, or none. Use it before Get company history when a spelling is uncertain.

**Try it:** Company name = `legora.com`.

### Get company history

Gets every recorded funding round and acquisition for one company, as the company raising money, the target or the buyer, with the full evidence for each deal.

**Try it:** Company = `Harvey`, Include pending = `true`.

### Search legal events

Searches upcoming legal and legaltech conferences by words, country, city, category, format, year and date. Past events and events without confirmed dates are left out unless asked for. Country and city accept common aliases such as USA, UK and NYC.

**Try it:** Country = `USA`. Returns upcoming conferences in the United States, soonest first.

### Get event details

Gets one event edition with its source links, notes and the research records behind it.

**Try it:** Event ID = `legalweek-new-york-2027`.

## Obtaining Credentials

No credentials are needed. The data is public and the service has no sign-in, so the connector uses no authentication and creating a connection asks for nothing.

## Getting Started

1. In a flow, add the **Search deals** action and set Company to a company name or domain.
2. Add an **Apply to each** over Transactions and use ID, Company, Type and Announcement date in the next steps, for example to post new rounds to a channel or add them to a list.
3. For a monthly report, use **Summarize deal activity** with a start and end date, then read By month and Disclosed amount subtotals.
4. For conference planning, use **Search legal events** with a country and a date range, then **Get event details** for the source links.

Each answer includes How to cite. When you publish a finding, link the record's source and cite the dataset version.

## Known Issues and Limitations

- The data is a research collection, not a complete list of every legaltech deal or event. Deals cover announcements from 1 January 2026 onward and are updated about every two weeks.
- Deal records marked pending are unconfirmed. They are hidden by default; set Include pending to see them.
- Event records are research that has not been independently verified. Dates, venues and status can change, so check the official website before relying on them.
- Amounts are shown in the reported currency (USD, EUR, GBP, AUD or BRL) and are not converted. Subtotals only add disclosed, non-overlapping amounts.
- Usage limits apply per address. Too many requests in a minute return HTTP 429 with a Retry-After header; wait and try again.
- The service can be paused for maintenance. While paused, every operation returns HTTP 503.
- Search results return at most 100 records per page. Use Offset and Next offset to page through more.

## Frequently Asked Questions

### Where does the data come from?

From monthly research reports and research updates on legaltech funding, acquisitions and conferences. Every record carries the source links it was built from, and deal records include the original report excerpt.

### Is the same data available to AI assistants?

Yes. The same data is served as an MCP server at https://mcp.exhibitview.net/public/mcp. Setup guides are at https://mcp.exhibitview.net/.

## Deployment Instructions

Use the [paconn command line tool](https://learn.microsoft.com/connectors/custom-connectors/paconn-cli) to deploy this connector as a custom connector:

```
paconn login
paconn create --api-def apiDefinition.swagger.json --api-prop apiProperties.json
```

No connection settings are needed after deployment.
