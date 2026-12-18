const scope = new URL(self.registration.scope);
const cachePrefix = `bicycle-rule-coach:${scope.pathname}:`;
const cacheName = `${cachePrefix}2026-12-19-local-056-v16`;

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
    const requests = snapshotUrls.map((url) => new Request(url.href, {cache:'reload'}));
    try{
      const heavy=requests.filter(r=>r.url.includes('/runtime/'));
      await cache.addAll(requests.filter(r=>!heavy.includes(r)));
      for(let i=0;i<heavy.length;i+=2)await Promise.all(heavy.slice(i,i+2).map(r=>save(cache,r.url)));
    }catch(e){await caches.delete(cacheName);throw e}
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
  if (snapshotUrl) event.respondWith(fromSnapshot(snapshotUrl,request));
  else if (extras.includes(url.pathname)) event.respondWith(optional(url));
});

async function fromSnapshot(url,request){
  try {
    const saved=await (await caches.open(cacheName)).match(url);
    if(saved && saved.ok && !saved.redirected)return decode(saved);
  } catch {}
  // A missing or evicted entry must not block an online navigation.
  return fetch(request);
}
self.addEventListener('message',event=>{
  if(event.data!=='offline-version'||!event.ports[0])return;
  event.waitUntil((async()=>{
    const cache=await caches.open(cacheName);
    const saved=new Set((await cache.keys()).map(r=>r.url));
    event.ports[0].postMessage(snapshotUrls.every(url=>saved.has(url.href))?'056':'incomplete');
  })());
});

const extras=['ride-056.html','vision-056.html','michi-model-056.js'].map(p=>new URL(p,scope).pathname);
async function save(c,key){
 const res=await fetch(key,{cache:'no-store'});
 if(!res.ok||res.redirected)throw Error('unavailable');
 if(typeof CompressionStream==='function'&&typeof DecompressionStream==='function'&&res.body&&(/\/runtime\/.*\.js$/.test(key)||extras.includes(new URL(key).pathname))){
  const headers=new Headers(res.headers);
  for(const k of ['content-length','content-encoding','transfer-encoding'])headers.delete(k);
  headers.set('x-mm-storage','gzip');
  await c.put(key,new Response(res.body.pipeThrough(new CompressionStream('gzip')),{headers}));
 }else await c.put(key,res);
}
function decode(res){
 if(res.headers.get('x-mm-storage')!=='gzip')return res;
 const headers=new Headers(res.headers);headers.delete('x-mm-storage');headers.delete('content-length');
 return new Response(res.body.pipeThrough(new DecompressionStream('gzip')),{headers});
}
async function optional(url){
 const key=new URL(url.pathname,scope).href;
 try{const saved=await (await caches.open(cacheName)).match(key);if(saved)return decode(saved)}catch{}
 return fetch(key,{cache:'no-store'});
}
let queue=Promise.resolve();
self.addEventListener('message',event=>{
 const cmd=event.data,port=event.ports[0];
 if(!port||!['lab-status','lab-save','lab-remove'].includes(cmd))return;
 event.waitUntil(queue=queue.then(async()=>{
  const c=await caches.open(cacheName);
  const keys=extras.map(p=>new URL(p,scope).href);
  if(cmd==='lab-remove')await Promise.all(keys.map(k=>c.delete(k)));
  if(cmd==='lab-save'){
    try{for(const key of keys)if(!(await c.keys(key)).length)await save(c,key)}
    catch(e){await Promise.all(keys.map(k=>c.delete(k)));throw e}
  }
  const names=new Set((await c.keys()).map(r=>r.url));
  port.postMessage(keys.every(k=>names.has(k))?'saved':'empty');
 }).catch(()=>port.postMessage('error')));
});
