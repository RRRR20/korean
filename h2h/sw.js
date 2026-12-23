const ID = 'h2h', V = 'f31a0f92fd', C = `hk-shell-${ID}-${V}`;
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(['./', 'app.css?v=' + V, 'app.js?v=' + V, 'mascots/m1.webp', ...['k0', 'k1', 'z0'].map(n => `fonts/${n}.woff2?v=${V}`)])).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith(`hk-shell-${ID}-`) && n !== C).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/audio/')) return;
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put('./', k)); } return r; }).catch(() => caches.open(C).then(c => c.match('./'))));
    return;
  }
  e.respondWith(caches.open(C).then(c => c.match(e.request).then(h => h || fetch(e.request).then(r => { if (r.ok && r.status === 200) c.put(e.request, r.clone()); return r; }))));
});
