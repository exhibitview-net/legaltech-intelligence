// Builds the store packages. No bundling or minifying: the zips hold the same
// plain files as this folder, so reviewers can read them as they are.
//
//   dist/exhibitview-legaltech-chrome.zip   Chrome Web Store and Microsoft Edge Add-ons
//   dist/exhibitview-legaltech-firefox.zip  Firefox Add-ons (AMO)
//
// The only difference is the manifest: the Chrome build drops the
// Firefox-only browser_specific_settings key.
import { mkdir, rm, readFile, writeFile, copyFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const dist = path.join(root, "dist");

const FILES = [
  "popup.html",
  "popup.css",
  "popup.js",
  "api.js",
  "icons/icon-16.png",
  "icons/icon-32.png",
  "icons/icon-48.png",
  "icons/icon-128.png",
  "icons/wordmark.png"
];

const manifest = JSON.parse(await readFile(path.join(root, "manifest.json"), "utf8"));

const targets = {
  chrome: (() => {
    const m = structuredClone(manifest);
    delete m.browser_specific_settings;
    return m;
  })(),
  firefox: structuredClone(manifest)
};

await rm(dist, { recursive: true, force: true });
for (const [name, m] of Object.entries(targets)) {
  const dir = path.join(dist, name);
  await mkdir(path.join(dir, "icons"), { recursive: true });
  for (const file of FILES) await copyFile(path.join(root, file), path.join(dir, file));
  await writeFile(path.join(dir, "manifest.json"), JSON.stringify(m, null, 2) + "\n");
  const zip = path.join(dist, `exhibitview-legaltech-${name}.zip`);
  // -X drops extra file attributes, -r recurses, -q is quiet. Paths are stored relative to the zip root.
  execFileSync("zip", ["-X", "-r", "-q", zip, "manifest.json", ...FILES], { cwd: dir });
  console.log(path.relative(root, zip));
}
