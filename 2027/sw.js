// Refresh the site shell independently of local records and drafts.
const CACHE = 'jian-growth-shell-v24-1';
const root = new URL('./', self.location.href);
const index = new URL('index.html', root).href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const response = await fetch(index, {cache:'no-store'});
    if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) {
      throw new Error('Unable to refresh calendar shell');
    }
    await cache.put(index, response);
    await Promise.all(['manifest.webmanifest','icon.svg'].map(path =>
      cache.add(new Request(new URL(path,root), {cache:'reload'})).catch(()=>{})
    ));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await self.clients.claim();
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('jian-growth-shell-') && k !== CACHE).map(k => caches.delete(k)));
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== root.origin || !url.pathname.startsWith(root.pathname)) return;
  if (req.mode !== 'navigate') {
    event.respondWith(fetch(req).catch(()=>caches.match(req)));
    return;
  }
  if (url.pathname !== root.pathname && url.pathname !== root.pathname+'index.html') return;
  event.respondWith((async () => {
    try {
      const response = await fetch(req, {cache:'no-store'});
      if (response.ok && response.headers.get('content-type')?.includes('text/html')) {
        try {
          const cache = await caches.open(CACHE);
          await cache.put(index, response.clone());
        } catch (_) { /* A full cache must not block a fresh page. */ }
      }
      return response;
    } catch (error) {
      const cached = await caches.match(index,{cacheName:CACHE});
      if (cached) return cached;
      throw error;
    }
  })());
});
