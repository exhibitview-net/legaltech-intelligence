# ExhibitView Legaltech Intelligence browser extension

A small browser extension for Chrome, Microsoft Edge and Firefox. Open a legaltech company's website, click the ExhibitView icon, and see that company's funding rounds and acquisitions, with dates, amounts, investors or buyer, and links to the original announcements. A search box covers the rest of the dataset: legaltech deals by company, investor or topic, and upcoming legal conferences and events.

## Why this exists

ExhibitView publishes a free, read-only legaltech research dataset through its MCP service at [mcp.exhibitview.net](https://mcp.exhibitview.net/). Until now that data was only reachable from AI assistants. People who research legaltech companies (investors, analysts, vendors, law firm innovation teams) spend most of their time on company websites, so the extension brings the same data to the page they are already on, with every fact linked to its source. It also gives the dataset listings on the Firefox, Edge and Chrome add-on stores, which point people back to mcp.exhibitview.net.

## What it does

- **This site.** When you open the popup, it reads the address of the tab you are on and looks up that domain (for example harvey.ai, or help.legora.com, which falls back to legora.com). It shows the company's funding rounds, the acquisitions it made, and any deal where it was acquired. Undisclosed amounts are labelled "Not disclosed". Records still under review are hidden by default; "Show unconfirmed" adds them with an "Unconfirmed" label. If the site is not in the dataset, it says so plainly and points to the search box.
- **Search.** Type a company, investor or topic ("Legora", "Sequoia", "contract review", "e-discovery") to search deals, and an event name or city ("Legalweek", "London") to search events. Results page in tens.
- **Sources.** Every deal links to its sources and every event to its official website. Links open in a new tab.
- **Footer.** "Data by ExhibitView" links to https://mcp.exhibitview.net/?utm_source=extension, next to the dataset version the results came from.

## Permissions

| Permission | Why it is needed |
| --- | --- |
| `activeTab` | Lets the popup read the address of the current tab, and only at the moment you click the toolbar icon. The extension cannot see your other tabs, your history, or the content of any page. |
| Host access to `https://mcp.exhibitview.net/*` | Lets the popup fetch results from the ExhibitView data service. It has no access to any other website. |

There is no background script, no content script, no `storage` permission and no access to cookies.

## Privacy

- **The extension stores nothing.** No settings, history, identifiers or results are saved. Closing the popup discards everything.
- **No tracking or analytics** in the extension, and no third-party services. The only server it contacts is mcp.exhibitview.net.
- **What is sent, and when.** To answer a lookup, the popup sends a request to mcp.exhibitview.net containing either the current site's domain (only when you open the popup on a website) or the words you type in the search box. Nothing else is sent: no full page address, no page content, no cookies, no account or device identifiers.
- **What the service keeps.** For each request the data service records the tool name, timing and success or failure. It does not record search terms or domains. See [mcp.exhibitview.net/usage](https://mcp.exhibitview.net/usage).
- **Firefox data declaration.** Because a domain and search words leave the browser to fetch results, the Firefox manifest declares `browsingActivity` and `searchTerms` under `data_collection_permissions`, as Mozilla's policy defines any transmission outside the add-on as data collection. Firefox shows this in the install prompt.
- Privacy policy: [exhibitview.net/privacy-policy](https://exhibitview.net/privacy-policy/). Service terms and usage: [mcp.exhibitview.net/usage](https://mcp.exhibitview.net/usage).

## Code

Plain JavaScript, HTML and CSS with no build step, no bundler, no minification and no remote code. The store zips contain exactly the files in this folder, so reviewers can read them as they are.

| File | What it does |
| --- | --- |
| `manifest.json` | Manifest V3. The Chrome and Edge build drops the Firefox-only `browser_specific_settings` key. |
| `popup.html`, `popup.css` | The popup. System fonts, ExhibitView colours from the MCP site. |
| `popup.js` | Reads the active tab's domain, runs lookups and searches, renders results with DOM methods (no `innerHTML`). |
| `api.js` | Sends JSON-RPC 2.0 `tools/call` requests (`search_transactions`, `search_events`) to `https://mcp.exhibitview.net/public/mcp`. |
| `icons/` | Toolbar and store icons rendered from the ExhibitView mark, plus the header wordmark. |
| `scripts/` | Build, icon, test and screenshot scripts. Not shipped. |
| `store-assets/` | Store screenshots (1280x800), promo tile (440x280) and a 300x300 store logo. |
| `STORE-LISTING.md` | Copy and answers for the three store forms. |

The extension calls the data service from its popup page, not from a content script, because the service sends no CORS headers for unknown origins and extension pages with host access are allowed to make the request.

### Server requirement

The data service refuses browser origins it does not know (`403 Origin not allowed`). Browsers send `chrome-extension://...` or `moz-extension://...` as the origin for extension requests, so `legaltech-mcp/worker/index.ts` now allows extension origins on the public, token-free MCP paths (`/public/mcp`, `/mcp`). Websites are still refused. Firefox gives each install a random extension id, so the rule matches the origin format rather than a fixed list. **This server change must be deployed before the extension works for real users.** The test script detects whether it is live and says so.

## Build, test and lint

Needs Node 20 or later and the `zip` command (macOS and Linux have it).

```sh
cd browser-extension
npm install            # Playwright and web-ext, for testing only
npm run build          # writes dist/exhibitview-legaltech-chrome.zip and dist/exhibitview-legaltech-firefox.zip
npm run lint           # web-ext lint on the Firefox build
npm test               # loads the unpacked Chrome build in Chromium and checks real results
npm run screenshots    # renders store-assets/ from the real popup
npm run icons          # re-renders icons/ from ../MCP/assets/exhibitview-logo.svg
```

Which zip goes where:

- `dist/exhibitview-legaltech-chrome.zip`: Chrome Web Store and Microsoft Edge Add-ons.
- `dist/exhibitview-legaltech-firefox.zip`: Firefox Add-ons (AMO). No source upload is needed, since nothing is bundled or minified.

`dist/` and `node_modules/` are git-ignored; run the build to recreate the zips.

To try it by hand: in Chrome or Edge open `chrome://extensions` (or `edge://extensions`), turn on developer mode and load `dist/chrome` unpacked. In Firefox open `about:debugging#/runtime/this-firefox` and load `dist/firefox/manifest.json` as a temporary add-on.

## Support

growth@exhibitview.net
