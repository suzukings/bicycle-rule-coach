// SPDX-License-Identifier: MIT
// Owner-initiated, watermarked stationary samples, with a bounded rolling test. No export or upload of media.
import {check,guard,problem,wait,scratch,quality,mp4Info,webmInfo} from './check19-core.mjs';
import {monitor} from './camera19.mjs?v=21';
import {verify} from './verify191.mjs?v=23';

const lengthMs=30000, maxBytes=48_000_000;
const close=stream=>stream?.getTracks().forEach(t=>t.stop());
const ensure=(valid,key)=>{if(!valid)throw problem(key)};
export function capable(data){
 const f=data?.info;
 if(!f?.secure||!f.camera||!f.audio||!f.canvas||!f.record||!globalThis.crypto?.subtle||
    !globalThis.Worker||!globalThis.WebAssembly)return 'noapi';
 if(!f.storage||data.space!==null&&data.space<64000000)return 'storage';
 return '';
}
export async function announce(signal,rolling=false,repeat=false,prior=null,minutes=3){
 check(signal);
 const a=prior||new Audio(new URL(rolling?(minutes===30?'./thirty23.m4a':minutes===10?'./ten23.m4a':'./loop21.m4a'):'./outer20.m4a',import.meta.url).href);
 if(repeat){a.src=new URL('./active21.m4a',import.meta.url).href;a.load()}
 a.disableRemotePlayback=true;
 try{
  const end=new Promise((ok,bad)=>{a.onended=ok;a.onerror=a.onabort=()=>bad(problem('permission'))});
  await guard(Promise.all([end,a.play()]),16000,signal,'permission');
  check(signal);
  ensure(!a.muted&&a.volume>=.3&&a.currentTime>=(repeat?2:7)&&!a.webkitCurrentPlaybackTargetIsWireless,'permission');
  return a;
 }catch{check(signal);throw problem('permission')}
 finally{a.onended=a.onerror=a.onabort=null;a.pause();a.removeAttribute('src');a.load()}
}
let modelFiles;
async function loadReader(signal){
 function script(path){
  return new Promise((ok,bad)=>{
   const el=document.createElement('script');
   el.onload=ok;el.onerror=()=>bad(problem('model'));
   el.src=new URL(path,import.meta.url).href;document.head.append(el);
  });
 }
 if(!modelFiles)modelFiles=Promise.all([script('engine-051.js'),script('front18.js?v=19')])
    .catch(e=>{modelFiles=null;throw e});
 await guard(modelFiles,36000,signal,'model');check(signal);
 try{return await guard(globalThis.MMFront18.faceReader(signal),30000,signal,'model')}
 catch{check(signal);throw problem('model')}
}
// The storage test uses a non-exportable, single-run key that is never written to storage.
// Only encrypted data can survive a forced close; the old scratch sweeper removes stale entries.
// A live cut only seals and writes. Never seek through, decode or count the
// preceding file while the next 1080p input is active. The keys live only here.
export async function sealClip(db,blob,signal,part){
 const api=crypto.subtle;
 const run=p=>guard(p,8500,signal,'storage');
 let plain;
 try{
  check(signal);
  const key=await run(api.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']));
  const alg={name:'AES-GCM',iv:crypto.getRandomValues(new Uint8Array(12))};
  plain=new Uint8Array(await run(blob.arrayBuffer()));
  const encrypted=await run(api.encrypt(alg,key,plain));
  plain.fill(0);plain=null;check(signal);
  const copy=await db.write(part,new Blob([encrypted],{type:'application/octet-stream'}));
  check(signal);ensure(copy?.size===encrypted.byteLength,'storage');
  return {key,alg,type:blob.type,size:blob.size,copy};
 }catch{check(signal);throw problem('storage')}
 finally{plain?.fill(0)}
}
export async function openClip(entry,signal){
 const run=p=>guard(p,8500,signal,'storage');
 let clear;
 try{
  check(signal);
  const {copy,key,alg,size,type}=entry;
  const bytes=await run(copy.arrayBuffer());
  clear=new Uint8Array(await run(crypto.subtle.decrypt(alg,key,bytes)));
  check(signal);ensure(clear.byteLength===size,'storage');
  return new Blob([clear],{type});
 }catch{check(signal);throw problem('storage')}
 finally{clear?.fill(0)}
}
export async function roundTrip(db,blob,signal,part=1){
 const entry=await sealClip(db,blob,signal,part);
 return openClip(entry,signal);
}
export function printStrip(g,w,h,ms,part=7,long=false){
 if(long&&(!Number.isInteger(part)||part<1||part>60))throw problem('size');
 // Keep 360 px at the right edge. The long format has 6 clip and 9 time bits.
 const timing=part*512+Math.floor(ms/100);
 const bits=long?15:12,cell=360/bits;
 g.fillStyle='#102722';g.fillRect(0,h-36,w,36);
 g.font='bold 20px monospace';g.fillStyle='#fff';g.textBaseline='middle';
 const label='MichiMimi '+(!long&&part===7?'TEST':'REC '+part)+'  '+(ms/1000).toFixed(1)+' s';
 g.fillText(label,12,h-17,w-384);
 for(let i=0;i<bits;i++){
  g.fillStyle=timing&(1<<i)?'#fff':'#000';
  g.fillRect(w-360+i*cell,h-24,cell,24);
 }
}
function cameraOK(track,video){
 ensure(track.readyState==='live'&&track.enabled&&!track.muted&&!video.paused,'ended');
 ensure(track.getSettings().facingMode==='environment','wrongCamera');
 ensure(!video.webkitCurrentPlaybackTargetIsWireless&&!document.pictureInPictureElement,'interrupted');
}
async function camera(video,signal,accept){
 let abandoned=false;
 const pending=navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{exact:'environment'},
  width:{ideal:1920},height:{ideal:1080},frameRate:{ideal:30,max:30}}});
 pending.then(s=>{if(signal.aborted||abandoned)close(s)},()=>{});
 let stream;
 try{stream=await guard(pending,40000,signal)}
 catch(e){abandoned=true;pending.then(close,()=>{});throw e}
 accept(stream);check(signal);
 const [t]=stream.getVideoTracks();
 ensure(stream.getTracks().length===1&&t?.getSettings?.().facingMode==='environment','wrongCamera');
 video.muted=true;video.playsInline=true;video.disablePictureInPicture=true;video.disableRemotePlayback=true;
 video.srcObject=stream;
 await guard(video.play(),6200,signal,'stalled');check(signal);
 cameraOK(t,video);
 return t;
}
// The last check of one segment can still be awaiting its worker when the
// next one starts. Share that check across the cut; never submit concurrent jobs.
const pendingChecks=new WeakMap();
function privacy(reader,video,signal){
 const current=pendingChecks.get(reader);
 if(current)return current;
 const job=readScene(reader,video,signal).finally(()=>pendingChecks.delete(reader));
 pendingChecks.set(reader,job);
 return job;
}
async function readScene(reader,video,signal){
 check(signal);
 let state;
 try{state=await guard(reader.read(video),1500,signal,'model')}catch{check(signal);throw problem('model')}
 check(signal);
 // No identity or face data is included in the report.
 if(state==='unknown')throw problem('unclear');
 if(state!=='absent')throw problem('blocked');
}
function poll(x,now){
 cameraOK(x.track,x.video);
 const error=x.poll(now);
 if(error)throw problem(error==='dark'?'lowLight':'stalled');
}
export function dimensions(w,h){
 const scale=Math.min(1,1920/Math.max(w,h),1080/Math.min(w,h));
 const W=2*Math.floor(w*scale/2),H=2*Math.floor(h*scale/2);
 ensure(Number.isFinite(W)&&Number.isFinite(H)&&Math.min(W,H)>=720&&Math.max(W,H)>=1280,'size');
 return [W,H];
}
async function warmup(x,reader,signal,tick){
 const start=performance.now();let checked=0,next=0;
 monitor(x,start);
 do{
  check(signal);
  const t=performance.now(),ms=t-start;
  poll(x,t);tick('warm',1,Math.min(ms,3000));
  if(t>=next){await privacy(reader,x.video,signal);next=performance.now()+340;checked++}
  if(ms>=3000&&checked>=4&&x.count>=6)break;
  ensure(ms<6500,'stalled');await wait(85,signal);
 }while(true);
}
function recorderFor(stream,types,rate){
 for(const [,mime] of types){
  try{
   const rec=new MediaRecorder(stream,{videoBitsPerSecond:rate,...(mime?{mimeType:mime}:{})});
   if(rec.state==='inactive')return rec;
  }catch{}
 }
 throw problem('encoder');
}

