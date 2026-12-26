// Renders the store images from the real popup with live data:
//   store-assets/popup-*.png          raw popup captures (400 px wide, 2x)
//   store-assets/screenshot-*.png     1280x800 store screenshots
//   store-assets/promo-tile-440x280.png
//   store-assets/store-logo-300.png
// Run `npm run build` first.
import { chromium } from "playwright";
import { readFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { launch, openPopup, root } from "./harness.mjs";

const out = path.join(root, "store-assets");
await mkdir(out, { recursive: true });

const shots = [
  {
    name: "this-site-harvey",
    tabUrl: "https://www.harvey.ai/",
    title: "See the deals behind the legaltech site you are on",
    text: "Open a company website and click the icon. You get its funding rounds and acquisitions, with amounts, investors and source links."
  },
  {
    name: "this-site-legora",
    tabUrl: "https://legora.com/",
    title: "Follow what legaltech companies buy",
    text: "Acquisitions show the buyer, the date and the original announcement, so you can check every fact yourself."
  },
  {
    name: "search-deals",
    tabUrl: "about:blank",
    search: "contract review",
    title: "Search 2026 legaltech deals",
    text: "Search by company, investor or topic, such as contract review, e-discovery or IP. Every result links to its source."
  },
  {
    name: "search-events",
    tabUrl: "about:blank",
    search: "Legalweek",
    title: "Find legal conferences and events",
    text: "Dates, city, venue and the official website for upcoming legal and legaltech events."
  }
];

// 1. Capture the popup in each state.
const { context, popupUrl } = await launch({ scale: 2 });
for (const shot of shots) {
  const { page } = await openPopup(context, popupUrl, { tabUrl: shot.tabUrl });
  await page.waitForFunction(() => !document.querySelector("#site-body .loading"), null, { timeout: 30000 });
  if (shot.search) {
    await page.fill("#search-input", shot.search);
    await page.press("#search-input", "Enter");
    await page.waitForFunction(() => !document.querySelector("#search-body .loading") && document.querySelector("#search-body .card"), null, { timeout: 30000 });
  }
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  await page.screenshot({ path: path.join(out, `popup-${shot.name}.png`), clip: { x: 0, y: 0, width: 400, height: 600 } });
  console.log(`store-assets/popup-${shot.name}.png`);
  await page.close();
}
await context.close();

// 2. Compose the 1280x800 screenshots and the promo tile.
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
const dataUri = async (file) => "data:image/png;base64," + (await readFile(file)).toString("base64");
const wordmark = await dataUri(path.join(root, "icons", "wordmark.png"));
const markSvg = await readFile(path.resolve(root, "../MCP/assets/exhibitview-logo.svg"), "utf8");
const icon = "data:image/svg+xml;base64," + Buffer.from(markSvg).toString("base64");

const css = `
  *{box-sizing:border-box}
  body{margin:0;font-family:Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased;color:#1F2937}
  .frame{width:1280px;height:800px;background:#F4F7FC;display:grid;grid-template-columns:1fr 520px;align-items:center;gap:40px;padding:0 90px 0 100px;position:relative;overflow:hidden}
  .frame:before{content:"";position:absolute;right:-180px;top:-160px;width:720px;height:720px;border-radius:50%;background:#EAF1FE}
  .copy{position:relative}
  .copy img{width:190px;height:auto;display:block;margin-bottom:36px}
  .eyebrow{display:inline-block;font-size:15px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:#1D4ED8;background:#EAF1FE;border:1px solid #C9DAFB;border-radius:999px;padding:5px 14px;margin-bottom:20px}
  h1{font-size:50px;line-height:1.1;letter-spacing:-.02em;color:#14213D;margin:0 0 20px;font-weight:700}
  p{font-size:22px;line-height:1.5;color:#5B6475;margin:0;max-width:560px}
  .shot{position:relative;justify-self:center}
  .shot img{display:block;width:440px;height:660px;border-radius:16px;border:1px solid #E3E8F0;box-shadow:0 2px 4px rgba(20,33,61,.06),0 24px 60px rgba(20,33,61,.16)}
`;

for (const shot of shots) {
  const popup = await dataUri(path.join(out, `popup-${shot.name}.png`));
  await page.setContent(`<html><head><style>${css}</style></head><body>
    <div class="frame">
      <div class="copy">
        <img src="${wordmark}" alt="ExhibitView">
        <div class="eyebrow">Legaltech intelligence</div>
        <h1>${shot.title}</h1>
        <p>${shot.text}</p>
      </div>
      <div class="shot"><img src="${popup}" alt=""></div>
    </div></body></html>`);
  await page.screenshot({ path: path.join(out, `screenshot-${shot.name}.png`), clip: { x: 0, y: 0, width: 1280, height: 800 } });
  console.log(`store-assets/screenshot-${shot.name}.png`);
}

// Promo tile, 440x280
await page.setViewportSize({ width: 440, height: 280 });
await page.setContent(`<html><head><style>
  *{box-sizing:border-box}body{margin:0;font-family:Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased}
  .tile{width:440px;height:280px;background:#14213D;color:#fff;padding:30px 32px;position:relative;overflow:hidden;display:flex;flex-direction:column;justify-content:space-between}
  .tile:before{content:"";position:absolute;right:-90px;bottom:-110px;width:300px;height:300px;border-radius:50%;background:#1E3A8A;opacity:.55}
  .row{display:flex;align-items:center;gap:12px;position:relative}
  .badge{width:52px;height:52px;border-radius:14px;background:#fff;display:grid;place-items:center}
  .badge img{width:44px;height:44px}
  .name{font-size:19px;font-weight:700;line-height:1.2}
  .name small{display:block;font-size:12px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:#9DB8F5;margin-top:3px}
  h2{position:relative;margin:0;font-size:27px;line-height:1.18;letter-spacing:-.01em;font-weight:700}
  h2 span{color:#7FA6F8}
  .foot{position:relative;font-size:13px;color:#C9D6F2}
</style></head><body><div class="tile">
  <div class="row"><div class="badge"><img src="${icon}" alt=""></div><div class="name">ExhibitView<small>Legaltech intelligence</small></div></div>
  <h2>Funding rounds and acquisitions <span>for the site you are on</span></h2>
  <div class="foot">Plus a search for legaltech deals and legal events</div>
</div></body></html>`);
await page.screenshot({ path: path.join(out, "promo-tile-440x280.png"), clip: { x: 0, y: 0, width: 440, height: 280 } });
console.log("store-assets/promo-tile-440x280.png");

// Store logo, 300x300 (Edge Add-ons asks for a square logo of at least 300 px)
await page.setViewportSize({ width: 300, height: 300 });
await page.setContent(`<html><body style="margin:0;background:#fff;display:grid;place-items:center;width:300px;height:300px"><img src="${icon}" style="width:250px;height:250px"></body></html>`);
await page.screenshot({ path: path.join(out, "store-logo-300.png"), clip: { x: 0, y: 0, width: 300, height: 300 } });
console.log("store-assets/store-logo-300.png");

await browser.close();
