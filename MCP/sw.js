// Service worker for the installable Legaltech deals app (/app).
// Why: browsers and app stores (PWABuilder packages for the Microsoft Store) expect an installed web app to open
// offline instead of showing a browser error. It caches only the app shell and an offline page. It never caches
// research answers: MCP calls (/public/mcp, /mcp), sign-ups, OAuth and other API paths always go to the network.
// Bump VERSION when a cached file changes so installed apps pick up the new copy.
const VERSION = "ev-app-v1";
const SHELL = ["/app", "/offline", "/assets/app/app.js", "/assets/app/icon-192.png", "/assets/exhibitview-logo.png", "/assets/exhibitview-icon.png", "/manifest.webmanifest"];
const NEVER = /^\/(public\/mcp|mcp|subscribe|oauth|health|service|api|\.well-known)(\/|$)/;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith("ev-app-") && k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || NEVER.test(url.pathname)) return;

  // Pages: always the network first, so content is fresh. Offline, the app opens from its cached copy and any
  // other page shows the offline page.
  if (req.mode === "navigate") {
    const isApp = url.pathname === "/app" || url.pathname === "/app.html";
    event.respondWith(fetch(req).then((res) => {
      if (isApp && res.ok && res.type === "basic" && !res.redirected) {
        const copy = res.clone();
        caches.open(VERSION).then((cache) => cache.put("/app", copy));
      }
      return res;
    }).catch(() => caches.open(VERSION).then((cache) =>
      (isApp ? cache.match("/app", { ignoreVary: true }) : Promise.resolve(undefined))
        .then((hit) => hit || cache.match("/offline", { ignoreVary: true }))
        .then((hit) => hit || new Response("You are offline.", { status: 503, headers: { "content-type": "text/plain; charset=utf-8" } })))));
    return;
  }

  // App shell files: the cached copy at once, refreshed in the background for next time.
  if (SHELL.includes(url.pathname)) {
    event.respondWith(caches.open(VERSION).then((cache) => cache.match(req, { ignoreVary: true }).then((hit) => {
      const update = fetch(req).then((res) => { if (res.ok && res.type === "basic") cache.put(req, res.clone()); return res; });
      if (hit) { event.waitUntil(update.catch(() => {})); return hit; }
      return update;
    })));
  }
});
