// Feed service worker: app shell always opens offline (stale-while-revalidate).
const CACHE = "archive-explorer-shell-v158";
const CLIP_CACHE = "feed-saver-clips-v1"; // download-once screensaver clips, survives shell updates
const SHELL = ["./", "./index.html", "./manifest.json", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.allSettled(SHELL.map((u) => c.add(u))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== CLIP_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Cache-first for our own shell: opens instantly offline; fresh copy
// downloads in the background and is used next launch.
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Screensaver clips: cache-first forever, no revalidation download.
  if (url.pathname.endsWith("/saver-clips-v1.js")) {
    e.respondWith(caches.open(CLIP_CACHE).then(async (c) => {
      const hit = await c.match(req, { ignoreSearch: true });
      if (hit) return hit;
      const res = await fetch(req);
      if (res && res.ok) c.put(req, res.clone());
      return res;
    }));
    return;
  }

  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => null);
      if (cached) {
        e.waitUntil(network.catch(() => {}));
        return cached;
      }
      return network.then((res) =>
        res || caches.match("./index.html").then((m) => m || caches.match("./"))
      );
    })
  );
});