async function encode(x,reader,types,signal,tick,r,part=7,onCut=null,long=false){
 const v=x.video,sourceWidth=v.videoWidth,sourceHeight=v.videoHeight;
 const [w,h]=dimensions(sourceWidth,sourceHeight);
 // Keep the same canvas and output track alive across cuts. Each clip still
 // has its own recorder and container. Reallocating a 2 MP canvas and track
 // during the cut can block the first paint of the next clip.
 const shared=long||part!==7;
 const c=x.surface?.c||document.createElement('canvas');
 if(!x.surface){c.width=w;c.height=h}
 ensure(w===c.width&&h===c.height,'changed');
 const g=c.getContext('2d',{alpha:false});ensure(g,'encoder');
 const draw=ms=>{
  ensure(v.videoWidth===sourceWidth&&v.videoHeight===sourceHeight,'changed');
  g.drawImage(v,0,0,w,h);printStrip(g,w,h,ms,part,long);
 };
 draw(0);
 // The paint loop already paces frames to 30 Hz. A second independent
 // 30 Hz capture timer can suppress an on-time paint just before its tick.
 const stream=x.surface?.stream||(shared?c.captureStream():c.captureStream(30));
 if(shared&&!x.surface)x.surface={c,stream};
 let timer,end,rec,finishing=false,failed=false,privacyJob,finished=false;
 const chunks=[];let total=0;
 function stop(){
  clearTimeout(timer);clearTimeout(end);
  if(rec&&rec.state!=='inactive')try{rec.stop()}catch{}
 }
 function release(){finished=true;stop();if(!shared)close(stream)}
 signal.addEventListener('abort',release,{once:true});
 try{
  check(signal);ensure(stream.getTracks().length===1&&stream.getVideoTracks().length===1,'encoder');
  rec=recorderFor(stream,types,Math.min(w,h)>=1080?5500000:3000000);
  x.gap=0;const oldCount=x.count;
  const content=await guard(new Promise((ok,bad)=>{
   function fail(e){if(failed||finished)return;failed=true;stop();bad(e)}
   rec.onerror=()=>fail(problem('encoder'));
   rec.ondataavailable=e=>{
    if(finished||failed||signal.aborted||!e.data?.size)return;
    total+=e.data.size;
    if(total>maxBytes)return fail(problem('size'));
    chunks.push(e.data);
   };
   rec.onstop=()=>{
    if(!finishing||failed)return fail(problem('interrupted'));
    if(!chunks.length)return fail(problem('missing'));
    ok(new Blob(chunks,{type:chunks[0].type||rec.mimeType}));
   };
   check(signal);
   try{rec.start()}catch{fail(problem('encoder'));return}
   const start=performance.now();let previous=start,next=0,inspection=start,checked=start,fresh=start;
   if(!shared||part===1){x.last=start;x.lastActual=start}
   // Time the presentation events themselves. A polled counter is a fallback.
   x.onFresh=now=>{
    if(now<=x.lastActual)return;
    r.sync_ms=Math.max(r.sync_ms,Math.round(now-x.lastActual));x.lastActual=now;
   };
   if(shared)r.began=start;
   function finish(){
    if(finished||failed||finishing)return;
    try{
     check(signal);cameraOK(x.track,v);
     const t=performance.now();
     ensure(t-checked<1500&&t-previous<1100&&t-x.last<1100,'stalled');
     r.elapsed_ms=Math.round(t-start);
     r.gap_ms=Math.max(r.gap_ms,Math.round(t-previous));
     r.sync_ms=Math.max(r.sync_ms,Math.round(t-x.lastActual));
     r.frames2=x.count-oldCount;
     finishing=true;stop();
     if(onCut)onCut(t,previous);
    }catch(e){fail(e)}
   }
   function paint(){
    if(finished||failed||finishing)return;
    try{
     check(signal);
     const now=performance.now(),ms=now-start;
     if(ms>=lengthMs)return finish();
     if(ms+1>=next){
      ensure(now-checked<1500&&now-previous<1100,'stalled');
      if(now>=fresh){poll(x,now);fresh=now+75}
      if(now>=inspection&&!privacyJob){
       inspection=now+440;
       privacyJob=privacy(reader,v,signal).then(()=>{checked=performance.now();privacyJob=null},fail);
      }
      draw(ms);
      r.gap_ms=Math.max(r.gap_ms,Math.round(now-previous));
      r.elapsed_ms=Math.floor(ms);r.frames2=x.count-oldCount;
      previous=now;next=(Math.floor((ms+1)*.03)+1)*1000/30;
      tick('record',shared?part:1,ms);
     }
     timer=setTimeout(paint,Math.max(3,Math.floor(next-(performance.now()-start))));
    }catch(e){fail(e)}
   }
   end=setTimeout(finish,lengthMs);paint();
  }),38000,signal,'timeout');
  if(privacyJob)await privacyJob;
  check(signal);ensure(!failed,'blocked');cameraOK(x.track,v);
  return content;
 }finally{
  signal.removeEventListener('abort',release);release();
  if(rec)rec.ondataavailable=rec.onstop=rec.onerror=null;
  chunks.length=0;if(!shared)c.width=c.height=1;
 }
}
async function info(blob,signal){
 const bytes=new Uint8Array(await guard(blob.arrayBuffer(),5500,signal,'decode'));
 try{
  ensure(bytes.length>12,'missing');
  if(bytes[0]===26&&bytes[1]===69&&bytes[2]===223&&bytes[3]===163)return webmInfo(bytes);
  ensure(String.fromCharCode(...bytes.subarray(4,8))==='ftyp','unsupported');
  return mp4Info(bytes);
 }finally{bytes.fill(0)}
}
export async function recordOuter(view,r,data,controller,tick,context=null){
 const signal=controller.signal;
 const v=view.live;
 const code=capable(data);if(code)throw problem(code);
 const timed=['loop10','loop30','use10','use30'].includes(r.kind);
 const loop=timed||r.kind==='loop'||r.kind==='use';
 if(timed)ensure(context?.options?.includes(r.kind),'unsupported');
 ensure((r.kind==='real'||loop)&&r.mode==='outer','wrongCamera');
 if(loop){
  ensure(context?.allowed===r.kind&&context?.proof?.mode==='outer'&&context?.speaker,'unsupported');
  ensure(data.space===null||data.space>=180000000,'storage');
 }
 check(signal);
 let reader,stream,x,db,track,released=false;
 const interrupt=()=>{if(!released)controller.abort(problem('ended'))};
 function release(){
  if(released)return;
  released=true;
  if(track)for(const evt of ['ended','mute'])track.removeEventListener(evt,interrupt);
  if(x){
   x.closed=true;x.dispose?.();
   if(x.surface){
    const {stream:output,c}=x.surface;close(output);c.width=c.height=1;x.surface=null;
   }
   x=null;
  }
  close(stream);stream=null;
  reader?.close();reader=null;
  v.pause();v.srcObject=null;v.removeAttribute('src');v.load();
 }
 signal.addEventListener('abort',release,{once:true});
 try{
  tick('prepare',1,0);
  reader=await loadReader(signal);check(signal);
  try{db=await scratch(r.id,signal)}catch{check(signal);throw problem('storage')}
  check(signal);tick('open',1,0);
  track=await camera(v,signal,s=>{stream=s;if(signal.aborted)close(s)});
  check(signal);
  for(const evt of ['ended','mute'])track.addEventListener(evt,interrupt);
  x={video:v,track,count:0,frame:null,previous:null};
  await warmup(x,reader,signal,tick);
  check(signal);poll(x,performance.now());
  if(loop){
   return await rolling(x,reader,data,controller,tick,r,db,release,view.review,context);
  }
  const blob=await encode(x,reader,data.types,signal,tick,r);
  release();
  check(signal);tick('store',1,30000);
  r.bytes=blob.size;r.segments=1;
  const copy=await roundTrip(db,blob,signal);
  r.stored=1;
  Object.assign(r,await info(copy,signal));
  check(signal);tick('verifyReal',1,30000);
  await verify(copy,r,7,view.review,signal,true);
  check(signal);
  const [w,h]=dimensions(r.width,r.height);
  ensure(w===r.width&&h===r.height,'size');
  ensure(r.frames2>=60,'stalled');
  r.outcome=r.sync_ms>250?'gap':quality(r);
  return copy;
 }finally{
  signal.removeEventListener('abort',release);release();
  if(db)try{await guard(db.clean(),6800,new AbortController().signal,'storage')}
  catch{throw problem('storage')}
 }
}

