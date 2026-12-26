/*
  Offline support. You don't need to edit this file, even when the plan changes:
  with a connection the app always fetches the newest files, and the saved
  copy is only used when the phone is offline or the signal is very slow.
*/

// Unique to this app, so it never touches another app's offline cache.
const CACHE_PREFIX = "rainier-summit-log-";
const CACHE = CACHE_PREFIX + "v3";

const FILES = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./calendar.js",
  "./progress.js",
  "./plan.js",
  "./manifest.webmanifest",
  "./icons/icon-180.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(FILES.map((url) => new Request(url, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(
        names
          .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE)
          .map((name) => caches.delete(name))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || !request.url.startsWith(self.registration.scope)) return;

  const fromNetwork = fetch(request.url, { cache: "no-cache" }).then(async (response) => {
    if (response.ok) {
      const cache = await caches.open(CACHE);
      await cache.put(request, response.clone());
    }
    return response;
  });
  const saved = () => caches.open(CACHE).then((cache) => cache.match(request, { ignoreSearch: true }));
  const slow = new Promise((resolve) => setTimeout(resolve, 3000));

  // Newest copy if it arrives within 3 seconds, otherwise the saved one.
  event.respondWith(
    Promise.race([fromNetwork, slow])
      .then(async (response) => (response && response.ok ? response : (await saved()) || fromNetwork))
      .catch(async () => (await saved()) || Response.error())
  );
  event.waitUntil(fromNetwork.catch(() => {}));
});
