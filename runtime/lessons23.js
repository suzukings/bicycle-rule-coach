// SPDX-License-Identifier: MIT
// A single transaction holds just the two distributed training MP3s. No
// cached authentication responses, pages, camera inputs, or request handlers.
(() => {
 'use strict';
 const lessons = [
  ['guide-ja-v051.mp3',1431224,'5e2ff7443d9dee847470db5d8111bb2b28f5b81ede875da383c04459368976b3'],
  ['guide-en-v051.mp3',1139928,'ed1d6d2b2514d2c8a780884de052116e54587c7a2b09950074d180f3df8b2b37']
 ];
 const storage='MichiMimi-Lessons-23', key='guide-v051';
 async function check(bytes,[,size,expected]){
  if(!(bytes instanceof ArrayBuffer)||bytes.byteLength!==size)throw Error('size');
  const hash=await crypto.subtle.digest('SHA-256',bytes);
  if(Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')!==expected)throw Error('content');
  return bytes;
 }
 async function download(item,signal){
  const url=new URL('./training/audio/'+item[0],location.href);
  const r=await fetch(url.href,{mode:'same-origin',credentials:'same-origin',cache:'no-store',redirect:'error',signal});
  const length=r.headers.get('content-length');
  if(r.status!==200||r.url!==url.href||r.redirected||!/^audio\/(mpeg|mp3)(?:;|$)/i.test(r.headers.get('content-type')||'')||
     (length!==null&&Number(length)>item[1]))throw Error('media');
  if(!r.body?.getReader)return check(await r.arrayBuffer(),item);
  const bytes=new Uint8Array(item[1]),reader=r.body.getReader();
  let offset=0;
  try{
   for(;;){
    const {value,done}=await reader.read();if(done)break;
    if(offset+value.byteLength>bytes.length){await reader.cancel();throw Error('size')}
    bytes.set(value,offset);offset+=value.byteLength;
   }
  }finally{reader.releaseLock()}
  if(offset!==bytes.length)throw Error('size');
  return check(bytes.buffer,item);
 }
 function transaction(cmd,pair){
  return new Promise((resolve,reject)=>{
   const req=indexedDB.open(storage,1);
   let cancelled=false;
   req.onerror=req.onblocked=()=>{cancelled=true;reject(Error('storage'))};
   req.onupgradeneeded=()=>req.result.createObjectStore('audio');
   req.onsuccess=()=>{
    const db=req.result;
    if(cancelled){db.close();return}
    try{
     const tx=db.transaction('audio',cmd==='size'?'readonly':'readwrite'),s=tx.objectStore('audio');
     if(cmd==='save')s.put(pair,key);
     if(cmd==='remove')s.delete(key);
     const read=s.get(key);
     tx.oncomplete=()=>resolve(read.result);
     tx.onabort=()=>reject(tx.error||Error('storage'));
    }catch(e){reject(e)}
    finally{db.close()}
   };
  });
 }
 async function run(cmd){
  let clips;
  if(cmd==='save'){
   const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),30000);
   try{clips=await Promise.all(lessons.map(item=>download(item,ac.signal)))}
   finally{ac.abort();clearTimeout(timer)}
  }else if(cmd!=='remove'&&cmd!=='size')throw Error('command');
  const saved=await transaction(cmd,clips);
  if(saved===undefined)return {state:'empty'};
  if(!Array.isArray(saved)||saved.length!==2)return {state:'invalid'};
  try{await Promise.all(lessons.map((item,i)=>check(saved[i],item)))}
  catch{return {state:'invalid'}}
  return {state:'ready',bytes:saved[0].byteLength+saved[1].byteLength,clips:saved};
 }
 // Serialise manual saves and erasures in the two management panels.
 let tail=Promise.resolve();
 window.mmLessons23=cmd=>{const result=tail.then(()=>run(cmd));tail=result.then(()=>{},()=>{});return result};
})();
