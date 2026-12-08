/* Network-first for pages so a saved copy cannot stick. Menu loop clips are not listed here:
   they keep a normal HTTP cache (see Cache-Control on /busy-bee-for-kids/videos/menu) so the tiles can replay from disk. */
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const fresh = req.mode === "navigate" || url.pathname === "/busy-bee-for-kids/version.json" || url.pathname === "/busy-bee-for-kids/sw.js";
  if (!fresh) return;
  event.respondWith(fetch(req, { cache: "no-store" }));
});
