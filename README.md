# ExhibitView Legaltech Intelligence

A free, hosted MCP server that lets AI assistants answer questions about legaltech funding, acquisitions and legal conferences from a researched dataset, with a source link on every record.

- **Server URL:** `https://mcp.exhibitview.net/public/mcp` (Streamable HTTP)
- **Sign-in:** none. No account, API key or token. An optional OAuth 2.1 endpoint, `https://mcp.exhibitview.net/mcp/oauth`, serves the same tools for platforms that need per-user sign-in (dynamic client registration, PKCE, scope `read`).
- **Access:** read-only, free. Usage limits apply.
- **Docs:** [setup guides](https://mcp.exhibitview.net/setup), [tools reference](https://mcp.exhibitview.net/tools), [data coverage and sources](https://mcp.exhibitview.net/data). Every page has a markdown copy (add `.md`) and is listed in [llms.txt](https://mcp.exhibitview.net/llms.txt).
- **Web app:** search deals, events and company histories in the browser at https://mcp.exhibitview.net/app (installable).
- **REST API:** read-only JSON at `https://mcp.exhibitview.net/api/v1/` (`deals`, `deals/{id}`, `summary`, `companies/resolve`, `companies/history`, `events`, `events/{id}`), same data and limits as the MCP server.
- **Conference calendar:** subscribe at `webcal://mcp.exhibitview.net/events.ics` (or add `https://mcp.exhibitview.net/events.ics` by URL in Google Calendar). Every upcoming dated conference, with organizer links, updated with the research.
- **Dataset downloads:** CSV and JSON files of the reviewed deals and dated events in [`datasets/`](datasets/README.md), with metadata for Zenodo, Kaggle and Hugging Face.
- **Privacy policy:** https://exhibitview.net/privacy-policy/ (usage and privacy notice for this server: https://mcp.exhibitview.net/usage)
- **Support:** growth@exhibitview.net

## What it covers

- **Deals:** 223 legaltech funding rounds, acquisitions and related deals announced from 1 January to 22 December 2026 (dataset 2026-12-22.6). 181 are reviewed; the rest are labeled pending.
- **Events:** 113 legal and legaltech conferences from October 2026 to December 2027 (events-2026-12-22.4), with organizer links and notes on which dates are confirmed.

The research is updated every two weeks, so 2027 deals are added as they are announced. Every result shows the dataset version and a line on how to cite it. It is a research collection, not a complete census of every legaltech deal.

## Connect

**Claude (web and desktop):** Customize, then Connectors, then Add custom connector. Paste the server URL and choose no sign-in.

**Claude Code:**

```
claude mcp add --transport http exhibitview https://mcp.exhibitview.net/public/mcp
```

**Cursor, Windsurf, VS Code, Cline and other clients:**

```json
{
  "mcpServers": {
    "exhibitview": {
      "url": "https://mcp.exhibitview.net/public/mcp"
    }
  }
}
```

**Kiro:** one click.

[![Add to Kiro](https://kiro.dev/images/add-to-kiro.svg)](https://kiro.dev/launch/mcp/add?name=exhibitview&config=%7B%22url%22%3A%22https%3A%2F%2Fmcp.exhibitview.net%2Fpublic%2Fmcp%22%2C%22disabled%22%3Afalse%2C%22autoApprove%22%3A%5B%5D%7D)

**Codex CLI** (`~/.codex/config.toml`):

```toml
[mcp_servers.exhibitview]
url = "https://mcp.exhibitview.net/public/mcp"
```

**Agent skill** (Claude Code, Codex, Cursor, OpenCode and other agents that read skills): the skill in [`skills/exhibitview-legaltech`](skills/exhibitview-legaltech/SKILL.md) tells the agent when to use each tool and how to cite results.

```
npx skills add exhibitview-net/legaltech-intelligence
```

**Hermes Agent:** [`hermes-plugin/`](hermes-plugin/README.md) is a portable plugin that adds the server and the skill.

```
hermes plugins install "exhibitview-net/legaltech-intelligence#hermes-plugin"
hermes plugins enable exhibitview-legaltech
```

**VS Code:** the extension in [`vscode-extension/`](vscode-extension/README.md) registers the server with VS Code, so Copilot agent mode can use the tools. Published on the VS Code Marketplace as `exhibitview.exhibitview-legaltech`.

**Browser extension (Chrome, Edge, Firefox):** [`browser-extension/`](browser-extension/README.md) shows the funding rounds and acquisitions of the legaltech company whose site you are on, and searches the same data.

**Power Platform:** [`power-platform-connector/`](power-platform-connector/) is a connector definition for Power Automate, Power Apps and Copilot Studio, built on the REST API.

## Try it on Glama

[![ExhibitView Legaltech Intelligence MCP server](https://glama.ai/mcp/servers/exhibitview-net/legaltech-intelligence/badges/score.svg)](https://glama.ai/mcp/servers/exhibitview-net/legaltech-intelligence)

On the [Glama listing](https://glama.ai/mcp/servers/exhibitview-net/legaltech-intelligence) you can browse the server's tools, check its quality score and test it online with the [MCP Inspector](https://glama.ai/mcp/inspector) before adding it to your own assistant.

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

**Prompts:** `legaltech_deal_brief` (one company or one month), `market_roundup` (a month, quarter or year), `acquirer_activity` (what one buyer bought), `category_landscape` (one segment, such as contracts) and `event_shortlist` (events for a role and date range).

**Resources:** `exhibitview://reference` lists valid filter values with live counts, plus methodology and the monthly research reports.

## Example questions

- Which legaltech companies raised money in December 2026? Include source links.
- What has Harvey raised in 2026, and what has it acquired?
- Which companies did Legora acquire this year?
- Summarize legaltech funding by month, keeping currencies separate.
- Which legal tech conferences are in Europe in the first half of 2027?

## How the data is handled

- Every record links to its sources. Undisclosed amounts stay undisclosed and conflicting dates are kept side by side.
- Totals are kept per currency, and round extensions are linked to the original round so nothing is counted twice.
- Pending records are hidden by default and labeled when shown.
- Event dates come from research and organizer pages. Confirm details with the organizer before booking.

## How to cite

ExhibitView legaltech deals dataset, version 2026-12-22.6, https://mcp.exhibitview.net

GitHub's "Cite this repository" button reads [`CITATION.cff`](CITATION.cff).

## Run it yourself

In `legaltech-mcp/`, with Node.js 22: `npm ci`, `npm test`, then `npm start` (stdio) or `npm run serve` (local HTTP). Deploying, data updates and the automated live check are described in `legaltech-mcp/DEPLOY.md`.

Deploy notes:

- After a data update, run `npm run export:datasets` and commit the files it writes (`datasets/`, `.zenodo.json`, `CITATION.cff`). `npm test` fails while they are out of date.
- Paths the Worker answers itself must be listed in `assets.run_worker_first` in `wrangler.jsonc`, as in `wrangler.example.jsonc`. That includes `/events.ics` (calendar feed) and `/.well-known/atproto-did` (Bluesky handle).
- `BLUESKY_DID` (secret, optional): the DID of the Bluesky account that uses `@mcp.exhibitview.net` as its handle. Set it with `npx wrangler secret put BLUESKY_DID` and paste the `did:plc:...` value from Bluesky's handle settings. Unset, `/.well-known/atproto-did` returns 404.

## Contact

growth@exhibitview.net · https://exhibitview.net/

## License

Code: [MIT](LICENSE). Data: [CC BY 4.0](DATA-LICENSE.md), so you may reuse the research as long as you credit ExhibitView with a link to https://mcp.exhibitview.net.
