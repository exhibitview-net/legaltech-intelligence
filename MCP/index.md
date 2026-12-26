> For AI agents: the documentation index is at [https://mcp.exhibitview.net/llms.txt](https://mcp.exhibitview.net/llms.txt). A markdown version of every page is available by adding .md to its URL (the home page is https://mcp.exhibitview.net/index.md).

ExhibitView MCP Free · no sign-in

# The legaltech world. Inside your AI assistant.

Ask about funding, acquisitions and upcoming conferences. Your assistant searches our research and brings back the details, dates and sources.

- Free, read-only, no account
- Deals: Jan 1 to Dec 22, 2026
- Events through 2027
- Updated every two weeks
- Not every deal is included.

## Connect your assistant.

Choose your assistant ↓

No account or API key needed. · [Connection details ↗](https://mcp.exhibitview.net/llms.txt) · [Step-by-step guides ↓](https://mcp.exhibitview.net/#guides)

**Follow the funding**

Find rounds, investors and disclosed amounts.

**Track acquisitions**

See who bought whom and when it happened.

**Find your next event**

Explore conferences by date, topic and place.

Research by ExhibitView

## Know the industry. Own the presentation.

Preparing for trial? ExhibitView helps legal teams organize exhibits, annotate evidence and present their case with confidence.

Product video · plays here [Open video ↗](https://vimeo.com/video/574223730)

- Present documents, photos and video
- Highlight and annotate evidence live
- Compare exhibits side by side

[Book a 15-minute call with Bill ↗](https://exhibitview.net/book-a-15-minute-demo/) [Explore ExhibitView Trial Presenter →](https://exhibitview.net/exhibitview-trial-presenter/)

The MCP helps you research the industry. Trial Presenter helps you present your evidence. New to ExhibitView? Read [ExhibitView 101](https://exhibitview.net/overview/), see [pricing](https://exhibitview.net/pricing/) or meet [TranscriptPro](https://exhibitview.net/transcriptpro/) for deposition testimony.

See what you get

## Your question. The records behind the answer.

Ask in your assistant and get company names, dates, deal details and source links. These supplied captures show actual answers; they are recorded examples, not live queries on this page.

[View full answer ↗](https://mcp.exhibitview.net/assets/mcp-funding-december-2026.png)

Funding · Claude

### Who raised, how much, and from whom?

Asked about December 2026, Claude lists six reviewed rounds from Japan, Brazil, the US and Australia, each in its own currency with sources. A seventh, unconfirmed lead is shown separately.

Captured 24 December 2026 from the live MCP. Coverage is not exhaustive.

[View full answer ↗](https://mcp.exhibitview.net/assets/mcp-legora-acquisitions.png)

Acquisitions · Claude

### See who bought whom, and what they do.

Asked what Legora acquired in 2026, Claude returns five deals with dates, what each company does and links to the announcements. No deal value was disclosed, and it says so.

Captured 24 December 2026 from the live MCP.

Events · research preview

### Find an event worth looking into.

Ask for conferences by date, location or topic. The records include organizer links and notes about pending dates or conflicting details.

This is an illustrative record preview, not an assistant screenshot. Event candidates include unverified research: confirm dates, venue and registration with the organizer.

Planning your conference year? Browse the [legal conferences hub](https://exhibitview.net/legal-conferences/) on exhibitview.net.

**“Which legaltech events are listed for 2027?”**

- Explore listed dates, locations and organizers.
- See whether an edition has dates or is only a recurring-event lead.
- Keep verification notes and source links with the answer.

[Example organizer: Legalweek ↗](https://www.event.law.com/legalweek/)

Setup guides

## Add the MCP by hand, step by step.

Prefer to set it up yourself? Each guide uses the same server URL: `https://mcp.exhibitview.net/public/mcp`. No sign-in, token or API key. Menus are taken from each provider's own help pages and can change.

Web and desktop app

### Claude

Works on every Claude plan. The Free plan allows one custom connector. Connectors you add here also show up in the Claude desktop app.

1. Open [Customize, then Connectors ↗](https://claude.ai/customize/connectors) in Claude.
2. Select **+ Add**, then **Add custom connector**.
3. Paste the server URL below and select **Continue**.
4. Name it ExhibitView, choose **No sign-in** and select **Add**.
5. In a chat, open the **+** menu, then **Connectors**, and turn ExhibitView on.

```text
https://mcp.exhibitview.net/public/mcp
```

**Check it works:** ask “Use ExhibitView to show Harvey's September 2026 funding with source links.”

On a Team or Enterprise plan, an owner adds it under Organization settings, then Connectors. [Claude help ↗](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp)

Terminal

### Claude Code

One command adds it. Add `--scope user` to use it in every project, not just this one.

1. Open your terminal in any project folder.
2. Run the command below.
3. Run `claude mcp list` and look for exhibitview marked as connected. Inside Claude Code, `/mcp` shows the same.
4. Start Claude Code and ask your first question.

```text
claude mcp add --transport http exhibitview https://mcp.exhibitview.net/public/mcp
```

**Check it works:** ask “Use ExhibitView to list legaltech acquisitions announced in September 2026.”

[Claude Code docs ↗](https://code.claude.com/docs/en/mcp)

Web app

### ChatGPT

Available on plans that allow custom MCP servers. OpenAI's help center lists ChatGPT Business and Enterprise/Edu on the web, where admins and owners add them. Other plans may not show this option, and the steps may change.

1. In ChatGPT on the web, open **Plugins**.
2. Select the **+** button, then **Add custom MCP server**.
3. Name it ExhibitView and paste the server URL under **Connection**.
4. The server needs no sign-in, so pick no authentication if asked. Tick the risk notice and select **Create as a plugin**.
5. Check that the ExhibitView tools are listed, then use it in a chat.

```text
https://mcp.exhibitview.net/public/mcp
```

**Check it works:** ask “Use ExhibitView to show Harvey's September 2026 funding with source links.”

We have not completed a full test in ChatGPT yet. [OpenAI help ↗](https://help.openai.com/en/articles/12584461-developer-mode-and-mcp-apps-in-chatgpt)

Terminal

### Codex CLI

One command adds it to `~/.codex/config.toml`. You can also paste the [config lines ↓](https://mcp.exhibitview.net/setup/codex-config.toml) into that file yourself.

1. Open your terminal.
2. Run the command below.
3. Run `codex mcp list`, or type `/mcp` inside Codex, and look for exhibitview.
4. Ask your first question in Codex.

```text
codex mcp add exhibitview --url https://mcp.exhibitview.net/public/mcp
```

**Check it works:** ask “Use ExhibitView to summarize legaltech funding by month for 2026.”

[Codex docs ↗](https://learn.chatgpt.com/docs/extend/mcp?surface=cli)

Editor

### Cursor

Cursor reads MCP servers from a file called `mcp.json`. Cursor's MCP help pages now redirect to new docs, so menu names may change. The file below works either way.

1. Open `~/.cursor/mcp.json` to use it in every project, or `.cursor/mcp.json` in one project. Create the file if it is missing.
2. Paste the text below. If the file already lists servers, add only the exhibitview entry inside `mcpServers`.
3. Save the file and reload Cursor.
4. Open the tools list at the top of the chat panel and check the ExhibitView tools are on.

```text
{"mcpServers":{"exhibitview":{"url":"https://mcp.exhibitview.net/public/mcp"}}}
```

**Check it works:** ask “Use ExhibitView to list legaltech conferences in the United States in 2027.”

[Cursor docs ↗](https://cursor.com/docs/mcp)

Editor

### VS Code and GitHub Copilot

Needs VS Code with Copilot turned on. With VS Code installed, the [Add to VS Code ↗](vscode:mcp/install?%7B%22name%22%3A%22exhibitview%22%2C%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A%2F%2Fmcp.exhibitview.net%2Fpublic%2Fmcp%22%7D) link does steps 1 to 3 for you.

1. Open the Command Palette and run **MCP: Add Server**.
2. Choose **HTTP (HTTP or Server-Sent Events)** and paste the server URL.
3. Enter the server ID `exhibitview`.
4. Choose **Global** so it works in every workspace and in Copilot CLI.
5. Ask Copilot Chat a question, then expand the tool call to see it used exhibitview.

```text
https://mcp.exhibitview.net/public/mcp
```

**Check it works:** ask “Use ExhibitView to show which acquisitions Legora announced in 2026.”

Copilot CLI uses the same [config file ↓](https://mcp.exhibitview.net/setup/copilot-mcp-config.json). [VS Code docs ↗](https://code.visualstudio.com/docs/copilot/customization/mcp-servers)

Once connected, your assistant can also match a company name to the right record, use five ready-made prompts (a deal brief, a market roundup, a buyer's acquisitions, a category landscape and an event shortlist) and read the list of valid categories and round labels.

More docs: [all setup guides on one page](https://mcp.exhibitview.net/setup) (including Copilot CLI, Kiro and the sign-in URL), the [tools reference](https://mcp.exhibitview.net/tools) and [data coverage and sources](https://mcp.exhibitview.net/data).

Start with a question

## What would you like to know?

Connect your assistant above, then copy a question into it. These buttons copy text; they don't run a query on this page.

- Which legaltech companies raised funding in September 2026? Include source links.
- What acquisitions does ExhibitView record for Legora, and when were they announced?
- Show Harvey’s recorded funding history and distinguish extensions from separate rounds.
- Summarize recorded funding by month, keeping currencies separate and flagging undisclosed amounts.
- Which legaltech events are listed for 2027, and which dates or details are unconfirmed?
- Find legaltech event candidates in the United States and include organizer links and verification status.

Before you connect

## A few things to know.

### What is the ExhibitView MCP?

It connects a compatible AI assistant to ExhibitView’s legaltech research. Ask about funding, acquisitions, company histories and legal/legaltech conferences, with source links and research notes returned to your assistant.

### Is it free? Do I need an account or API key?

Public ExhibitView MCP access is free and requires no ExhibitView account, token or API key. Usage limits apply. Your assistant may have its own account requirements, plan restrictions or charges.

### How do I connect it?

Choose your assistant above, copy the setup prompt and paste it into that assistant. It will add the connection where supported or give you brief manual steps. Restart if requested. You connect to a hosted service; you don’t need to download and run a server. Prefer to do it by hand? Use the [step-by-step guides](https://mcp.exhibitview.net/#guides).

### Which assistants have been tested?

Actual research calls have been tested in Claude on the web, Claude Code, Codex CLI and Copilot CLI. Copilot in VS Code and ChatGPT have not completed our end-to-end checks yet. Setup availability can depend on account and workspace policies.

### What dates and sources does the research cover?

Transactions cover January 1 to December 22, 2026. Event research covers October 2026 to December 2027 and was last updated December 22, 2026. Records retain source links and review labels; coverage is not exhaustive. Queries search the collection and do not independently open source pages. The research is updated every two weeks, and every tool result shows the dataset version. [How to cite it ↗](https://mcp.exhibitview.net/usage#cite)

### Are event dates and funding figures independently verified?

Verification varies by record. Some records retain conflicting dates, undisclosed amounts or pending research. Event candidates include supplied, unverified information, so confirm details with organizers. Funding summaries preserve currencies and distinguish round extensions, debt and amounts that cannot safely be combined.

### Can it change data, and what happens to my queries?

The MCP exposes read-only research tools and provides no data-editing actions. ExhibitView monitors tool activity through Armature, which records the tool name, timing and result status. Your questions, exact search terms and the research returned are not recorded. Hosting infrastructure processes request metadata. Your assistant has its own data practices. Do not submit confidential case material, client information or secrets. [Read the usage and analytics notice ↗](https://mcp.exhibitview.net/usage)

## Put the research in your next conversation.

Free, read-only access. No ExhibitView API key needed.

[Choose your assistant ↑](https://mcp.exhibitview.net/#connect)

Research update

## Get the research update.

New funding rounds, acquisitions and legal conferences are added every two weeks. Get one short email when the update is live.

Talk to a person

## Questions about the research or ExhibitView?

Bill Roach, a former courtroom technologist and legal videographer, runs every 15-minute call himself.

[Bill Roach](https://exhibitview.net/about/), Partner & VP of Customer Relations

[Book a 15-minute call with Bill ↗](https://exhibitview.net/book-a-15-minute-demo/) [Call or text 404-247-3596](tel:+14042473596)

Deals: Jan 1 to Dec 22, 2026 · Events: Oct 2026 to Dec 2027, pending verification · Samples are previews, not live queries. [Usage & analytics](https://mcp.exhibitview.net/usage)

Find us on:

- [Official MCP Registry](https://registry.modelcontextprotocol.io/v0.1/servers?search=io.github.exhibitview-net/legaltech-intelligence)
- [Glama](https://glama.ai/mcp/connectors/io.github.exhibitview-net/legaltech-intelligence)
- [Claude Code Marketplace](https://www.claudemarketplace.net/mcp/exhibitview-legaltech-intelligence)
- [AllMCPs](https://allmcps.com/mcp/exhibitview-legaltech-intelligence)
- [best-of-mcp-servers](https://github.com/tolkonepiu/best-of-mcp-servers)
- [Awesome MCP Servers](https://github.com/Sagargupta16/awesome-mcp-servers)
- [GitHub](https://github.com/exhibitview-net/legaltech-intelligence)
- [Dang.ai](https://dang.ai)
- [Twelve Tools](https://twelve.tools)
- [Toolpilot](https://www.toolpilot.ai)
- [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=exhibitview.exhibitview-legaltech)
- [Kaggle](https://www.kaggle.com/datasets/exhibitview/legaltech-deals-and-legal-conferences)
- [Postman](https://www.postman.com/exhibitview)
- [Manufact](https://manufact.com/leaderboard/exhibitview-legaltech-intelligence)
- [LobeHub](https://lobehub.com/mcp/exhibitview-legaltech-intelligence)
- [skills.sh](https://skills.sh/exhibitview-net/legaltech-intelligence)
- [Stanford CodeX TechIndex](https://techindex.law.stanford.edu/companies)
