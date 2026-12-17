const scope = new URL(self.registration.scope);
const cachePrefix = `bicycle-rule-coach:${scope.pathname}:`;
const cacheName = `${cachePrefix}2026-12-18-map-050`;

// One complete version for offline study. Camera media and the optional
// detection model are outside this snapshot.
const shellPaths = [
  'index.html',
  'live.html', 'live.css', 'safety.html', 'src/live-rules.mjs', 'src/live.mjs', 'src/clip-voice-en.mjs', 'src/clip-audio.mjs', 'src/simulator.mjs', 'training/maps/bicycle.jpg', 'training/maps/scooter.jpg', 'training/maps/wheelchair.jpg',
  'en.html',
  'privacy.html',
  'ride-footage.html',
  'training/index.html',
  'training/training.css',
  'training/player.mjs',
  'training/frame.mjs',
  'training/poster.jpg',
  'training/cues.json',
  'style.css',
  'evidence.css',
  'manifest.webmanifest',
  'icons/app-icon.svg',
  'src/app.mjs',
  'src/capture.mjs',
  'src/clip-compression.mjs',
  'src/demo-use-cases.mjs',
  'src/detection-demo.mjs',
  'src/encounters.mjs',
  'src/english-evidence.mjs',
  'src/english-lessons.mjs',
  'src/evidence-ui.mjs',
  'src/mobility-rules.mjs',
  'src/recording-light.mjs',
  'src/ride-demo.mjs',
  'src/ride-guidance.mjs',
  'src/ride-path.mjs',
  'src/ride-photo-sidewalk.mjs',
  'src/ride-detection.mjs',
  'src/ride-photo-bicycle.mjs',
  'src/ride-photo-scooter.mjs',
  'src/ride-photo-wheelchair.mjs',
  'src/ride-sample-1.mjs',
  'src/ride-sample-2.mjs',
  'src/ride-sample-3.mjs',
  'src/ride-scene.mjs',
  'src/ride-video.mjs',
  'src/road-evidence.mjs',
  'src/scene.mjs',
  'src/scenarios.mjs',
  'src/signal-review-adapter.mjs',
  'src/speech-text.mjs',
  'src/vision.mjs',
];

const snapshotUrls = shellPaths.map((path) => new URL(path, scope));
const routes = new Map(snapshotUrls.map((url) => [url.pathname, url.href]));
routes.set(scope.pathname, new URL('index.html', scope).href);
routes.set(new URL('training/', scope).pathname, new URL('training/index.html', scope).href);

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    const requests = snapshotUrls.map((url) => new Request(url.href, { cache: 'reload' }));
    await cache.addAll(requests);
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    const stale = names.filter((name) => name.startsWith(cachePrefix) && name !== cacheName);
    await Promise.all(stale.map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== scope.origin || request.headers.has('Range')) return;
  const snapshotUrl = routes.get(url.pathname);
  if (snapshotUrl) event.respondWith(networkFirst(request, snapshotUrl));
});

async function networkFirst(request, snapshotUrl) {
  let response;
  try {
    response = await fetch(request, { cache: 'no-cache' });
    if (response.status < 500) return response;
  } catch {
    // A connection failure can fall back to the complete offline snapshot.
  }

  const cache = await caches.open(cacheName);
  return (await cache.match(snapshotUrl)) ?? response ?? Response.error();
}
