// Keeps the game's files on the device, so it starts quickly and works with no network after the first visit.
// Pictures, models and the 3D library never change under the same name: taken from the device first.
// The page and its code: from the network when there is one (so an update shows at once), from the device when there is not.
// Change V with every release: the old store is then thrown away.
const V = 'space-engine-v124';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e =>
  e.waitUntil(
    caches
      .keys()
      .then(k => Promise.all(k.filter(n => /^(earthfall|space-engine)-/.test(n) && n !== V).map(n => caches.delete(n))))
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url),
    mine = u.origin === location.origin,
    lib = u.hostname === 'cdn.jsdelivr.net' && u.pathname.startsWith('/npm/three@');
  if (!mine && !lib) return; // map tiles and anything else: straight to the network, not kept
  const first = lib || u.pathname.includes('/assets/');
  e.respondWith(
    caches.open(V).then(async c => {
      const hit = await c.match(r, { ignoreSearch: mine });
      if (first && hit) return hit;
      try {
        const res = await fetch(r);
        if (res.ok && res.status === 200) c.put(r, res.clone());
        return res;
      } catch (err) {
        if (hit) return hit;
        throw err;
      }
    }),
  );
});
