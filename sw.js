// Offline cache so the installed app opens without a connection (online play still needs one).
const VERSION = 'pp-v77';
const ASSETS = ['./', 'index.html', 'style.css', 'main.js', 'park.js', 'people.js', 'bots.js', 'marker.js', 'net.js', 'audio.js', 'comic.js', 'fx.js', 'outfits.js', 'bursts.js', 'account.js', 'challenges.js', 'flag.js', 'grenade.js', 'pad.js', 'zone.js', 'rush.js', 'awards.js', 'practice.js', 'firebase-config.js', 'privacy.html', 'manifest.webmanifest',
  'vendor/three.module.js', 'vendor/three.core.js', 'vendor/BufferGeometryUtils.js', 'vendor/geometries/RoundedBoxGeometry.js', 'vendor/peerjs.min.js', 'vendor/qrcode.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-180.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // network first for fresh updates, cache fallback for offline
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
