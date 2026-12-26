// Offline support: use the newest version when online, the saved copy when offline or slow.
const CACHE = 'jsr-v14';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => {
  // 'reload' skips the browser's own cache, so an old copy is never saved as the new one
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const old = (await caches.keys()).filter(k => k.startsWith('jsr-') && k !== CACHE);
    await Promise.all(old.map(k => caches.delete(k)));
    await self.clients.claim();
    // replacing an older version: refresh the open app so the update shows at once
    if (old.length) for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {});
  })());
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const page = e.request.mode === 'navigate';
  const net = fetch(page ? new Request(e.request.url, { cache: 'no-cache' }) : e.request).then(async r => {
    if (r.ok) { const copy = r.clone(); await (await caches.open(CACHE)).put(e.request, copy); }
    return r;
  });
  e.waitUntil(net.catch(() => {}));
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(e.request, { ignoreSearch: true }) || (page && await c.match('./index.html'));
    if (!hit) return net;
    if (!page) return hit;
    const slow = new Promise(r => setTimeout(() => r(hit), 2500));
    return Promise.race([net.then(r => r.ok ? r : hit).catch(() => hit), slow]);
  })());
});
