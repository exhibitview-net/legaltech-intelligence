// End-to-end check of the unpacked Chrome build against the live data service.
// Run `npm run build` first. Exits with code 1 if any check fails.
import { launch, openPopup } from "./harness.mjs";

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: !!ok, detail });
  console.log((ok ? "PASS " : "FAIL ") + name + (detail ? "  (" + detail + ")" : ""));
}

const { context, popupUrl } = await launch();
const outside = [];
context.on("request", (req) => {
  const url = req.url();
  if (!url.startsWith("chrome-extension://") && !url.startsWith("data:") && !url.startsWith("https://mcp.exhibitview.net/")) {
    outside.push(url);
  }
});

const waitSite = (page) => page.waitForFunction(() => !document.querySelector("#site-body .loading"), null, { timeout: 30000 });
const waitSearch = (page) => page.waitForFunction(() => !document.querySelector("#search-body .loading"), null, { timeout: 30000 });

try {
  // 1. Known company domain
  {
    const { page, errors } = await openPopup(context, popupUrl, { tabUrl: "https://www.harvey.ai/blog" });
    await waitSite(page);
    const domain = await page.textContent("#site-domain");
    const summary = (await page.textContent("#site-body .summary").catch(() => "")) || "";
    const cards = await page.locator("#site-body .card").count();
    const titles = await page.locator("#site-body .card-title").allTextContents();
    const links = await page.locator("#site-body a.source").evaluateAll((as) => as.map((a) => ({ href: a.href, target: a.target, rel: a.rel })));
    check("harvey.ai: domain shown", domain === "harvey.ai", domain);
    check("harvey.ai: summary line", /Harvey: \d+ funding rounds?/.test(summary), summary);
    check("harvey.ai: deal cards render", cards >= 3, cards + " cards: " + titles.join(" | "));
    check("harvey.ai: an acquisition by Harvey is listed", titles.some((t) => /^Harvey acquired /.test(t)));
    check("harvey.ai: source links open in a new tab", links.length > 0 && links.every((l) => l.target === "_blank" && l.rel.includes("noopener") && /^https?:/.test(l.href)), links.length + " links");
    const facts = await page.locator("#site-body .facts").first().textContent();
    check("harvey.ai: amount and investors shown", /\$\d/.test(titles.join(" ")) && /Investors/.test(facts), titles[0] + " / " + facts.slice(0, 80));
    const undisclosed = await page.locator("#site-body .facts", { hasText: "Not disclosed" }).count();
    check("harvey.ai: undisclosed amounts are labelled", undisclosed > 0, undisclosed + " cards");
    const dataset = await page.textContent("#dataset");
    check("footer: dataset version shown", /^Dataset \d{4}-\d{2}-\d{2}/.test(dataset), dataset);
    const footer = await page.getAttribute("#data-by", "href");
    check("footer: Data by ExhibitView link", footer === "https://mcp.exhibitview.net/?utm_source=extension", footer);

    // Unconfirmed toggle, if the dataset hides any
    const toggle = page.locator("#site-body button.link-button", { hasText: "Show unconfirmed" });
    if (await toggle.count()) {
      await toggle.click();
      await waitSite(page);
      const after = await page.locator("#site-body .card").count();
      const warn = await page.locator("#site-body .chip-warn").count();
      check("harvey.ai: show unconfirmed adds labelled records", after > cards && warn > 0, cards + " -> " + after + ", " + warn + " labelled");
    }
    check("harvey.ai: no console errors", errors.length === 0, errors.join(" | "));
    await page.close();
  }

  // 2. Subdomain falls back to the main domain
  {
    const { page } = await openPopup(context, popupUrl, { tabUrl: "https://help.legora.com/en/" });
    await waitSite(page);
    const cards = await page.locator("#site-body .card").count();
    check("help.legora.com: falls back to legora.com", cards > 0, cards + " cards");
    await page.close();
  }

  // 3. Site with no legaltech deals
  {
    const { page } = await openPopup(context, popupUrl, { tabUrl: "https://www.wikipedia.org/" });
    await waitSite(page);
    const text = await page.textContent("#site-body");
    check("wikipedia.org: plain no-results message", /No legaltech funding rounds or acquisitions found for wikipedia\.org/.test(text), text.slice(0, 100));
    await page.close();
  }

  // 4. No website open (the popup tab itself is the active tab)
  {
    const { page } = await openPopup(context, popupUrl);
    await page.waitForTimeout(300);
    const text = await page.textContent("#site-body");
    check("non-website tab: helpful hint", /Open a company website/.test(text), text.slice(0, 80));

    // 5. Search: deals
    await page.fill("#search-input", "Legora");
    await page.press("#search-input", "Enter");
    await waitSearch(page);
    const groupTitles = await page.locator("#search-body .group-title").allTextContents();
    const dealCards = await page.locator("#search-body .card").count();
    check("search Legora: deals found", groupTitles.some((t) => /deals?$/.test(t)) && dealCards > 0, groupTitles.join(", ") + ", " + dealCards + " cards");

    // 6. Search: events
    await page.fill("#search-input", "Legalweek");
    await page.press("#search-input", "Enter");
    await waitSearch(page);
    const eventTitles = await page.locator("#search-body .chip-event").count();
    const eventLinks = await page.locator("#search-body .card a.source").count();
    check("search Legalweek: events found with website links", eventTitles > 0 && eventLinks > 0, eventTitles + " events");

    // 7. Search: paging
    await page.fill("#search-input", "contract");
    await page.press("#search-input", "Enter");
    await waitSearch(page);
    const before = await page.locator("#search-body .card").count();
    const more = page.locator("#search-body .more", { hasText: "Show more deals" });
    if (await more.count()) {
      await more.click();
      await page.waitForFunction((n) => document.querySelectorAll("#search-body .card").length > n, before, { timeout: 30000 });
      const after = await page.locator("#search-body .card").count();
      check("search contract: show more loads the next page", after > before, before + " -> " + after);
    } else {
      check("search contract: results render", before > 0, before + " cards");
    }

    // 8. Nonsense search
    await page.fill("#search-input", "zzqxv unlikely words");
    await page.press("#search-input", "Enter");
    await waitSearch(page);
    const none = await page.textContent("#search-body");
    check("nonsense search: plain nothing-found message", /Nothing found for/.test(none), none.slice(0, 80));
    await page.close();
  }

  check("network: only mcp.exhibitview.net was contacted", outside.length === 0, outside.slice(0, 5).join(", "));
} finally {
  await context.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
