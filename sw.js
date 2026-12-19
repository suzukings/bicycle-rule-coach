const scope = new URL(self.registration.scope);
const cachePrefix = `bicycle-rule-coach:${scope.pathname}:`;
const cacheName = `${cachePrefix}2026-12-19-local-056-v24`;

// Atomic application snapshot. Only bundled assets enter this cache.
const shellPaths = [
  'device-check.html',
  'runtime/active21.m4a',
  'runtime/camera-check19.m4a',
  'runtime/camera19.mjs',
  'runtime/chart19.mjs',
  'runtime/check19-core.mjs',
  'runtime/check19-ui.mjs',
  'runtime/check19.css',
  'runtime/clips18.js',
  'runtime/entry19.js',
  'runtime/front-model18.js',
  'runtime/front18.js',
  'runtime/gate21.mjs',
  'runtime/junction18.js',
  'runtime/lessons23.js',
  'runtime/loop21.m4a',
  'runtime/movement19.js',
  'runtime/outer20.m4a',
  'runtime/outer20.mjs',
  'runtime/road-check19.m4a',
  'runtime/safety18.js',
  'runtime/samples18.js',
  'runtime/ten23.m4a',
  'runtime/thirty23.m4a',
  'runtime/verify191.mjs',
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

async function installPack(){
    const cache = await caches.open(cacheName);
    const requests = snapshotUrls.map((url) => new Request(url.href, {cache:'reload'}));
    try{
      const heavy=requests.filter(r=>r.url.includes('/runtime/'));
      await cache.addAll(requests.filter(r=>!heavy.includes(r)));
      for(let i=0;i<heavy.length;i+=2)await Promise.all(heavy.slice(i,i+2).map(r=>save(cache,r.url)));
    }catch(e){await caches.delete(cacheName);throw e}
}
self.addEventListener('install', event=>{event.waitUntil((async()=>{
 if(!await paused()){
   await installPack();
   if(await paused())await caches.delete(cacheName);
 }
 await self.skipWaiting();
})())});
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    const off=await paused();
    const stale = names.filter(name=>ours(name)&&(off||name!==cacheName));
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
    const saved=await caches.match(url,{cacheName});
    if(saved && saved.ok && !saved.redirected)return decode(saved);
  } catch {}
  // A missing or evicted entry must not block an online navigation.
  return fetch(request);
}
self.addEventListener('message',event=>{
  if(event.data!=='offline-version'||!event.ports[0])return;
  event.waitUntil((async()=>{
    if(await paused()){event.ports[0].postMessage('paused');return}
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
 try{const saved=await caches.match(key,{cacheName});if(saved)return decode(saved)}catch{}
 return fetch(key,{cache:'no-store'});
}
let queue=Promise.resolve();
self.addEventListener('message',event=>{
 const cmd=event.data,port=event.ports[0];
 if(!port||!['lab-status','lab-save','lab-remove'].includes(cmd))return;
 event.waitUntil(queue=queue.then(async()=>{
  if(await paused()){port.postMessage('paused');return}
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

// Empty, per-app switch. Keep the worker available to restore after removal.
const pauseName='mm-offline-disabled:'+scope.pathname;
const paused=()=>caches.has(pauseName);
const ours=name=>name.startsWith(cachePrefix)&&/^\d{4}-\d\d-\d\d-local-056-v\d+$/.test(name.slice(cachePrefix.length));
async function removePacks(){
 for(const n of await caches.keys())if(ours(n))await caches.delete(n);
}
async function usage(){
 let bytes=0,count=0;
 for(const name of await caches.keys()){
  if(!ours(name))continue;
  const c=await caches.open(name);
  for(const req of await c.keys()){
   const res=await c.match(req);
   if(!res)continue;
   count++;
   if(!res.body?.getReader){bytes+=(await res.blob()).size;continue}
   const reader=res.body.getReader();
   try{for(;;){const chunk=await reader.read();if(chunk.done)break;bytes+=chunk.value.byteLength}}
   finally{reader.releaseLock()}
  }
 }
 return {bytes,count,off:await paused()};
}
async function notifyTabs(source){
 for(const tab of await self.clients.matchAll({type:'window'}))
  if(tab.id!==source.id&&tab.url.startsWith(scope.href))tab.postMessage({type:'mm17-status',off:await paused()});
}
self.addEventListener('message',event=>{
 const port=event.ports[0],cmd=event.data;
 if(!port||!['mm17-size','mm17-remove','mm17-restore'].includes(cmd))return;
 if(!event.source?.url?.startsWith(scope.href)){port.postMessage({error:true});return}
 event.waitUntil(queue=queue.then(async()=>{
   if(cmd==='mm17-remove'){
     await caches.open(pauseName);
     await removePacks();
     await notifyTabs(event.source);
   }
   if(cmd==='mm17-restore'&&await paused()){
     try{await installPack();await caches.delete(pauseName)}
     catch(e){await removePacks();throw e}
     await notifyTabs(event.source);
   }
   port.postMessage(await usage());
 }).catch(()=>port.postMessage({error:true})));
});
