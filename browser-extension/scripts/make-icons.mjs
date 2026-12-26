// Renders the toolbar and store icons (16, 32, 48, 128 px) from the ExhibitView
// mark in ../MCP/assets/exhibitview-logo.svg, with a transparent background.
// Small sizes use a tighter crop so the mark stays readable in the toolbar.
import { chromium } from "playwright";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const svgSource = await readFile(path.resolve(root, "../MCP/assets/exhibitview-logo.svg"), "utf8");

// The mark spans roughly x 123..387 and y 73..437 in the 512 viewBox.
const crops = {
  16: "66 66 380 380",
  32: "56 56 400 400",
  48: "36 36 440 440",
  128: "13 13 486 486" // about 16 px of padding at 128 px, as the Chrome Web Store suggests
};

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
for (const [size, viewBox] of Object.entries(crops)) {
  const svg = svgSource
    .replace(/viewBox="[^"]*"/, `viewBox="${viewBox}"`)
    .replace(/width="512"/, `width="${size}"`)
    .replace(/height="512"/, `height="${size}"`);
  await page.setViewportSize({ width: Number(size), height: Number(size) });
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`);
  await page.locator("svg").screenshot({ path: path.join(root, "icons", `icon-${size}.png`), omitBackground: true });
  console.log("icons/icon-" + size + ".png");
}
await browser.close();
