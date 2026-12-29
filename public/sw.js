// Device Bridge Platform — Service Worker (v1)
// Network-first for navigation with safe offline fallback.
// Never caches private authenticated API responses or Supabase mutations.

const CACHE_NAME = "device-bridge-shell-v1";
const PRECACHE_URLS = [
  "/offline",
  "/logo.png",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never intercept API, auth callbacks, or protected live dashboard API calls
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/auth/callback")
  ) {
    return;
  }

  // Navigation requests: network-first, fall back to cached /offline page
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const cached = await caches.match("/offline");
        return (
          cached ||
          new Response(
            "You are offline. Reconnect and refresh Device Bridge.",
            { status: 503, headers: { "Content-Type": "text/plain" } }
          )
        );
      })
    );
    return;
  }

  // Static icons & logo: cache-first for fast native app launches
  if (
    url.pathname === "/logo.png" ||
    url.pathname.startsWith("/icons/")
  ) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return response;
          })
      )
    );
  }
});
