const CACHE = "jobmatch-offline-v2";
const APP_SHELL = ["/", "/index.html"];
const PRIVATE_PREFIXES = ["/api", "/auth", "/graphql"];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(APP_SHELL); // reject if any shell file can't be cached
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

function isPrivatePath(pathname) {
  return PRIVATE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix + "/"));
}

function isCacheableResponse(req, res) {
  const vary = (res.headers.get("Vary") || "").trim();
  const cacheControl = (res.headers.get("Cache-Control") || "").toLowerCase();
  return (
    !req.headers.has("Authorization") &&
    res.ok &&
    res.status !== 206 &&
    res.type !== "error" &&
    res.type !== "opaque" &&
    res.type !== "opaqueredirect" &&
    vary !== "*" &&
    !cacheControl.includes("no-store") &&
    !cacheControl.includes("no-cache") &&
    !cacheControl.includes("private") &&
    !res.headers.has("Set-Cookie")
  );
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return; // network passthrough; never cache POST/PUT/PATCH/DELETE

  const url = new URL(req.url);
  if (url.protocol !== "http:" && url.protocol !== "https:") return;
  if (url.origin !== location.origin) return; // don't touch cross-origin / fonts
  if (isPrivatePath(url.pathname)) return; // network-only /api, /auth, /graphql

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(req); // specific cache; honors Vary
    if (cached) return cached;

    try {
      const res = await fetch(req);
      const copy = res.clone();
      // keep cache write alive; don't block response
      event.waitUntil((async () => {
        try {
          if (isCacheableResponse(req, copy)) await cache.put(req, copy);
        } catch { /* cache write failed; response still returned */ }
      })());
      return res;
    } catch (err) {
      // app-shell navigation fallback only; don't return HTML for CSS/JS/API
      if (req.mode === "navigate") {
        const shell = (await cache.match("/index.html")) || (await cache.match("/"));
        if (shell) return shell;
      }
      throw err;
    }
  })());
});
