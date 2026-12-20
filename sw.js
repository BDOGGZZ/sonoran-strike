// Offline cache so the installed app works without a connection.
const VERSION = 'ss-v8';
const ASSETS = ['./', 'index.html', 'style.css', 'game.js', 'world.js', 'entities.js', 'fx.js', 'audio.js', 'neighborhood.js', 'paradise.js', 'weapons.js', 'manifest.webmanifest',
  'vendor/three.module.js', 'vendor/three.core.js', 'vendor/Sky.js', 'vendor/BufferGeometryUtils.js', 'vendor/geometries/RoundedBoxGeometry.js', 'vendor/postprocessing/EffectComposer.js', 'vendor/postprocessing/MaskPass.js', 'vendor/postprocessing/Pass.js', 'vendor/postprocessing/RenderPass.js', 'vendor/postprocessing/ShaderPass.js', 'vendor/postprocessing/OutputPass.js', 'vendor/postprocessing/SMAAPass.js', 'vendor/shaders/CopyShader.js', 'vendor/shaders/OutputShader.js', 'vendor/shaders/SMAAShader.js', 'vendor/postprocessing/GTAOPass.js', 'vendor/shaders/GTAOShader.js', 'vendor/shaders/PoissonDenoiseShader.js', 'vendor/math/SimplexNoise.js',
  'maps/maps.json', 'maps/home.bin', 'maps/home_osm.json', 'maps/sedona.bin', 'maps/grandcanyon.bin', 'maps/phoenix.bin', 'maps/monument.bin',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-180.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  // network first for fresh updates, cache fallback for offline
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
