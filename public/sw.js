// Offline support: the app shell is cached on install and served cache-first,
// refreshed in the background so the next launch picks up a new deploy.
const CACHE = 'time-alive-v3';
// './' only, not './index.html': hosts like Cloudflare redirect index.html to /,
// and a redirected response can't be used to answer a page navigation.
const SHELL = ['./', './manifest.webmanifest', './privacy', './fonts/bricolage-grotesque-latin.woff2', './icons/icon-192.png', './icons/icon-512.png', './icons/icon.svg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  e.respondWith(caches.open(CACHE).then(async cache => {
    // Opening the app itself always answers from the cached shell; other pages (the privacy policy) keep their own entry
    const isApp = req.mode === 'navigate' && /\/(index\.html)?$/.test(url.pathname);
    const key = isApp ? './' : req;
    const cached = await cache.match(key);
    const fresh = fetch(req).then(res => {
      if (res && !res.redirected && (res.ok || res.type === 'opaque')) cache.put(key, res.clone());
      return res;
    }).catch(() => cached);
    return cached || fresh;
  }));
});
