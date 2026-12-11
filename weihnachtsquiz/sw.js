/* Offline-Speicher für die Weihnachtsfeier-Präsentation */
const CACHE = 'jwf2026-v1';
const PRE = [
  './', 'index.html', 'logo.png', 'logo-weiss-v2.png', 'kerze.jpg',
  'img/wer-2-k7q.jpg', 'img/app-shop.jpg', 'audio/u9-markus.m4a', 'u11.mp4',
  'https://cdn.jsdelivr.net/npm/@fontsource/barlow-condensed@5/600.css',
  'https://cdn.jsdelivr.net/npm/@fontsource/barlow-condensed@5/800.css',
  'https://cdn.jsdelivr.net/npm/@fontsource/barlow@5/400.css',
  'https://cdn.jsdelivr.net/npm/@fontsource/barlow@5/600.css',
  'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js'
];

self.addEventListener('install', e => {
  self.skipWaiting();
  // einzeln laden: ein fehlender Eintrag bricht nicht alles ab
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(PRE.map(u => c.add(new Request(u, {cache: 'reload'})).catch(() => {})))));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const isApi = url => /neon\.tech|\/api\//.test(url);
const isPage = req => req.mode === 'navigate' || /\/(index\.html)?$/.test(new URL(req.url).pathname);

async function rangeResponse(req, res){
  const range = req.headers.get('range');
  if (!range || !res) return res;
  const blob = await res.blob();
  const m = /bytes=(\d*)-(\d*)/.exec(range) || [];
  const size = blob.size;
  const start = m[1] ? parseInt(m[1], 10) : 0;
  const end = m[2] ? Math.min(parseInt(m[2], 10), size - 1) : size - 1;
  return new Response(blob.slice(start, end + 1), { status: 206, headers: {
    'Content-Type': res.headers.get('Content-Type') || 'application/octet-stream',
    'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes' } });
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || isApi(req.url)) return; // Live-Daten immer direkt
  const url = new URL(req.url);
  const key = url.origin + url.pathname; // ohne ?-Parameter
  if (isPage(req)){
    // Seite: zuerst Internet (für Updates), sonst gespeicherte Version
    e.respondWith(fetch(req).then(r => { if (r.ok){ const c = r.clone(); caches.open(CACHE).then(ca => ca.put('index.html', c)); } return r; })
      .catch(() => caches.match('index.html')));
    return;
  }
  e.respondWith((async () => {
    const ca = await caches.open(CACHE);
    const hit = await ca.match(key, {ignoreSearch: true});
    if (hit) return req.headers.get('range') ? rangeResponse(req, hit) : hit;
    try {
      const r = await fetch(req);
      if (r.ok && r.status === 200 && !req.headers.get('range')) ca.put(key, r.clone());
      return r;
    } catch (err) {
      return new Response('', {status: 504});
    }
  })());
});
