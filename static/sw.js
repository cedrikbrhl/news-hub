// News Hub: zeigt ohne Netz den letzten Stand (Cedrik, 20.12.2026). Immer zuerst frisch aus dem Netz;
// nur wenn das scheitert oder länger als 4 Sekunden dauert, kommt der gespeicherte Stand.
// Artikel und Bilder anderer Seiten bleiben unberührt.
const CACHE = 'news-hub-v1';
const WAIT_MS = 4000;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(fresh(req));
});

async function fresh(req) {
  const cache = await caches.open(CACHE);
  const kept = () => cache.match(req, { ignoreSearch: true });
  const net = fetch(req).then((res) => {
    if (res.ok) cache.put(req, res.clone());
    return res;
  });
  const slow = new Promise((ok) => setTimeout(ok, WAIT_MS)).then(async () => (await kept()) || net);
  try {
    return await Promise.race([net, slow]);
  } catch (err) {
    return (await kept()) || Response.error();
  }
}
