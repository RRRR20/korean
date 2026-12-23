const ID = 'h2h', V = '24a85b952f', C = `hk-shell-${ID}-${V}`, F = `hk-font-${ID}`, FL = ["fonts/k0.woff2?v=f4253830","fonts/k1.woff2?v=2472dbc5","fonts/z0.woff2?v=78cc6bde","fonts/k2.woff2?v=de608b52","fonts/k3.woff2?v=e127b400","fonts/z1.woff2?v=45ada2f9","fonts/t0.woff2?v=b1bbb738"];
self.addEventListener('install', e => e.waitUntil(Promise.all([
  caches.open(C).then(c => c.addAll([new Request('./', {cache: 'reload'}), 'app.css?v=' + V, 'app.js?v=' + V, 'mascots/m1.webp'])),
  caches.open(F).then(c => Promise.all(FL.slice(0, 3).map(u => c.match(u).then(h => h || c.add(u))))),
  caches.open(C).then(c => c.addAll(["mascots/m1.webp","mascots/m1s.webp","mascots/m2.webp","mascots/m2s.webp","mascots/m3.webp","mascots/m3s.webp","mascots/m4.webp","mascots/m4s.webp","mascots/m5.webp","mascots/m5s.webp","mascots/m6.webp","mascots/m6s.webp","mascots/m7.webp","mascots/m7s.webp","mascots/m8.webp","mascots/m8s.webp"])).catch(() => {})
]).then(() => self.skipWaiting())));

const move = async n => {
  const o = await caches.open(n), c = await caches.open(C);
  for (const r of await o.keys()) if (r.url.includes('?v=' + V) && !(await c.match(r))) { const x = await o.match(r); if (x) await c.put(r, x); }
  await caches.delete(n);
};
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith(`hk-shell-${ID}-`) && n !== C).map(move))).then(() => caches.open(F)).then(c => c.keys().then(k => Promise.all(k.filter(r => !FL.some(u => r.url.endsWith(u))).map(r => c.delete(r))))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/audio/')) return;
  if (e.request.mode === 'navigate') {

    const net = fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(C).then(c => c.put('./', k))); } return r; });
    e.respondWith(caches.open(C).then(c => c.match('./')).then(h => h ? Promise.race([net, new Promise(r => setTimeout(() => r(h), 2500))]).catch(() => h) : net));
    e.waitUntil(net.catch(() => {}));
    return;
  }
  e.respondWith(caches.open(u.pathname.includes('/fonts/') ? F : C).then(c => c.match(e.request).then(h => h || fetch(e.request).then(r => { if (r.ok && r.status === 200) c.put(e.request, r.clone()); return r; }))));
});
