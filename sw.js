// Feed service worker v165: no version flip-flop.
// Old flow was cache-first stale-while-revalidate + caches.match()
// across ALL caches + install c.add() through the HTTP cache, so a
// stale shell (e.g. v156) could be served, re-cached into the new
// cache, and alternate with v157 between launches.
// Now: install fetches the shell no-store, index/navigation is
// network-first (fresh version sticks immediately), cache fallback
// reads ONLY the current shell cache, clips stay download-once.
const CACHE = "archive-explorer-shell-v173";
const CLIP_CACHE = "feed-saver-clips-v1";
const SHELL = ["./", "./index.html", "./manifest.json", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.allSettled(SHELL.map(async (u) => {
      const res = await fetch(u, { cache: "no-store" });
      if (res && res.ok) await c.put(u, res);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== CLIP_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (/\/saver-clips?-.*-v\d+\.js$/.test(url.pathname)) {
    e.respondWith(caches.open(CLIP_CACHE).then(async (c) => {
      const hit = await c.match(req, { ignoreSearch: true });
      if (hit) return hit;
      const res = await fetch(req);
      if (res && res.ok) c.put(req, res.clone());
      return res;
    }));
    return;
  }
  const isIndex = req.mode === "navigate" || url.pathname.endsWith("/") || url.pathname.endsWith("/index.html");
  if (isIndex) {
    // Network-first: a pushed version is what opens, every time.
    e.respondWith((async () => {
      try {
        const res = await fetch(req, { cache: "no-store" });
        if (res && res.ok) {
          const c = await caches.open(CACHE);
          c.put("./index.html", res.clone());
          c.put("./", res.clone());
        }
        return res;
      } catch (err) {
        const c = await caches.open(CACHE);
        return (await c.match("./index.html")) || (await c.match("./")) || Response.error();
      }
    })());
    return;
  }
  // Other shell assets: current-cache only, revalidate in background.
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const cached = await c.match(req, { ignoreSearch: true });
    const network = fetch(req).then((res) => {
      if (res && res.ok) c.put(req, res.clone());
      return res;
    }).catch(() => null);
    if (cached) { e.waitUntil(network); return cached; }
    return (await network) || Response.error();
  })());
});
