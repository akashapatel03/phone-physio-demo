// Two jobs. 1: adds the two headers that let the hearing model use shared memory; a plain web host cannot send them.
// 2: keeps the page itself, so that it opens without a network. The voice files are kept by the page (src/voice/store.ts).
const BOX = 'page-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
const isolate = (r) => {
  if (!r || r.status === 0 || r.type === 'opaque') return r;
  const h = new Headers(r.headers); h.set('Cross-Origin-Opener-Policy', 'same-origin'); h.set('Cross-Origin-Embedder-Policy', 'require-corp'); h.set('Cross-Origin-Resource-Policy', 'same-origin');
  return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
};
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || e.request.headers.has('range')) return;
  const voice = /\/(models|voice)\//.test(u.pathname);
  e.respondWith((async () => {
    if (voice) { const kept = await caches.match(e.request.url, { cacheName: 'voice-files-1' }); return isolate(kept ?? (await fetch(e.request))); }
    const box = await caches.open(BOX);
    const page = e.request.mode === 'navigate';
    const kept = await box.match(e.request, { ignoreSearch: page });
    // Files with a hash in the name never change. Everything else: the network first, what is kept if there is none.
    if (kept && !page && /\/(assets|runtime)\//.test(u.pathname)) return isolate(kept);
    try { const r = await fetch(e.request); if (r.ok) await box.put(e.request, r.clone()); return isolate(r); } catch (err) { if (kept) return isolate(kept); throw err; }
  })());
});
