// 인터넷이 되면 항상 최신 파일을 받고, 안 되면 저장해 둔 파일로 실행한다
const C = 'asra-2', F = ['./', 'lib/three.min.js', 'lib/mqtt.min.js', 'js/net.js', 'js/world.js', 'js/forge.js', 'js/actors.js', 'js/game.js', 'manifest.webmanifest', 'icon-192.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(F))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('asra-') && n !== C).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const q = e.request; if (q.method !== 'GET' || !q.url.startsWith(self.registration.scope)) return;
  e.respondWith(fetch(q, { cache: 'no-cache' }).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(C).then(s => s.put(q, c))); } return r; }).catch(() => caches.match(q, { ignoreSearch: true }).then(r => r || Response.error())));
});
