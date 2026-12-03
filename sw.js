// Geldoverzicht service worker: app offline beschikbaar + afschriften ontvangen via Delen
const VERSION = 'v65a983eea4';
const APP = 'app-' + VERSION;
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(APP).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('app-') && k !== APP).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  // Gedeeld afschrift (Android: Delen → Geldoverzicht)
  if (e.request.method === 'POST' && url.pathname.endsWith('/share-target')) {
    e.respondWith((async () => {
      const form = await e.request.formData();
      const c = await caches.open('gedeeld');
      let i = 0;
      for (const f of form.getAll('pdf')) {
        if (!f || typeof f === 'string') continue;
        await c.put(new Request('./gedeeld/' + Date.now() + '-' + (i++)), new Response(f, { headers: { 'content-type': 'application/pdf', 'x-name': encodeURIComponent(f.name || 'afschrift.pdf') } }));
      }
      return Response.redirect('./?shared=1#home', 303);
    })());
    return;
  }
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return; // o.a. CoinGecko: gewoon netwerk
  // Eerst uit de cache (snel en offline), op de achtergrond bijwerken
  e.respondWith((async () => {
    const c = await caches.open(APP);
    const key = e.request.mode === 'navigate' ? './index.html' : e.request;
    const hit = await c.match(key, { ignoreSearch: true });
    const net = fetch(e.request).then(r => { if (r.ok && r.type === 'basic') c.put(key, r.clone()); return r; }).catch(() => null);
    return hit || (await net) || new Response('Offline', { status: 503 });
  })());
});
