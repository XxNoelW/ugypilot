/* ÜgyPilot app shell. API calls stay on the network; they are a different origin. */
const CACHE = "ugypilot-shell-v1";
const SHELL = [
  "./",
  "./index.html",
  "./landing.html",
  "./tokens.css",
  "./components.css",
  "./app.js",
  "./config.js",
  "./strings.js",
  "./manifest.webmanifest",
  "./icon.svg",
  "./fonts/manrope-var.woff2",
  "./fonts/newsreader-var.woff2",
  "./fonts/newsreader-italic-var.woff2"
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(SHELL.map((url) => cache.add(url).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response.ok && (url.pathname.endsWith(".css") || url.pathname.endsWith(".js") || url.pathname.endsWith(".woff2") || url.pathname.endsWith(".html") || url.pathname.endsWith("/"))) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() => caches.match(event.request).then((hit) => hit || caches.match("./index.html")))
  );
});
