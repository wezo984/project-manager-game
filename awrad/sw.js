const CACHE = "awrad-v4";
const SHELL = ["./", "index.html", "manifest.webmanifest", "icon.svg"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  // لا نخزن طلبات المزامنة أبداً
  if (url.hostname === "api.github.com") return;

  const runtime =
    url.hostname === "api.alquran.cloud" ||
    url.hostname === "api.quran.com" ||
    url.hostname === "cdn.jsdelivr.net" ||
    url.hostname === "raw.githubusercontent.com";

  if (runtime) {
    // صفحات المصحف ونصوص السور: من الذاكرة أولاً ثم الشبكة، لتعمل دون اتصال بعد أول تحميل
    e.respondWith(
      caches.open(CACHE).then(async cache => {
        const hit = await cache.match(e.request);
        const network = fetch(e.request).then(res => {
          if (res.ok) cache.put(e.request, res.clone());
          return res;
        }).catch(() => hit);
        return hit || network;
      })
    );
    return;
  }

  if (url.origin === self.location.origin) {
    // واجهة التطبيق: الشبكة أولاً حتى تصل التحديثات، والذاكرة عند انقطاع الاتصال
    e.respondWith(
      fetch(e.request).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
        return res;
      }).catch(() => caches.match(e.request).then(hit => hit || caches.match("index.html")))
    );
  }
});
