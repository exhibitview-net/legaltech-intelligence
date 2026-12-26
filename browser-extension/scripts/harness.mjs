// Shared test harness: loads the unpacked Chrome build in Chromium and opens
// the popup page as a tab. Network calls are real. Only for local testing,
// nothing here ships in the zips.
import { chromium } from "playwright";
import { createHash } from "node:crypto";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
export const root = path.resolve(here, "..");
export const extDir = path.join(root, "dist", "chrome");

// Chromium derives an unpacked extension's id from its absolute path.
function unpackedId(dir) {
  const hex = createHash("sha256").update(dir).digest("hex").slice(0, 32);
  return [...hex].map((c) => String.fromCharCode("a".charCodeAt(0) + parseInt(c, 16))).join("");
}

export async function launch({ scale = 1 } = {}) {
  const userDataDir = await mkdtemp(path.join(tmpdir(), "ev-ext-"));
  const context = await chromium.launchPersistentContext(userDataDir, {
    channel: "chromium",
    headless: true,
    deviceScaleFactor: scale,
    viewport: { width: 400, height: 600 },
    args: [`--disable-extensions-except=${extDir}`, `--load-extension=${extDir}`]
  });
  const id = unpackedId(extDir);
  const relay = await setUpRelayIfNeeded(context, id);
  return { context, id, relay, popupUrl: `chrome-extension://${id}/popup.html` };
}

// The live server must accept extension origins (legaltech-mcp/worker/index.ts).
// Until that change is deployed it answers 403 to them. In that case the test
// relays each call to the same live endpoint without the Origin header, so the
// popup still renders real data. The script prints which mode it used.
async function setUpRelayIfNeeded(context, id) {
  const probe = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream", origin: `chrome-extension://${id}` },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" })
  });
  if (probe.status !== 403) {
    console.log("Server accepts extension origins: calls go straight to " + ENDPOINT);
    return false;
  }
  console.log("NOTE: live server refuses extension origins (403). Relaying calls to the live endpoint without the Origin header.");
  await context.route(ENDPOINT, async (route) => {
    const req = route.request();
    const res = await fetch(ENDPOINT, {
      method: req.method(),
      headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
      body: req.postData()
    });
    await route.fulfill({
      status: res.status,
      headers: { "content-type": res.headers.get("content-type") || "application/json", "access-control-allow-origin": `chrome-extension://${id}` },
      body: await res.text()
    });
  });
  return true;
}

const ENDPOINT = "https://mcp.exhibitview.net/public/mcp";

// Opens the popup page. When tabUrl is given, chrome.tabs.query is stubbed to
// report that address as the active tab, because a headless test cannot click
// the toolbar button that grants activeTab.
export async function openPopup(context, popupUrl, { tabUrl } = {}) {
  const page = await context.newPage();
  if (tabUrl) {
    await page.addInitScript((url) => {
      const original = chrome.tabs.query.bind(chrome.tabs);
      chrome.tabs.query = async (q) => (q && q.active ? [{ id: 1, url, active: true }] : original(q));
    }, tabUrl);
  }
  const errors = [];
  page.on("console", (msg) => { if (msg.type() === "error") errors.push(msg.text()); });
  page.on("pageerror", (err) => errors.push(String(err)));
  await page.goto(popupUrl);
  return { page, errors };
}
