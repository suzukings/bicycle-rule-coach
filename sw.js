const scope = new URL(self.registration.scope);
const cachePrefix = `bicycle-rule-coach:${scope.pathname}:`;
const cacheName = `${cachePrefix}2026-12-18-local-056-v1`;

// Atomic application snapshot. Only bundled assets enter this cache.
const shellPaths = [
  'street-056.html','lesson-056.html','live.webmanifest','icons/traffic-192.png','icons/traffic-512.png',
  'runtime/engine-051.js','runtime/maps-051.js','runtime/media-051.js','runtime/voice-051.js',
  'runtime/weights0-051.js','runtime/weights1-051.js',
  'src/action-guide.mjs','src/clip-voice-ja.mjs','src/objects.mjs',
  'index.html',
  'live.html', 'live.css', 'safety.html', 'src/live-rules.mjs', 'src/live.mjs', 'src/clip-voice-en.mjs', 'src/clip-audio.mjs', 'src/simulator.mjs', 'src/software-map.mjs', 'training/maps/bicycle.jpg', 'training/maps/scooter.jpg', 'training/maps/wheelchair.jpg',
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
    const requests = snapshotUrls.map((url) => new Request(url.href, {cache:url.pathname.includes('/runtime/')?'force-cache':'reload'}));
    await cache.addAll(requests);
    await self.skipWaiting();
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
  if (snapshotUrl) event.respondWith(fromSnapshot(snapshotUrl));
  else if (extras.has(url.pathname)) event.respondWith(optional(url));
});

async function fromSnapshot(url){
  const cache=await caches.open(cacheName);
  return (await cache.match(url)) || Response.error();
}
self.addEventListener('message',event=>{
  if(event.data!=='offline-version'||!event.ports[0])return;
  event.waitUntil((async()=>{
    const cache=await caches.open(cacheName);
    const saved=new Set((await cache.keys()).map(r=>r.url));
    event.ports[0].postMessage(snapshotUrls.every(url=>saved.has(url.href))?'056':'incomplete');
  })());
});

// Cache the heavy lab on first use. Do not intercept HTTP range requests,
// blob: recordings, other websites or media preview streams.
const extras=new Set(['ride-056.html','vision-056.html','michi-model-056.js'].map(p=>new URL(p,scope).pathname));
async function optional(url){
 const c=await caches.open(cacheName);
 const key=new URL(url.pathname,scope).href;
 const saved=await c.match(key);
 if(saved)return saved;
 const res=await fetch(key);
 if(res.ok){try{await c.put(key,res.clone())}catch{}}
 return res;
}
