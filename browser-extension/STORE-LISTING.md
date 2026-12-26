# Store listing copy

Copy and form answers for the Firefox Add-ons, Microsoft Edge Add-ons and Chrome Web Store listings of the ExhibitView Legaltech Intelligence extension. Why this file exists: the three stores ask the same questions in different shapes, and the answers must match what the code does, or review fails. Keep it in step with `manifest.json` and `README.md`.

## Shared details

| Field | Value |
| --- | --- |
| Name (34 of 45 characters) | ExhibitView Legaltech Intelligence |
| Short summary (120 of 132 characters) | See funding rounds and acquisitions for the legaltech site you are on, and search 2026 legaltech deals and legal events. |
| Publisher / author | ExhibitView |
| Homepage | https://mcp.exhibitview.net/ |
| Support email | growth@exhibitview.net |
| Support site | https://mcp.exhibitview.net/usage |
| Privacy policy | https://exhibitview.net/privacy-policy/ |
| Version | 1.0.0 |
| Language | English (United States) |
| Price | Free, no account, no in-app purchases |
| Packages | Firefox: `dist/exhibitview-legaltech-firefox.zip`. Edge and Chrome: `dist/exhibitview-legaltech-chrome.zip` |

## Long description

Use as is on all three stores. Plain text, no em dashes.

```
See the deals behind the legaltech company you are looking at.

Open a legaltech company's website and click the ExhibitView icon. The popup shows that company's funding rounds and acquisitions from the ExhibitView legaltech dataset:

- Funding rounds with the date, round, amount and investors
- Acquisitions the company made, and deals where it was acquired, with the buyer and price when disclosed
- Links to the original announcements and news coverage for every deal, so you can check each fact yourself
- "Not disclosed" where an amount was never published, instead of an estimate

Search the rest of the dataset from the same popup:

- Legaltech deals by company, investor or topic, such as "Legora", "Sequoia", "contract review" or "e-discovery"
- Upcoming legal and legaltech conferences by name or city, such as "Legalweek" or "London", with dates, venue, organizer and the official website

If a site is not in the dataset, the popup says so plainly and you can search instead.

About the data
The dataset covers legaltech funding rounds and acquisitions announced in 2026, plus legal conferences into 2027. It is researched by ExhibitView, updated every two weeks and published under CC BY 4.0. Records still under review are hidden by default and labelled "Unconfirmed" when you choose to show them. The same data is available to AI assistants through the ExhibitView MCP at mcp.exhibitview.net.

Privacy
The extension stores nothing and contains no tracking or analytics. It reads the current tab's address only when you click the icon, and sends just that site's domain, or the words you search for, to mcp.exhibitview.net to fetch results. The service does not record domains or search terms. No account is needed.

Permissions
- Access to the current tab when you click the icon: to read the site's address for the lookup
- Access to mcp.exhibitview.net: to fetch results. No other website is contacted.

Data by ExhibitView: https://mcp.exhibitview.net/
```

## Screenshots and images

All rendered from the real popup with live data (`npm run screenshots`). PNG, no transparency.

| File | Size | Caption |
| --- | --- | --- |
| `store-assets/screenshot-this-site-harvey.png` | 1280x800 | See the deals behind the legaltech site you are on |
| `store-assets/screenshot-this-site-legora.png` | 1280x800 | Follow what legaltech companies buy |
| `store-assets/screenshot-search-deals.png` | 1280x800 | Search 2026 legaltech deals |
| `store-assets/screenshot-search-events.png` | 1280x800 | Find legal conferences and events |
| `store-assets/promo-tile-440x280.png` | 440x280 | Small promo tile (Chrome, Edge) |
| `store-assets/store-logo-300.png` | 300x300 | Store logo (Edge) |
| `icons/icon-128.png` | 128x128 | Store icon (Chrome, Firefox) |

Raw popup captures (`store-assets/popup-*.png`, 800x1200, 2x) are there too if a store wants a plain screenshot without the frame.

## Firefox Add-ons (addons.mozilla.org)

| Field | Answer |
| --- | --- |
| Add-on ID | `legaltech-lookup@exhibitview.net` (in the manifest) |
| Distribution | On this site (listed) |
| Platforms | Firefox for desktop (140 and later). Leave Android unticked for now: the popup is laid out for a 400 px desktop popup and has not been checked on Android. |
| Categories | Search Tools; Feeds, News & Blogging |
| Tags | legal, legaltech, funding, acquisitions, investors, research |
| License | MIT License |
| Source code upload | Not needed: the package is plain, unminified JavaScript with no build step or bundler. Answer "No" to "Do you need to submit source code?" |
| Uses remote code | No |
| Requires payment, account or other software | No |
| Homepage / support email / support site | https://mcp.exhibitview.net/ / growth@exhibitview.net / https://mcp.exhibitview.net/usage |
| Privacy policy | Link https://exhibitview.net/privacy-policy/ in the listing's privacy policy field |

**Data collection (built-in consent).** The manifest declares:

```json
"data_collection_permissions": { "required": ["browsingActivity", "searchTerms"] }
```

