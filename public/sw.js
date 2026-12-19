// Offline reading. Registered only in a secure context (localhost or an HTTPS host);
// on plain http (e.g. the phone link 192.168.x.x) browsers don't allow service workers, so it does nothing there.
// Pages: network first, the last copy you read when offline. Build files and fonts: cache first (their names change per build).
const V = 'upsc-v1';
const PAGES = V + '-pages', STATIC = V + '-static';
const OFFLINE_HTML = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline</title><body style="font:16px/1.6 system-ui;padding:2rem;max-width:36rem;margin:auto;color:#1f3038;background:#f7f9fa"><h1>You are offline</h1><p>This page hasn\'t been opened on this device yet, so there is no saved copy. Chapters you have already read open without a connection.</p><p><a href="/">Back to the dashboard</a></p>';

self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => !k.startsWith(V)).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || u.pathname.startsWith('/__update')) return;
  if (u.pathname.startsWith('/_next/static/') || u.pathname.startsWith('/fonts/') || /\.(woff2?|png|jpg|svg|ico)$/.test(u.pathname)) {
    e.respondWith(caches.open(STATIC).then(c => c.match(r).then(hit => hit || fetch(r).then(res => { if (res.ok) c.put(r, res.clone()); return res; }))));
    return;
  }
  if (r.mode === 'navigate' || (r.headers.get('accept') || '').includes('text/html') || r.headers.get('rsc')) {
    e.respondWith(fetch(r).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(PAGES).then(c => c.put(r, copy)); }
      return res;
    }).catch(() => caches.open(PAGES).then(c => c.match(r, { ignoreVary: true })).then(hit => hit || (r.mode === 'navigate' ? new Response(OFFLINE_HTML, { headers: { 'content-type': 'text/html; charset=utf-8' } }) : Response.error()))));
  }
});
