// Spenza Service Worker - PWA Foundation
// SAFE Caching Only - No Financial Mutations or Private API Caching

const CACHE_NAME = "spenza-pwa-v4";

const PRECACHE_ASSETS = [
  "/offline",
  "/manifest.webmanifest",
  "/icons/icon-192x192.png?v=4",
  "/icons/icon-512x512.png?v=4",
  "/icons/maskable-icon-192x192.png?v=4",
  "/icons/maskable-icon-512x512.png?v=4",
  "/icons/badge.png?v=4",
  "/icons/apple-touch-icon.png?v=4",
  "/icons/icon.svg?v=4",
];

// Install: Pre-cache static shell assets and offline fallback page
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_ASSETS.map((url) =>
      new Request(url, { credentials: "omit", cache: "reload", redirect: "error" }),
    )))
  );
});

// Activate: Clean up obsolete Spenza caches and claim clients
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => {
            if (cacheName.startsWith("spenza-") && cacheName !== CACHE_NAME) {
              return caches.delete(cacheName);
            }
          })
        );
      })
      .then(() => self.clients.claim())
  );
});

// Skip Waiting trigger from UI update prompt
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

// Fetch: Safe caching strategy
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);

  // 1. NON-GET requests (mutations: POST, PUT, DELETE, PATCH): NEVER cache or intercept
  if (request.method !== "GET") {
    return;
  }

  // 2. Cross-origin requests: NEVER cache
  if (url.origin !== self.location.origin) {
    return;
  }

  // 3. EXPLICIT EXCLUSIONS: API routes, Auth routes, Receipt URLs, Uploads
  if (
    /^\/(?:api|v1|login|signup|join|__clerk|_next\/data)(?:\/|$)/.test(url.pathname) ||
    request.headers.has("Authorization")
  ) {
    return;
  }

  // 4. TOP-LEVEL PAGE NAVIGATIONS: Network-first, fallback to /offline page if disconnected
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
          // Network failed (offline): return cached offline fallback page
          const cache = await caches.open(CACHE_NAME);
          const offlinePage = await cache.match("/offline");
          return offlinePage || Response.error();
      })
    );
    return;
  }

  const publicAsset = PRECACHE_ASSETS.includes(url.pathname + url.search) && url.pathname !== "/offline";
  const compiledAsset = url.pathname.startsWith("/_next/static/") &&
    ["script", "style", "font", "image"].includes(request.destination);

  if (publicAsset || (!url.search && compiledAsset)) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cachedResponse = await cache.match(request);
        if (cachedResponse) {
          return cachedResponse;
        }
        const response = await fetch(request, { credentials: "omit", redirect: "error" });
        const type = response.headers.get("content-type") ?? "";
        const cacheControl = response.headers.get("cache-control") ?? "";
        const expectedType = /^(?:text\/(?:css|javascript)|application\/(?:javascript|manifest\+json)|image\/|font\/)/i.test(type);
        if (response.ok && response.type === "basic" && expectedType && !/private|no-store/i.test(cacheControl)) {
          await cache.put(request, response.clone()).catch(() => undefined);
        }
        return response;
      })
    );
    return;
  }
});

function notificationUrl(value) {
  if (typeof value === "string" && /^\/dashboard(?:[/?#]|$)/.test(value)) {
    const url = new URL(value, self.location.origin);
    if (url.origin === self.location.origin && /^\/dashboard(?:\/|$)/.test(url.pathname)) {
      return url;
    }
  }
  return new URL("/dashboard", self.location.origin);
}

// 6. WEB PUSH EVENT LISTENER
self.addEventListener("push", (event) => {
  if (!event.data) return;

  try {
    const payload = event.data.json();

    // Strip sensitive details, provide safe fallback
    const title = typeof payload.title === "string" ? payload.title.slice(0, 80) : "Spenza";
    const body = typeof payload.body === "string" ? payload.body.slice(0, 160) : "You have a new update.";
    const url = notificationUrl(payload.url);

    event.waitUntil(
      self.registration.showNotification(title, {
        body,
        icon: "/icons/icon-192x192.png?v=4",
        badge: "/icons/badge.png?v=4",
        data: { url: url.pathname + url.search },
        tag: "spenza-notification", // Deduplicates rapid identical notifications
      })
    );
  } catch (err) {
    console.error("Failed to parse push payload:", err);
  }
});

// 7. NOTIFICATION CLICK LISTENER
self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const urlToOpen = notificationUrl(event.notification.data?.url).href;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windowClients) => {
      // If a window is already open, focus and navigate it
      for (let client of windowClients) {
        if (client.url === urlToOpen && "focus" in client) {
          return client.focus();
        }
      }
      if (windowClients.length > 0 && "focus" in windowClients[0]) {
        windowClients[0].focus();
        return windowClients[0].navigate(urlToOpen);
      }
      // Otherwise, open a new window
      if (self.clients.openWindow) {
        return self.clients.openWindow(urlToOpen);
      }
    })
  );
});
