# ExhibitView Legaltech Intelligence for VS Code

Ask Copilot about legaltech funding rounds, acquisitions and upcoming legal conferences, and get answers with a source link on every record.

This extension adds the free [ExhibitView MCP server](https://mcp.exhibitview.net/) to VS Code. You don't need to edit `mcp.json`, create an account or add an API key. Once it is installed, the server shows up in your MCP servers list, and Copilot agent mode can use its seven read-only research tools.

## What you can ask

Open Chat, switch to agent mode and ask in plain words:

- Which legaltech companies raised money in December 2026? Include source links.
- What has Harvey raised in 2026, and what has it acquired?
- Which companies did Legora acquire this year?
- Summarize legaltech funding by month, keeping currencies separate.
- How many legaltech acquisitions were announced in October 2026?
- Which legal tech conferences are in Europe in the first half of 2027?
- How reliable are the Legalweek 2027 dates?

You can also run **ExhibitView: Ask an example legaltech question** from the Command Palette. It puts one of these questions into Chat for you.

## What the data covers

- **Deals:** legaltech funding rounds, acquisitions and related deals announced in 2026, with new deals added as they are announced.
- **Events:** legal and legaltech conferences through 2027, with organizer links and notes on which dates are confirmed.
- The research is updated every two weeks. Every result shows the dataset version and a line on how to cite it.
- It is a research collection, not a complete list of every legaltech deal. Undisclosed amounts stay undisclosed, and totals are kept separate by currency.

More detail: [data coverage and sources](https://mcp.exhibitview.net/data).

## Tools

| Tool | What it does |
|---|---|
| `search_transactions` | Find funding rounds and acquisitions by keyword, company, buyer, investor, category, round or date. |
| `resolve_company` | Turn a name, alias, domain or URL into the exact company and deal IDs in the dataset. |
| `get_transaction` | Get one deal with every milestone, source link and noted conflict. |
| `get_company_history` | Get a company's full funding and acquisition history, as buyer or target. |
| `summarize_activity` | Count deals and total disclosed amounts per currency, without guessing at undisclosed ones. |
| `search_events` | Find upcoming legal and legaltech conferences by date, place, topic or format. |
| `get_event` | Get one event with organizer links, dates and how sure the research is of them. |

None of the tools change any data. Full reference with inputs and sample results: [tools reference](https://mcp.exhibitview.net/tools).

## Getting started

- Install the extension.
- Run **MCP: List Servers** from the Command Palette and check that **ExhibitView Legaltech Intelligence** is listed.
- Open Chat in agent mode and ask a question. VS Code may ask you to trust the server the first time it starts.

The **Get started with ExhibitView Legaltech Intelligence** walkthrough (Help, then Welcome) covers the same steps.

Requires VS Code 1.101 or later and a chat setup that supports MCP tools, such as GitHub Copilot in agent mode.

## Commands

| Command | What it does |
|---|---|
| ExhibitView: Open legaltech research docs | Opens https://mcp.exhibitview.net/ in your browser. |
| ExhibitView: Ask an example legaltech question | Lets you pick an example question and places it in Chat (agent mode). |

## Settings

| Setting | Default | What it does |
|---|---|---|
| `exhibitview.connection` | `public` | `public` uses `https://mcp.exhibitview.net/public/mcp` with no sign-in. `oauth` uses `https://mcp.exhibitview.net/mcp/oauth`, for organizations that only allow MCP servers with a sign-in step. The sign-in is one click and asks for no account, email or password. |

Both endpoints offer the same tools.

## Privacy

- The extension collects no data and sends no telemetry. It makes no network requests of its own.
- When Copilot uses a tool, VS Code's MCP client sends the tool request (for example, a company name or a date range) to `mcp.exhibitview.net`. How the server handles requests is described in the [usage and privacy notice](https://mcp.exhibitview.net/usage) and the [ExhibitView privacy policy](https://exhibitview.net/privacy-policy/).
- Don't put confidential client information in your questions.

## Use it outside VS Code

The same server works in Claude, Cursor, Windsurf, Codex and other MCP clients. See the [setup guides](https://mcp.exhibitview.net/setup).

## How to cite

ExhibitView legaltech deals dataset, https://mcp.exhibitview.net. Each result includes the exact dataset version to cite.

## Support

Email growth@exhibitview.net or [open an issue](https://github.com/exhibitview-net/legaltech-intelligence/issues).

## License

Extension code: MIT. Data: CC BY 4.0, so you may reuse the research as long as you credit ExhibitView with a link to https://mcp.exhibitview.net.
