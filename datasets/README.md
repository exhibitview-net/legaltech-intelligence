---
license: cc-by-4.0
pretty_name: Legaltech deals and legal conferences
language:
- en
task_categories:
- table-question-answering
- question-answering
tags:
- legal
- legaltech
- funding
- mergers-and-acquisitions
- conferences
size_categories:
- n<1K
configs:
- config_name: deals
  data_files:
  - split: train
    path: deals.csv
  default: true
- config_name: events
  data_files:
  - split: train
    path: events.csv
---

# Legaltech deals and legal conferences

181 reviewed legaltech funding rounds, acquisitions and related deals announced from 2026-01-01 to 2026-12-22, and 105 dated legal and legaltech conferences from 2026-10-14 to 2027-12-13, each with source links.

Compiled by ExhibitView from public sources such as company announcements, legal industry news and organizer pages. The research is updated every two weeks. This release is version deals 2026-12-22.6, events events-2026-12-22.4.

- **Deals** (`deals.csv`, `deals.json`): funding rounds, acquisitions, mergers, majority investments and asset purchases in legal technology. Amounts stay in their original currency and are never converted. Undisclosed amounts and investors stay blank rather than estimated.
- **Events** (`events.csv`, `events.json`): legal and legaltech conferences with dates, place, organizer and official links. Where research sources disagree on a field, every version is kept in `events.json` under `conflicts`.

The JSON files hold the full records (every milestone, source and note); the CSV files flatten them to one row per deal or event, with lists separated by ` | `.

## What is left out

- Deal records still labelled pending, borderline or unresolved, and events whose dates are still pending. They are in the [repository data](https://github.com/exhibitview-net/legaltech-intelligence/tree/main/legaltech-mcp/data) and the MCP server, clearly labelled.
- Not every deal or event is included: a missing record does not mean it did not happen.
- No valuations, revenue or deal prices unless a source reported them.
- Event records are research, not independent verification. Confirm dates, venue and registration with the organizer.

## Columns

### deals.csv

| Column | Description |
|---|---|
| `id` | Stable record id, as used by the MCP tools and the REST API |
| `company_name` | Company that raised money or was acquired |
| `company_id` | Stable company id |
| `website` | Company website |
| `product` | What the company makes |
| `category` | Legal technology segment |
| `type` | funding, funding_disclosure (historical totals), debt_financing, acquisition, merger, majority_investment or asset_purchase |
| `round` | Funding round label (Seed, Series A and so on), blank for acquisitions |
| `announcement_date` | Date the deal was first announced (YYYY-MM-DD) |
| `completion_date` | Date an acquisition was reported complete, if any |
| `buyer` | Acquirer, for acquisitions and mergers |
| `investors` | Investors named in the sources |
| `amount_value` | First disclosed amount, in its original currency; blank when undisclosed |
| `amount_currency` | ISO currency code of amount_value |
| `amount_qualifier` | reported, approximate or lower_bound |
| `amount_milestone` | Which milestone the amount belongs to (announcement, extension, completion) |
| `milestones` | Number of dated milestones (full detail in deals.json) |
| `source_urls` | Source links, separated by " \| " |
| `notes` | Research notes, separated by " \| " |

### events.csv

| Column | Description |
|---|---|
| `id` | Stable record id, as used by the MCP tools and the REST API |
| `name` | Conference name and edition |
| `edition_year` | Edition year |
| `start_date` | First day (YYYY-MM-DD) |
| `end_date` | Last day (YYYY-MM-DD) |
| `city` | City |
| `country` | Country |
| `venue` | Venue |
| `attendance_format` | in-person, hybrid or virtual |
| `organizer` | Organizer |
| `official_website` | Official event website |
| `registration_url` | Registration page |
| `categories` | Event categories, separated by " \| " |
| `topics` | Topics, separated by " \| " |
| `audience` | Intended audience, separated by " \| " |
| `conflicting_fields` | Fields where research sources disagree; every version is in events.json under conflicts |
| `review_status` | Always supplied_unverified: research, not independent verification |
| `research_as_of` | Date of the research this record comes from |
| `source_urls` | Source links, separated by " \| " |
| `notes` | Research notes, separated by " \| " |

## Use it from an AI assistant

The same research is served by a free, read-only MCP server at `https://mcp.exhibitview.net/public/mcp` (no sign-in), a REST API at `https://mcp.exhibitview.net/api/v1/` and a conference calendar feed at `https://mcp.exhibitview.net/events.ics`. Coverage, sourcing and labels: https://mcp.exhibitview.net/data.

## License and citation

CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). You may share and adapt the data for any purpose, including commercially. Credit ExhibitView with a link to https://mcp.exhibitview.net. Articles and announcements linked as sources belong to their publishers.

> ExhibitView legaltech deals dataset, version 2026-12-22.6, https://mcp.exhibitview.net

> ExhibitView legal events research, version events-2026-12-22.4, https://mcp.exhibitview.net

Corrections: growth@exhibitview.net, with the record id and a link to a public source.
