// SPDX-License-Identifier: MIT
// The claims apply to one camera format and the history in this browser only.
const minutes={loop:3,use:3,loop10:10,use10:10,loop30:30,use30:30};
export function proofOK(r,flags,loop=false){
 const n=loop?(minutes[r?.kind]||0)*2:1;
 if(!r||!n||(loop?!['loop','loop10','loop30'].includes(r.kind):r.kind!=='real')||r.mode!=='outer'||r.flags!==flags||r.outcome!=='ok')return false;
 if(!['avc','hevc','vp8','vp9','webm','mp4'].includes(r.codec))return false;
 if(!['width','height','bytes','frames','frames2','elapsed_ms','gap_ms','sync_ms'].every(k=>Number.isSafeInteger(r[k])&&r[k]>=0))return false;
 if(loop){
  const p=r.parts;
  if(!Array.isArray(p)||p.length!==n+2||!p.every((v,i)=>Number.isSafeInteger(v)&&
     (i<n?v>=810&&v<=4000:v>=1&&v<=n))||p.slice(0,n).reduce((sum,v)=>sum+v,0)!==r.frames)return false;
 }
 const h=Math.min(r.height,r.width),w=Math.max(r.width,r.height);
 return h>=720&&h<=1080&&w>=1280&&w<=1920&&r.segments===n&&r.stored===1&&r.rotation===Number(loop)
  &&r.markers===3&&/^(direct|late|replay)(\.(direct|late|replay)){2}$/.test(r.detail)
  &&r.frames>=810*n&&r.frames2>=60*n&&r.elapsed_ms>=29500*n&&r.elapsed_ms<=30500*n&&
  r.bytes>0&&r.bytes<=48000000*n&&r.gap_ms<=250&&r.sync_ms<=250;
}
export function qualify(entries,data){
 let proof=null,ready=false;
 const tested=new Set();
 function reset(){tested.clear();ready=false}
 for(const {r,rev} of entries.slice().reverse()){
  if(!r||(r.kind!=='real'&&!Object.hasOwn(minutes,r.kind)))continue;
  if(r.flags!==data.flags||r.outcome==='changed'){proof=null;reset();continue}
  if(r.kind==='real'){
   reset();proof=(rev===200||rev===210)&&proofOK(r,data.flags)?r:null;
   continue;
  }
  const m=minutes[r.kind];
  if(r.kind.startsWith('loop')){
   const valid=rev===(m===3?220:230)&&!!proof&&proofOK(r,data.flags,true)&&
    ['width','height','codec'].every(key=>r[key]===proof[key]);
   if(m===3){reset();ready=valid}
   else if(valid&&ready)tested.add(m);
   else tested.delete(m);
  }else if(r.outcome!=='ok'&&!['cancel','hidden','blocked','unclear','lowLight','permission'].includes(r.outcome)){
   if(m===3)reset();else tested.delete(m);
  }
 }
 if(proof&&!data.types.some(([c])=>c===proof.codec||c==='auto')){proof=null;reset()}
 const allowed=ready?'use':proof?'loop':'real';
 const options=[allowed];
 if(ready)for(const m of [10,30])options.push((tested.has(m)?'use':'loop')+m);
 return {proof,allowed,options};
}
