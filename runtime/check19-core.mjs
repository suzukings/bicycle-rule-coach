// SPDX-License-Identifier: MIT
// The metadata protocol has no slots for a device ID, location, user text or media.
export const version='20261219-web24', acceptedKey='mm.consented.web24', localKey='mm.diagnostics19';
export const variants=[
 ['hevc','video/mp4;codecs=hvc1.1.6.L123.B0'],['hevc','video/mp4;codecs=hvc1'],
 ['avc','video/mp4;codecs=avc1.42E028'],['avc','video/mp4;codecs=avc1'],
 ['mp4','video/mp4'],['vp8','video/webm;codecs=vp8'],['vp9','video/webm;codecs=vp9'],['webm','video/webm']
];
export function typesFor(api){
 if(typeof api!=='function')return [];
 if(!api.isTypeSupported)return [['auto','']];
 const types=variants.filter(([,mime])=>{try{return api.isTypeSupported(mime)===true}catch{return false}});
 return [...types,['auto','']];
}
export function newReading(kind,mode,flags){
 return {id:Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join(''),
  kind,mode,outcome:'unknown',codec:'none',flags,width:0,height:0,elapsed_ms:0,frames:0,frames2:0,gap_ms:0,
  bytes:0,markers:0,segments:0,stored:0,rotation:0,sync_ms:0};
}
export function consent(){
 for(const store of ['localStorage','sessionStorage'])try {
  const c=JSON.parse(window[store].getItem(acceptedKey));
  if(c?.v===version&&c.agreed===true&&Number.isInteger(c.flags)&&c.at>0)return c;
 }catch{}
 return null;
}
export function remember(flags){
 const val=JSON.stringify({v:version,agreed:true,flags,at:Date.now()});
 for(const store of ['localStorage','sessionStorage'])try {
  window[store].setItem(acceptedKey,val);
  if(window[store].getItem(acceptedKey)===val)return true;
 }catch{}
 return false;
}
export function forget(){
 for(const store of ['localStorage','sessionStorage'])try{window[store].removeItem(acceptedKey)}catch{}
}
export function problem(key){return Object.assign(new Error(key),{reason19:key})}
export function reason(e){
 if(e?.reason19)return e.reason19;
 return ({AbortError:'cancel',NotAllowedError:'denied',SecurityError:'denied',NotReadableError:'busy',
  NotFoundError:'wrongCamera',OverconstrainedError:'wrongCamera',QuotaExceededError:'storage',NotSupportedError:'unsupported'})[e?.name]||'unknown';
}
export function check(signal){
 if(signal.aborted)throw problem(signal.reason?.reason19||'cancel');
 if(document.hidden)throw problem('hidden');
}
export function guard(promise,ms,signal,code='timeout'){
 return new Promise((resolve,reject)=>{
  let once=false;
  const done=(cb,v)=>{if(once)return;once=true;clearTimeout(timer);signal.removeEventListener('abort',abort);cb(v)};
  const abort=()=>done(reject,signal.reason?.reason19?signal.reason:problem('cancel'));
  const timer=setTimeout(()=>done(reject,problem(code)),ms);
  signal.addEventListener('abort',abort,{once:true});
  Promise.resolve(promise).then(x=>done(resolve,x),e=>done(reject,e));
  if(signal.aborted)abort();
 });
}
export function wait(ms,signal){return guard(new Promise(ok=>setTimeout(ok,ms)),ms+4000,signal)}
// Entries are isolated per run; a stopped tab never deletes a concurrent test's samples.
const dbName='MichiMimi-Diagnostic-19';
function openDB(){
 return new Promise((resolve,reject)=>{
  const q=indexedDB.open(dbName,1);
  q.onupgradeneeded=()=>q.result.createObjectStore('charts');
  q.onsuccess=()=>{const db=q.result;db.onversionchange=()=>db.close();resolve(db)};
  q.onerror=q.onblocked=()=>reject(problem('storage'));
 });
}
function transaction(db,job){
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('charts','readwrite');
  let request;
  tx.oncomplete=()=>resolve(request?.result);
  tx.onabort=tx.onerror=()=>reject(problem('storage'));
  try{request=job(tx.objectStore('charts'))}catch(e){tx.abort();reject(e)}
 });
}
export async function scratch(id,signal){
 const connect=openDB();
 let db;
 try{db=await guard(connect,4500,signal,'storage')}
 catch(e){connect.then(d=>d.close(),()=>{});throw e}
 const token=id+'-', owned=new Set();
 function key(i){return token+String(i)}
 const write=async(i,blob)=>{
  check(signal);owned.add(i);
  await guard(transaction(db,s=>s.put({time:Date.now(),blob},key(i))),6000,signal,'storage');
  const saved=await guard(transaction(db,s=>s.get(key(i))),6000,signal,'storage');
  if(!saved?.blob||saved.blob.size!==blob.size||saved.blob.type!==blob.type)throw problem('storage');
  return saved.blob;
 };
 const remove=async list=>{await transaction(db,s=>{for(const i of list)s.delete(key(i))});list.forEach(i=>owned.delete(i))};
 const clean=async()=>{try{await remove([...owned])}finally{db.close()}};
 try{
  await guard(transaction(db,s=>{
   const cursor=s.openCursor();
   cursor.onsuccess=()=>{const pos=cursor.result;if(!pos)return;
    if(pos.value.time<Date.now()-900000||pos.value.time>Date.now()+300000)pos.delete();
    pos.continue()};
  }),6000,signal,'storage');
  return {write,remove,clean,async read(i){return (await transaction(db,s=>s.get(key(i))))?.blob}};
 }catch(e){db.close();throw e}
}
export async function preflight(signal){
 const types=typesFor(window.MediaRecorder);
 const agent=window.isSecureContext;
 const supports=c=>types.some(([k])=>k===c);
 const audio=document.createElement('audio');
 const info={secure:agent,camera:agent&&!!navigator.mediaDevices?.getUserMedia,
  canvas:typeof document.createElement('canvas').captureStream==='function',
  record:!!types.length,hevc:supports('hevc'),h264:supports('avc'),mp4:supports('mp4'),
  webm:supports('webm')||supports('vp8')||supports('vp9'),audio:!!audio.canPlayType('audio/mp4'),
  geo:agent&&!!navigator.geolocation,share:typeof navigator.canShare==='function',storage:false,quota:false,
  clock:typeof HTMLVideoElement.prototype.requestVideoFrameCallback==='function',
  visible:document.visibilityState==='visible',standalone:navigator.standalone===true||!!window.matchMedia?.('(display-mode: standalone)').matches};
 let space=null,temp;
 try{
  temp=await scratch(newReading('check','none',0).id,signal);
  const sample=await temp.write(0,new Blob(['mm-test'],{type:'application/octet-stream'}));
  info.storage=await sample.text()==='mm-test';
 }catch{info.storage=false}
 finally{if(temp)try{await temp.clean()}catch{info.storage=false}}
 try{
  if(navigator.storage?.estimate){
   const s=await guard(navigator.storage.estimate(),2000,signal);
   if(Number.isFinite(s.quota)&&s.quota>0&&Number.isFinite(s.usage)){space=Math.max(0,s.quota-s.usage);info.quota=true}
  }
 }catch{}
 check(signal);
 return {info,types,space,flags:Object.values(info).reduce((b,v,i)=>b+(v?1<<i:0),0)};
}
// A declared codec or a successful drawing callback is not a count of encoded frames.
// Count video samples in an MP4 made from the one generated, audio-free video track.
export function mp4Info(bytes){
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const u32=i=>v.getUint32(i,false);
 const type=i=>String.fromCharCode(...bytes.subarray(i,i+4));
 let frames=0,codec='mp4',boxes=0;
 function walk(start,end,depth){
  if(depth>9)throw Error('depth');
  for(let p=start;p+8<=end;){
   if(++boxes>20000)throw Error('many');
   let size=u32(p),tag=type(p+4),at=p+8;
   if(size===1){if(p+16>end||u32(at)>0)throw Error('length');size=u32(at+4);at+=8}
   if(!size)size=end-p;
   const next=p+size;
   if(next<at||next>end)throw Error('box');
   if(['moov','trak','mdia','minf','stbl','moof','traf'].includes(tag))walk(at,next,depth+1);
   if(tag==='stsd'&&at+16<=next){
    const id=type(at+12);if(['hvc1','hev1'].includes(id))codec='hevc';if(['avc1','avc3'].includes(id))codec='avc';
   }
   if((tag==='stsz'||tag==='stz2')&&at+12<=next)frames+=u32(at+8);
   if(tag==='trun'&&at+8<=next)frames+=u32(at+4);
   p=next;
  }
 }
 try{walk(0,bytes.length,0);return {codec,frames:frames>0&&frames<=4000?frames:0}}
 catch{return {codec:'mp4',frames:0}}
}
// Restrict the EBML reader to Block elements on the single video track we generated.
export function webmInfo(b){
 let frames=0,codec='webm',nodes=0;
 function vint(p,isId){
  if(!b[p])throw Error('bad header');
  let n=1,mask=128;while(!(mask&b[p])){mask>>=1;n++}
  if(n>8||p+n>b.length)throw Error('size');
  let x=isId?b[p]:b[p]&(mask-1),unknown=x===mask-1;
  for(let i=1;i<n;i++){x=x*256+b[p+i];unknown=unknown&&b[p+i]===255}
  return [unknown&&!isId?-1:x,p+n];
 }
 function visit(p,end,depth){
  if(depth>10)throw Error('nest');
  while(p<end){
   if(++nodes>30000)throw Error('many');
   const [tag,pos]=vint(p,true),[size,at]=vint(pos,false);
   if(depth>0&&tag===0x1f43b675&&depth>=2)return p;
   let next=size===-1?end:at+size;
   if(next>end||next<at)throw Error('size');
   if([0x18538067,0x1654ae6b,0xae,0x1f43b675,0xa0].includes(tag)){
    const done=visit(at,next,depth+1);if(size<0)next=done;
   }
   if(tag===0x86&&size>0&&size<=20){const id=String.fromCharCode(...b.subarray(at,next));if(id==='V_VP8')codec='vp8';if(id==='V_VP9')codec='vp9'}
   if(tag===0xa3||tag===0xa1){
    const [,j]=vint(at,false);
    if(j+3>next||(b[j+2]&6))throw Error('lacing');
    frames++;
   }
   if(next<=p)throw Error('advance');p=next;
  }return p;
 }
 try{visit(0,b.length,0);return {codec,frames:frames<=4000?frames:0}}
 catch{return {codec:'webm',frames:0}}
}
export function quality(r){
 if(r.gap_ms>250||r.elapsed_ms<29500||r.elapsed_ms>30500)return 'gap';
 if(r.markers!==3||!r.stored)return 'partial';
 if(!r.frames)return 'partial';
 if(r.frames<810)return 'slow';
 return 'ok';
}
export function roll(indices,lock,limit=4){
 const regular=indices.filter(i=>i!==lock);
 return regular.slice(0,Math.max(0,regular.length-limit));
}
