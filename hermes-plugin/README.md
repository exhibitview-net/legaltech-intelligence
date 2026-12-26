# ExhibitView Legaltech Intelligence for Hermes

Ask Hermes about legaltech funding rounds, acquisitions, investors and legal conferences, and get answers from a researched dataset with a source link on every record.

Homepage and setup guides for other assistants: https://mcp.exhibitview.net/

This package is configuration only (`plugin.json`, `mcp.json` and one skill). It adds ExhibitView's hosted MCP server, `https://mcp.exhibitview.net/public/mcp` (Streamable HTTP), to Hermes. There is no local code and nothing to sign in to.

## Install

```bash
hermes plugins install exhibitview-legaltech
hermes plugins enable exhibitview-legaltech
```

The server's tools appear in your next session as `mcp__exhibitview__<tool>`. The skill loads as `exhibitview-legaltech:exhibitview-legaltech` and tells the agent which tool to call for each kind of question and how to cite the results.

## What it covers

- **Deals:** legaltech funding rounds, acquisitions and related deals announced in 2026, with new deals added as they are announced. Each record links to its sources. Some records are labeled pending review and are hidden unless asked for.
- **Events:** legal and legaltech conferences from October 2026 through December 2027, with organizer links and notes on which dates are confirmed.
- The research is updated every two weeks, and every result shows the dataset version. It is a research collection, not a complete census of every deal or event.

## Tools

All tools are read-only and free.

| Tool | What it does |
|---|---|
| `search_transactions` | Find funding rounds and acquisitions by keyword, company, buyer, investor, category, round or date. |
| `resolve_company` | Turn a name, alias, domain or URL into the exact company and deal IDs in the dataset. |
| `get_transaction` | Get one deal with every milestone, source link and noted conflict. |
| `get_company_history` | Get a company's full funding and acquisition history, as buyer or target. |
| `summarize_activity` | Count deals and total disclosed amounts per currency, without guessing at undisclosed ones. |
| `search_events` | Find upcoming legal and legaltech conferences by date, place, topic or format. |
| `get_event` | Get one event with organizer links, dates and how sure the research is of them. |

## Example prompts

- "Which legaltech companies raised money in December 2026? Include source links."
- "What has Harvey raised in 2026, and what has it acquired?"
- "Summarize legaltech funding by month, keeping currencies separate."
- "Which legal tech conferences are in the UK in 2027?"

## Optional sign-in

The public URL needs no account. If you prefer an authenticated connection, the same tools are served at `https://mcp.exhibitview.net/mcp/oauth` (OAuth 2.1 with dynamic client registration and PKCE, scope `read`). Add it with `hermes mcp add exhibitview --url https://mcp.exhibitview.net/mcp/oauth --auth oauth` and sign in with `hermes mcp login exhibitview`. A server you add yourself with the same name replaces the one in this package.

## Disclosure

- Hosted-only connector. Every tool call goes to `mcp.exhibitview.net`, which ExhibitView operates. No local process, no shell commands, no reads outside the package's own files and no stored credentials.
- All tools are read-only. The server has no tools that create, change or delete anything.
- ExhibitView records the tool name, timing and result status of each call through a monitoring service (Armature) to keep the server running well. Your questions, search terms and the returned research are not recorded. Hosting infrastructure processes request metadata and enforces usage limits. Do not send confidential case or client information.
- The tool set is served by the remote server at runtime and is not covered by the pinned commit.
- Usage notice: https://mcp.exhibitview.net/usage · Terms: https://mcp.exhibitview.net/terms · Privacy policy: https://exhibitview.net/privacy-policy/ · Support: growth@exhibitview.net

## License

Package and code: MIT. Data: CC BY 4.0. Credit ExhibitView with a link to https://mcp.exhibitview.net/ when you reuse it.