// A single camera lease spans all clips. The next recorder starts on the cut,
// before the previous blob is serialized, checked and rotated. No automatic retries.
async function rolling(x,reader,data,controller,tick,r,db,release,review,context){
 const {signal}=controller,proof=context.proof;
 const keep=[],calls=[],announcements=[],timers=[];
 const count=r.kind.endsWith('10')?20:r.kind.endsWith('30')?60:6;
 const long=count>6,using=r.kind.startsWith('use');
 const [width,height]=dimensions(x.video.videoWidth,x.video.videoHeight);
 ensure(width===proof.width&&height===proof.height,'changed');
 const types=data.types.filter(([key])=>key===proof.codec||key==='auto'||key==='mp4'&&['avc','hevc'].includes(proof.codec)||key==='webm'&&['vp8','vp9'].includes(proof.codec));
 ensure(types.length,'unsupported');
 const clips=[],samples=[],sealed=[];
 let cut=0,latest=0,serialized=Promise.resolve(),completed=false,grade='ok';
 const interrupt=e=>{
  if(!signal.aborted)controller.abort(e?.reason19?e:problem('interrupted'));
 };
 const repeat=()=>{
  if(signal.aborted||completed)return;
  announcements.push(announce(signal,true,true,context.speaker).catch(interrupt));
 };
 const cleanup=()=>{for(const timer of timers)clearTimeout(timer);timers.length=0};
 signal.addEventListener('abort',cleanup,{once:true});
 function update(){
  r.elapsed_ms=samples.reduce((n,v)=>n+v.elapsed_ms,0);
  r.frames2=samples.reduce((n,v)=>n+v.frames2,0);
  r.sync_ms=Math.max(...samples.map(v=>v.sync_ms),0);
  r.gap_ms=Math.max(...samples.map(v=>v.gap_ms),0);
 }
 // In longer experiments inspect the compressed sample tables on each cut
 // and discard the oldest unprotected entry after confirming its successor.
 // Never keep the whole journey. Only the five retained clips are decoded.
 async function rotateLong(part,blob,m){
  const measurement=await info(blob,signal);
  check(signal);
  ensure(measurement.codec===proof.codec,'changed');
  ensure(Number.isSafeInteger(measurement.frames)&&measurement.frames>0&&measurement.frames<=4000,'partial');
  ensure(m.frames2>=60,'stalled');
  m.frames=measurement.frames;
  r.bytes+=blob.size;r.frames+=m.frames;r.stored=1;r.segments=part;
  r.codec=measurement.codec;r.width=width;r.height=height;
  const issue=m.elapsed_ms<29500||m.elapsed_ms>30500||m.gap_ms>250||m.sync_ms>250?'gap':m.frames<810?'slow':'ok';
  if(issue!=='ok'){
   if(using)throw problem(issue);
   if(grade==='ok'||issue==='gap')grade=issue;
  }
  keep.push(part);
  if(keep.length>5){
   const oldest=keep.splice(1,1)[0];
   ensure(oldest===part-4,'storage');
   await guard(db.remove([oldest]),6000,signal,'storage');sealed[oldest-1]=null;
   ensure(!await guard(db.read(oldest),6000,signal,'storage'),'storage');
  }
  // Another tab may evict scratch entries older than 15 minutes. Refresh
  // only our own encrypted first entry before it reaches the limit.
  if(part%18===0&&part<count){
   const first=await guard(db.read(1),6500,signal,'storage');
   ensure(!!first?.size,'storage');await db.write(1,first);
  }
 }
 async function inspect(part,m){
  check(signal);
  tick('verifyReal',part,30000);
  const entry=sealed[part-1];
  ensure(entry,'storage');
  entry.copy=await guard(db.read(part),6500,signal,'storage');
  const copy=await openClip(entry,signal);
  sealed[part-1]=null;
  m.stored=1;
  const measured=await info(copy,signal);
  if(long)ensure(measured.frames===m.frames,'storage');
  Object.assign(m,measured);
  await verify(copy,m,part,review,signal,true,long);
  check(signal);
  ensure(m.width===width&&m.height===height&&m.codec===proof.codec,'changed');
  ensure(m.frames2>=60,'stalled');
  const result=m.sync_ms>250?'gap':quality(m);
  if(!long){r.bytes+=copy.size;r.frames+=m.frames;r.segments=part}
  r.stored=1;r.markers=m.markers;r.detail=m.detail;
  r.codec=m.codec;r.width=m.width;r.height=m.height;
  update();
  // Continue measuring short performance dips in a test. A safety outage
  // aborts immediately. A marginal sample still cannot qualify for use.
  if(result!=='ok'){
   if(using)throw problem(result);
   if(grade==='ok'||result==='gap')grade=result;
  }
  if(long){
   if(part===count||using)clips.push({part,blob:copy});
   return;
  }
  keep.push(part);
  if(part===6){
   // Index 1 is protected. The oldest of the other five must expire.
   const oldest=keep.splice(1,1);
   ensure(oldest[0]===2,'storage');
   await guard(db.remove(oldest),6000,signal,'storage');
  }
  if(part===6||r.kind==='use')clips.push({part,blob:copy});
  if(part===6&&r.kind==='use')clips.splice(1,1);
 }
 async function segment(part){
  check(signal);
  const m={elapsed_ms:0,frames:0,frames2:0,gap_ms:0,sync_ms:0,markers:0,stored:0};
  samples.push(m);
  const encoded=encode(x,reader,types,signal,(phase,n,ms)=>{
   if(n>1&&!m.measured){
    m.measured=true;
    // A 100 ms timecode bin on each side and the actual recorder switch time.
    const bound=Math.ceil(m.began-cut)+200;
    ensure(bound>=200&&bound<=250&&m.began-latest<=250,'seam');
    m.gap_ms=Math.max(m.gap_ms,Math.ceil(m.began-latest));
   }
   tick(phase,n,ms);
  },m,part,(now,previous)=>{
   cut=now;latest=previous;
   if(part<count){
    check(signal);
    calls.push(segment(part+1).catch(interrupt));
   }
  },long);
  // Reserve the order of writes now. A late onstop may otherwise move a clip
  // ahead of its predecessor. Every exception stops the live feed immediately.
  const previous=serialized;
  const work=async()=>{
   const blob=await encoded;
   if(part===count){completed=true;cleanup();release();tick('store',count,30000)}
   await previous;
   check(signal);
   const entry=await sealClip(db,blob,signal,part);
   entry.copy=null;
   sealed[part-1]=entry;
   if(long)await rotateLong(part,blob,m);
   update();
  };
  serialized=work().catch(interrupt);
  await serialized;
 }
 try{
  for(let minute=1;minute<count/2;minute++){
   timers.push(setTimeout(repeat,minute===1?57000:minute*60000-4000));
  }
  calls.push(segment(1).catch(interrupt));
  for(let i=0;i<count;i++){
   check(signal);ensure(calls[i],'interrupted');await calls[i];check(signal);
  }
  await Promise.all(announcements);check(signal);
  ensure(announcements.length===count/2-1&&completed&&sealed.length===count&&samples.length===count,'interrupted');
  // release() has already stopped the camera and the detector. Inspect one
  // encrypted clip at a time, in order, then apply and confirm the rotation.
  const expected=[1,count-3,count-2,count-1,count];
  const reviewOrder=long?expected:[1,2,3,4,5,6];
  for(const part of reviewOrder)await inspect(part,samples[part-1]);
  ensure(r.segments===count,'interrupted');
  ensure(keep.join(',')===expected.join(','),'storage');
  for(let part=1;part<=count;part++){
   const sample=await guard(db.read(part),6500,signal,'storage');
   ensure(expected.includes(part)?!!sample?.size:!sample,'storage');
  }
  check(signal);update();
  if(r.elapsed_ms<29500*count||r.elapsed_ms>30500*count||r.frames2<60*count||r.gap_ms>250||r.sync_ms>250)grade='gap';
  else if(grade==='ok'&&r.frames<810*count)grade='slow';
  // Only counts and two interval numbers enter the technical report.
  r.parts=[...samples.map(m=>m.frames),
    samples.findIndex(m=>m.gap_ms===r.gap_ms)+1,
    samples.findIndex(m=>m.sync_ms===r.sync_ms)+1];
  r.rotation=1;r.outcome=grade;
  return clips;
 }catch(e){
  interrupt(e);await Promise.allSettled(calls);update();clips.length=0;
  throw signal.reason||e;
 }finally{sealed.fill(null);cleanup();signal.removeEventListener('abort',cleanup)}
}
