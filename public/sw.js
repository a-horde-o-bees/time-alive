// Offline support. Opening the app asks the network first, so a new deploy shows on the very next
// launch; the saved copy answers only when the network fails or is slow. Everything else (fonts,
// icons) is answered from the saved copy and refreshed in the background.
const CACHE = 'time-alive-v4';
// './' only, not './index.html': hosts like Cloudflare redirect index.html to /,
// and a redirected response can't be used to answer a page navigation.
const SHELL = ['./', './manifest.webmanifest', './privacy', './fonts/roboto.woff2', './icons/icon-192.png', './icons/icon-512.png', './icons/icon.svg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// How long opening the app waits for the network before showing the saved copy instead
const PATIENCE = 3000;

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Opening the app itself is always saved under one key; other pages (the privacy policy) keep their own entry
  const isApp = req.mode === 'navigate' && /\/(index\.html)?$/.test(url.pathname);
  const key = isApp ? './' : req;
  const opened = caches.open(CACHE);
  const cachedP = opened.then(cache => cache.match(key));
  const fresh = fetch(req).then(async res => {
    if (res && !res.redirected && (res.ok || res.type === 'opaque')) await (await opened).put(key, res.clone());
    return res;
  });
  // The saved copy is brought up to date even when it was not the network's answer that was shown
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith((async () => {
    const cached = await cachedP;
    if (!cached) return fresh;
    if (!isApp) return cached;
    const late = new Promise(done => setTimeout(done, PATIENCE, cached));
    return Promise.race([fresh.catch(() => cached), late]);
  })());
});
