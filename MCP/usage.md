> For AI agents: the documentation index is at [https://mcp.exhibitview.net/llms.txt](https://mcp.exhibitview.net/llms.txt). A markdown version of every page is available by adding .md to its URL (the home page is https://mcp.exhibitview.net/index.md).

MCP usage & analytics

# Public research, without sign-in.

The public ExhibitView MCP provides read-only access to its legaltech research. You do not need an account, token or API key. It cannot change the research or your files.

## Coverage and sources

Deals cover January 1 to December 22, 2026. Event candidates cover October 2026 to December 2027 (research last updated December 22, 2026). The research is updated every two weeks. Preserve the verification labels, source links and conflicts returned by the tools. Not every deal is included, so this is not a complete market census. Queries do not independently open source pages.

## How to cite

Every tool result includes the dataset version it came from. Cite that version, the site and the date you accessed it, for example:

> ExhibitView legaltech deals dataset, version 2026-12-22.6, https://mcp.exhibitview.net (accessed 23 December 2026)

> ExhibitView legaltech events dataset, version events-2026-12-22.4, https://mcp.exhibitview.net (accessed 23 December 2026)

Use the version shown in your own results, since the data is updated every two weeks. The current versions are also listed at [mcp.exhibitview.net/health](https://mcp.exhibitview.net/health). Where a record has a source link, cite the original source for the fact itself.

The research data is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): you may reuse it, including commercially, as long as you credit ExhibitView with a link to mcp.exhibitview.net. The code is open source under the MIT License on [GitHub](https://github.com/exhibitview-net/legaltech-intelligence).

## Usage limits

Requests are limited to protect availability. If you receive HTTP 429, respect Retry-After when supplied and wait before retrying. Pagination and request-size limits also apply. Public access does not promise unlimited usage or availability.

## Operational analytics

ExhibitView runs usage monitoring through Armature. For each tool call, the tool name, timing and success or failure are recorded. Your questions, exact search terms and the research returned are not recorded. The tools do not ask your assistant to describe your request. Hosting and security infrastructure may process request metadata to serve requests and enforce limits. These controls do not make queries confidential: do not submit secrets or private client/case material.

ExhibitView's [privacy policy](https://exhibitview.net/privacy-policy/) covers the rest of how we handle data. The [terms of use](https://mcp.exhibitview.net/terms) cover how the service may be used. This page describes this MCP's operation; your assistant provider has its own data practices. Anonymous requests do not establish a verified individual identity.

## Optional sign-in

Some AI apps connect through a sign-in step instead of the open endpoint. That step is one click: it asks for no account, email, password or other personal details. Your app receives an access token that works for one hour and is renewed for up to 30 days, and you can disconnect it from your app at any time. ExhibitView stores only a hashed copy of each token, an anonymous random id for the connection and the app's own registration (its name and return address). The research and its limits are the same as without sign-in.

## Questions or help

Email [growth@exhibitview.net](mailto:growth@exhibitview.net) or [book a call with the ExhibitView team](https://exhibitview.net/book-a-15-minute-demo/) for help with the service.
