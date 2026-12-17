/* Service worker: lets the app open offline. Bump VERSION when you update pages. */
const VERSION = "english-practice-v10";
const FILES = [
  "./", "index.html", "style.css", "nav.js", "checker.js", "lab.js", "speak.js", "Pronunciation_Lab.html", "manifest.json",
  "Day_01_English_Speaking_Practice.html",
  "Day_02_English_Speaking_Practice.html",
  "Day_03_English_Speaking_Practice.html",
  "Day_04_English_Speaking_Practice.html",
  "icon-192.png", "icon-512.png"
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(VERSION).then((c) =>
      Promise.all(FILES.map((f) => c.add(f).catch(() => null)))
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || req.headers.has("range")) return;   // leave audio streaming alone
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok && new URL(req.url).origin === location.origin) {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((r) => r || caches.match("index.html")))
  );
});
