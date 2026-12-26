> For AI agents: the documentation index is at [https://mcp.exhibitview.net/llms.txt](https://mcp.exhibitview.net/llms.txt). A markdown version of every page is available by adding .md to its URL (the home page is https://mcp.exhibitview.net/index.md).

MCP setup guides

# Add the MCP to your assistant.

The ExhibitView MCP is a hosted server. You add one URL to your assistant; there is nothing to download or run. It is free and read-only, and it needs no account, token or API key.

```text
https://mcp.exhibitview.net/public/mcp
```

Menus below are taken from each provider's own help pages and can change. If your assistant already has other MCP servers, add this one next to them rather than replacing them.

## Which URL to use

There are two URLs. Both serve the same seven read-only tools and the same research, with the same usage limits.

- **Public URL, no sign-in:** `https://mcp.exhibitview.net/public/mcp`. Use this one in almost every case: Claude, Claude Code, ChatGPT, Codex, Cursor, VS Code, Copilot CLI, Kiro and any client that lets you paste a server URL. When asked about authentication, choose none or no sign-in.
- **Sign-in URL:** `https://mcp.exhibitview.net/mcp/oauth`. Use this only when an app or connector directory will connect only through a sign-in step (OAuth). The sign-in is one click and asks for no account, email, password or other personal details. Your app gets an access token that works for one hour and is renewed for up to 30 days, after which you connect again. You can disconnect it from your app at any time.

The sign-in URL returns HTTP 401 to a request without a token, which is how apps know to start the sign-in. More on what is stored: [optional sign-in](https://mcp.exhibitview.net/usage#sign-in).

## Claude (web and desktop)

Works on every Claude plan. The Free plan allows one custom connector. Connectors you add here also show up in the Claude desktop app.

1. Open [Customize, then Connectors](https://claude.ai/customize/connectors) in Claude.
2. Select **+ Add**, then **Add custom connector**.
3. Paste the public URL and select **Continue**.
4. Name it ExhibitView, choose **No sign-in** and select **Add**.
5. In a chat, open the **+** menu, then **Connectors**, and turn ExhibitView on.

On a Team or Enterprise plan, an owner adds it under Organization settings, then Connectors. Account or workspace policy may affect availability. Check it works: ask "Use ExhibitView to show Harvey's September 2026 funding with source links." [Claude help](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp)

## Claude Code

One command adds it. Add `--scope user` to use it in every project, not just the current one.

```text
claude mcp add --transport http exhibitview https://mcp.exhibitview.net/public/mcp
```

1. Open your terminal in any project folder and run the command above.
2. Run `claude mcp list` and look for exhibitview marked as connected. Inside Claude Code, `/mcp` shows the same.
3. Start Claude Code and ask your first question. Restart it or refresh discovery if the tools do not appear.

Any server name works; older setups may use exhibitviewPublic. A mergeable config file is at [/setup/claude-mcp-config.json](https://mcp.exhibitview.net/setup/claude-mcp-config.json). Check it works: ask "Use ExhibitView to list legaltech acquisitions announced in September 2026." [Claude Code docs](https://code.claude.com/docs/en/mcp)

## ChatGPT

Available on plans that allow custom MCP servers. OpenAI's help center lists ChatGPT Business and Enterprise/Edu on the web, where admins and owners add them. Other plans may not show this option, and the steps may change.

1. In ChatGPT on the web, open **Plugins**.
2. Select the **+** button, then **Add custom MCP server**.
3. Name it ExhibitView and paste the public URL under **Connection**.
4. The server needs no sign-in, so pick no authentication if asked. Tick the risk notice and select **Create as a plugin**.
5. Check that the ExhibitView tools are listed, then use it in a chat.

We have not completed a full test in ChatGPT yet. Check it works: ask "Use ExhibitView to show Harvey's September 2026 funding with source links." [OpenAI help](https://help.openai.com/en/articles/12584461-developer-mode-and-mcp-apps-in-chatgpt)

## Codex CLI

One command adds it to `~/.codex/config.toml`.

```text
codex mcp add exhibitview --url https://mcp.exhibitview.net/public/mcp
```

Or add these lines to `~/.codex/config.toml` yourself (also at [/setup/codex-config.toml](https://mcp.exhibitview.net/setup/codex-config.toml)):

```toml
[mcp_servers.exhibitview]
url = "https://mcp.exhibitview.net/public/mcp"
```

Run `codex mcp list`, or type `/mcp` inside Codex, and look for exhibitview. No bearer token setting and no auth headers are needed. Check it works: ask "Use ExhibitView to summarize legaltech funding by month for 2026." [Codex docs](https://learn.chatgpt.com/docs/extend/mcp?surface=cli)

## Cursor

Cursor reads MCP servers from a file called `mcp.json`. Cursor's MCP help pages now redirect to new docs, so menu names may change. The file below works either way.

1. Open `~/.cursor/mcp.json` to use it in every project, or `.cursor/mcp.json` in one project. Create the file if it is missing.
2. Paste the text below. If the file already lists servers, add only the exhibitview entry inside `mcpServers`.
3. Save the file and reload Cursor.
4. Open the tools list at the top of the chat panel and check the ExhibitView tools are on.

```json
{
  "mcpServers": {
    "exhibitview": {
      "url": "https://mcp.exhibitview.net/public/mcp"
    }
  }
}
```

Check it works: ask "Use ExhibitView to list legaltech conferences in the United States in 2027." [Cursor docs](https://cursor.com/docs/mcp)

## VS Code and GitHub Copilot

Needs VS Code with Copilot turned on. With VS Code installed, the [Add to VS Code](vscode:mcp/install?%7B%22name%22%3A%22exhibitview%22%2C%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A%2F%2Fmcp.exhibitview.net%2Fpublic%2Fmcp%22%7D) link does steps 1 to 3 for you.

1. Open the Command Palette and run **MCP: Add Server**.
2. Choose **HTTP (HTTP or Server-Sent Events)** and paste the public URL.
3. Enter the server ID `exhibitview`.
4. Choose **Global** so it works in every workspace and in Copilot CLI.
5. Ask Copilot Chat a question, then expand the tool call to see it used exhibitview.

No headers are needed. You can also merge [/setup/copilot-mcp-config.json](https://mcp.exhibitview.net/setup/copilot-mcp-config.json) into your config, keeping any servers already there. A full test in Copilot in VS Code is still pending. Check it works: ask "Use ExhibitView to show which acquisitions Legora announced in 2026." [VS Code docs](https://code.visualstudio.com/docs/copilot/customization/mcp-servers)

## Copilot CLI

Add an HTTP MCP server with the public URL, keeping your existing servers. Copilot CLI uses the same config file as VS Code, so a server added in VS Code with **Global** also works here. The ready-made config:

```json
{
  "mcpServers": {
    "exhibitviewPublic": {
      "type": "http",
      "url": "https://mcp.exhibitview.net/public/mcp"
    }
  }
}
```

Restart Copilot CLI if the tools do not appear.

## Kiro

One click: open the [Add to Kiro](https://kiro.dev/launch/mcp/add?name=exhibitview&config=%7B%22url%22%3A%22https%3A%2F%2Fmcp.exhibitview.net%2Fpublic%2Fmcp%22%2C%22disabled%22%3Afalse%2C%22autoApprove%22%3A%5B%5D%7D) link. It adds a server named exhibitview with the public URL.

## Windsurf, Cline and other clients

Most clients that take a remote MCP server accept the same `mcpServers` entry used for Cursor:

```json
{
  "mcpServers": {
    "exhibitview": {
      "url": "https://mcp.exhibitview.net/public/mcp"
    }
  }
}
```

If your client asks for a transport, choose Streamable HTTP (sometimes listed as HTTP). If it asks for authentication, choose none. If it only connects through a sign-in step, use the sign-in URL instead. The file name and menu differ between clients, so check your client's MCP docs for where the entry goes.

## After setup

Real research calls have been tested in Claude on the web, Claude Code, Codex CLI and Copilot CLI. Copilot in VS Code and ChatGPT have not completed our end-to-end checks yet. Your assistant may have its own account requirements, plan limits or charges.

A good first question: "Use ExhibitView to show Harvey September 2026 funding with source links." The [tools reference](https://mcp.exhibitview.net/tools) lists everything the server can do, and [data coverage and sources](https://mcp.exhibitview.net/data) explains what the research includes.

If you get HTTP 429, you have hit the usage limit: wait for the time in Retry-After and try again. Never send passwords, secrets or confidential client or case material through your assistant.

## Questions or help

Email [growth@exhibitview.net](mailto:growth@exhibitview.net) if setup does not work in your assistant.
