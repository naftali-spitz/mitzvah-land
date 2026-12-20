// Mitzvah Land service worker: lets the installed game open and play with no internet.
// The version changes with each build (see vite.config.ts), so a new build replaces the old cache.
const VERSION = new URL(self.location.href).searchParams.get('v') || 'dev';
const CACHE = `mitzvah-land-${VERSION}`;
const SHELL = [
  './', './index.html', './manifest.webmanifest', './favicon.svg', './setup-landscape.svg',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png',
  './sfx/build-house.mp3', './sfx/card-draw.mp3', './sfx/card-reveal.mp3',
  './sfx/dice-roll.mp3', './sfx/piece-land.mp3', './sfx/piece-move.mp3',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(SHELL);
    // Also cache the built scripts and styles that index.html points to.
    const html = await (await fetch('./index.html', { cache: 'no-store' })).text();
    const assets = [...html.matchAll(/(?:src|href)="([^"]*\/assets\/[^"]+)"/g)].map((m) => m[1]);
    await cache.addAll(assets);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    // Pages: try the network for the newest version, fall back to the cached game.
    event.respondWith(fetch(request).catch(async () => (await caches.match('./index.html', { ignoreVary: true })) || Response.error()));
    return;
  }
  // Everything else: cached copy first, and keep a copy of anything new.
  event.respondWith((async () => {
    const cached = await caches.match(request, { ignoreVary: true });
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok) (await caches.open(CACHE)).put(request, response.clone());
    return response;
  })());
});
