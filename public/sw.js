self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
// Only cache public illustrations. Private API responses and journals stay off this cache.
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (u.origin === self.location.origin && u.pathname.startsWith("/art/"))
    e.respondWith(
      caches.open("art-v1").then(async (c) => {
        const cached = await c.match(e.request);
        if (cached) return cached;
        const r = await fetch(e.request);
        if (r.ok) await c.put(e.request, r.clone());
        return r;
      }),
    );
});