Why not `"none"`: Mozilla's policy counts any data "transferred, shared, or handled outside the add-on" as collection. The popup sends the current site's domain (browsing activity) and the user's typed search words (search terms) to mcp.exhibitview.net to fetch results, so both must be declared even though the service does not store them. Both types are eligible for implicit consent for a self-evident single-purpose add-on, so no extra consent screen is needed; Firefox lists them in the install prompt.

**Notes to reviewer** (paste in "Notes for reviewers"):

```
This add-on has one job: show legaltech funding rounds and acquisitions for the site in the active tab, plus a search of the same public dataset.

- No background or content scripts. Everything runs in the popup (popup.html, popup.js, api.js).
- activeTab is used only to read the active tab's URL when the user opens the popup. Only the hostname is used.
- The only network requests are POSTs to https://mcp.exhibitview.net/public/mcp (a public, read-only, no-auth JSON-RPC endpoint run by ExhibitView). Each request carries either the hostname or the user's search words. No cookies (credentials: "omit"), no identifiers.
- Nothing is stored. No storage permission.
- Results are rendered with createElement/textContent only; links are limited to http(s) and open with rel="noopener noreferrer".
- To test: install, open https://www.harvey.ai/ or https://legora.com/ and click the toolbar icon. Or type "Legalweek" in the search box.
- Code is plain, unminified JavaScript with no build step.
```

## Microsoft Edge Add-ons (Partner Center)

| Field | Answer |
| --- | --- |
| Package | `dist/exhibitview-legaltech-chrome.zip` |
| Visibility | Public |
| Markets | All markets |
| Category | Productivity |
| Display name | ExhibitView Legaltech Intelligence |
| Short description | See funding rounds and acquisitions for the legaltech site you are on, and search 2026 legaltech deals and legal events. |
| Description | The long description above |
| Search terms (up to 7) | legaltech, legal tech funding, legal tech acquisitions, law firm technology, legal conferences, venture capital, ExhibitView |
| Extension logo | `store-assets/store-logo-300.png` (300x300) |
| Small promotional tile | `store-assets/promo-tile-440x280.png` |
| Screenshots | The four 1280x800 PNGs |
| Website | https://mcp.exhibitview.net/ |
| Support contact | growth@exhibitview.net |
| Privacy policy URL | https://exhibitview.net/privacy-policy/ |
| Mature content | No |

**"Does your extension access, collect or transmit personal information?"** Answer **Yes**, and give the privacy policy URL. Reason: the popup sends the current site's domain and the user's search words to mcp.exhibitview.net to fetch results. Nothing is stored by the extension, and the service does not record them.

**Notes for certification** (paste in the testing notes field):

```
No account needed. Install, open https://www.harvey.ai/ or https://legora.com/, then click the toolbar icon: the popup lists the company's funding rounds and acquisitions with source links. The search box finds deals ("contract review") and events ("Legalweek"). The only server contacted is https://mcp.exhibitview.net/public/mcp, a public read-only endpoint run by ExhibitView. No background or content scripts; nothing is stored.
```

## Chrome Web Store (later)

| Field | Answer |
| --- | --- |
| Package | `dist/exhibitview-legaltech-chrome.zip` |
| Category | Productivity, then the Tools sub-category (choose the closest current option) |
| Language | English |
| Store icon | `icons/icon-128.png` |
| Screenshots | The four 1280x800 PNGs |
| Small promo tile | `store-assets/promo-tile-440x280.png` |
| Marquee promo tile (1400x560) | Optional, not made yet |
| Official URL / homepage | https://mcp.exhibitview.net/ |
| Support URL | https://mcp.exhibitview.net/usage |
| Mature content | No |

**Privacy practices tab**

- **Single purpose:** "Shows legaltech funding rounds and acquisitions for the website in the active tab, and searches the same ExhibitView legaltech dataset of deals and legal events."
- **activeTab justification:** "Used to read the address of the current tab when the user clicks the toolbar icon, so the popup can look up that company's domain in the ExhibitView legaltech dataset. No page content is read."
- **Host permission justification (https://mcp.exhibitview.net/\*):** "The popup fetches results from ExhibitView's own public, read-only data service at mcp.exhibitview.net. No other host is accessed."
- **Remote code:** "No, I am not using remote code." All JavaScript is in the package; the service returns JSON data only.
- **Data usage, what is collected:** tick **Web history**, because the domain of the active tab is sent to mcp.exhibitview.net when the user opens the popup. Leave every other type unticked. (Typed search words are not one of Chrome's listed data types.) If a reviewer asks: the domain is used only to answer that lookup, is not stored by the extension, and the service does not record it.
- **Certify all three:** data is not sold or transferred to third parties outside the approved use cases; not used or transferred for purposes unrelated to the single purpose; not used to determine creditworthiness or for lending.
- **Privacy policy URL:** https://exhibitview.net/privacy-policy/

## Before submitting

1. Deploy the server change in `legaltech-mcp/worker/index.ts` (extension origins allowed on `/public/mcp`). Without it every request from the extension gets `403 Origin not allowed`. Then run `npm test`; it prints "Server accepts extension origins" once the change is live.
2. Check that https://exhibitview.net/privacy-policy/ mentions the extension, or at least the MCP service, in line with the privacy text above.
3. Run `npm run build` and upload the matching zip.
