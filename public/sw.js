const CACHE_NAME = "hoopknowledge-v14";
const STATIC_ASSETS = [
  "/",
  "/index.html",
  "/assets/css/style.css",
  "/assets/js/script.js",
  "/assets/js/site-shell.js",
  "/assets/js/game/catalog.js",
  "/assets/js/game/admin.js",
  "/assets/js/game/challenges.js",
  "/assets/js/game/history.js",
  "/assets/js/game/share.js",
  "/assets/js/game/presentation.js",
  "/assets/js/game/rankings.js",
  "/assets/js/game/sound.js",
  "/assets/js/game/time-attack.js",
  "/assets/js/i18n.js",
  "/assets/js/firebase-config.js",
  "/team-hub.html",
  "/assets/css/team-hub.css?v=easy-deck-v1",
  "/assets/js/team-hub.js",
  "/teams.html",
  "/assets/css/teams.css",
  "/assets/js/teams.js",
  "/data/teams.json",
  "/data/team-brand.json",
  "/assets/hoopknowledge-logo.webp",
  "/assets/icon-192.png",
  "/assets/icon-512.png",
  "/assets/maskable-192.png",
  "/assets/maskable-512.png"
];

const CDN_ASSETS = [
  "https://cdn.socket.io/4.7.5/socket.io.min.js",
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js",
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js",
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      try {
        await cache.addAll(STATIC_ASSETS);
      } catch (err) {
        console.warn("[SW] Some static assets failed to cache:", err);
      }
      await Promise.allSettled(
        CDN_ASSETS.map(async (url) => {
          try {
            const res = await fetch(url, { mode: "no-cors" });
            // Opaque responses (status 0) can't be validated, but we still
            // only cache them if the fetch itself succeeded (didn't throw).
            await cache.put(url, res);
          } catch (err) {
            console.warn("[SW] Failed to pre-cache CDN asset:", url, err);
          }
        })
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key.startsWith("hoopknowledge-") && key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    })
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== "GET") return;

  if (url.pathname.startsWith("/api/") || url.origin !== location.origin) {
    if (CDN_ASSETS.includes(request.url)) {
      event.respondWith(
        caches.match(request).then((cached) => cached || fetch(request).catch(() => cached))
      );
    }
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) {
        fetch(request).then((res) => {
          if (res.ok) caches.open(CACHE_NAME).then((c) => c.put(request, res));
        }).catch(() => {});
        return cached;
      }
      return fetch(request).then((res) => {
        if (res.ok) {
          const resClone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(request, resClone));
        }
        return res;
      }).catch(() => {
        if (request.mode === "navigate") {
          return caches.match("/index.html");
        }
        throw new Error("Offline and not cached");
      });
    })
  );
});

self.addEventListener("push", (event) => {
  if (!event.data) return;
  const data = event.data.json();
  self.registration.showNotification(data.title || "hoopknowledge", {
    body: data.body || "",
    icon: "/assets/icon-192.png",
    badge: "/assets/icon-192.png"
  });
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: "window" }).then((clientList) => {
      for (const client of clientList) {
        if (client.url === location.origin && "focus" in client) return client.focus();
      }
      return clients.openWindow("/");
    })
  );
});
