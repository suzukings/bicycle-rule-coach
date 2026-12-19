// SPDX-License-Identifier: MIT
// Only the programmatically painted chart can reach the encoder. No media-device inputs.
import {check,guard,problem,scratch,mp4Info,webmInfo,quality,roll} from './check19-core.mjs';
export function drawChart(c,ms,part){
 const box=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
 const dot=(color,x,y,r)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()};
 const line=(color,x,y,x2,y2,n)=>{c.lineWidth=n;c.strokeStyle=color;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke()};
 box('#b9eceb',0,0,960,540);
 dot('#ffce57',790,122,71);
 for(let i=-1;i<7;i++){
  const x=(i+1)*240-(ms*.025)%240;
  dot('#82c5ad',x,310,165);dot('#479882',x+65,323,115);
 }
 box('#27705a',0,310,960,200);
 box('#16474a',0,351,960,130);
 for(let i=0;i<10;i++)box('#f3fdfc',i*125-(ms*.47)%125,414,74,6);
 for(let i=0;i<6;i++)box(['#007360','#f1ffed','#ffbd61','#e47765','#235273','#392853'][i],50+i*50,52,50,27);
 c.fillStyle='#103c39';c.font='bold 48px sans-serif';c.fillText('MichiMimi   /   0'+part,47,143);
 c.fillStyle='white';c.font='bold 66px monospace';c.fillText((ms/1000).toFixed(1)+' s',52,301);
 const x=490+160*Math.sin(ms/1390);
 for(let a of [x,x+143]){
  dot('#f7fbec',a,343,48);dot('#154641',a,343,39);
  for(let i=0;i<6;i++)line('#fbfcdf',a,343,a+38*Math.cos(ms/135+i*1.047),343+38*Math.sin(ms/135+i*1.047),2);
 }
 for(const [a,b,d,e] of [[0,343,47,277],[0,343,77,343],[47,277,77,343],[47,277,119,277],[77,343,119,277],[112,254,143,343],[112,254,145,254],[47,277,34,248],[16,247,59,247]])line('#ffd053',x+a,b,x+d,e,10);
 // Nine timing bits plus segment number. Decoded from the saved movie, not this canvas.
 box('#153234',0,465,960,75);
 const bits=Math.floor(ms/100)+512*part;
 for(let j=0;j<12;j++)box(bits&(1<<j)?'#fff':'#000',j*80+6,477,68,49);
}
import {verify} from './verify191.mjs';
export {readMark} from './verify191.mjs';
async function encode(canvas,r,o,part,signal,tick){
 check(signal);
 if(!canvas.captureStream||!window.MediaRecorder)throw problem('noapi');
 canvas.width=o.width;canvas.height=o.height;
 const ctx=canvas.getContext('2d',{alpha:false});ctx.setTransform(o.width/960,0,0,o.height/540,0,0);
 drawChart(ctx,0,part);
 const stream=canvas.captureStream(30);
 let recorder,raf,deadline,exiting=false;
 const stop=()=>{
  clearTimeout(raf);clearTimeout(deadline);
  if(recorder&&recorder.state!=='inactive')try{recorder.stop()}catch{}
 };
 const release=()=>{stop();stream.getTracks().forEach(t=>t.stop())};
 signal.addEventListener('abort',release,{once:true});
 try{
  check(signal);
  for(const [codec,mimeType] of o.types){
   try{
    const args={videoBitsPerSecond:o.height===1080?5000000:2700000};
    if(mimeType)args.mimeType=mimeType;
    const candidate=new MediaRecorder(stream,args);
    candidate.start();recorder=candidate;r.codec=codec;break;
   }catch{}
  }
  if(!recorder)throw problem('encoder');
  const chunks=[];let total=0;
  const start=performance.now();let last=start,next=0;
  const blob=await guard(new Promise((ok,bad)=>{
   recorder.ondataavailable=e=>{
    if(e.data?.size){total+=e.data.size;if(total>80000000){bad(problem('size'));return}chunks.push(e.data)}
   };
   recorder.onerror=()=>bad(problem('encoder'));
   recorder.onstop=()=>{
    if(!exiting)return bad(problem('interrupted'));
    if(!chunks.length)return bad(problem('missing'));
    ok(new Blob(chunks,{type:chunks[0].type||recorder.mimeType}));
   };
   function paint(){
    try{
     check(signal);
     const now=performance.now(),ms=now-start;
     if(ms+1>=next&&ms<30000){
      drawChart(ctx,ms,part);r.frames2++;r.gap_ms=Math.max(r.gap_ms,Math.round(now-last));last=now;
      next=(Math.floor((ms+1)*.03)+1)*1000/30;
      tick('draw',part,ms);
     }
     raf=setTimeout(paint,Math.max(3,Math.floor(next-(performance.now()-start))));
    }catch(e){bad(e)}
   }
   deadline=setTimeout(()=>{
    const now=performance.now();
    r.elapsed_ms=Math.round(now-start);r.gap_ms=Math.max(r.gap_ms,Math.round(now-last));
    exiting=true;stop();
   },30000);paint();
  }),39300,signal);
  check(signal);
  return blob;
 }finally{signal.removeEventListener('abort',release);release();canvas.width=1;canvas.height=1}
}
async function inspect(blob,r,signal){
 const buf=new Uint8Array(await guard(blob.arrayBuffer(),5200,signal,'decode'));
 if(buf.length<12)throw problem('missing');
 const isWebm=buf[0]===26&&buf[1]===69&&buf[2]===223&&buf[3]===163;
 if(!isWebm&&String.fromCharCode(...buf.subarray(4,8))!=='ftyp')throw problem('unsupported');
 Object.assign(r,isWebm?webmInfo(buf):mp4Info(buf));
}
export async function runChart(view,result,options,signal,tick){
 const total=result.kind==='cycle'?6:1;
 let db,indices=[];
 try{
  try{db=await scratch(result.id,signal)}catch{check(signal);if(total>1)throw problem('storage')}
  let min=3,codec=null;
  for(let i=1;i<=total;i++){
   const r={frames:0,frames2:0,gap_ms:0,markers:0,elapsed_ms:0,stored:0};
   tick('draw',i,0);
   const blob=await encode(view.canvas,r,options,i,signal,tick);
   tick('verify',i,30000);
   result.bytes+=blob.size;
   let copy=blob;
   try{
    if(db){
     try{copy=await db.write(i,blob);r.stored=1;indices.push(i)}
     catch{check(signal);if(total>1)throw problem('storage')}
    }
    await inspect(copy,r,signal);
    await verify(copy,r,i,view.video,signal);
    if(r.width!==options.width||r.height!==options.height)throw problem('size');
    if((codec&&codec!==r.codec)||(options.codec!=='auto'&&options.codec!==r.codec))throw problem('changed');
    codec=r.codec;
   }finally{
    result.frames+=r.frames;result.frames2+=r.frames2;result.elapsed_ms+=r.elapsed_ms;
    result.gap_ms=Math.max(result.gap_ms,r.gap_ms);
    if(r.detail)result.detail=r.detail;
    result.codec=r.codec;result.width=r.width||0;result.height=r.height||0;
    result.markers=min=Math.min(min,r.markers);result.stored=r.stored;
   }
   result.segments++;
   const verdict=quality(r);
   if(verdict!=='ok'){result.outcome=verdict;return}
   if(db&&total>1){
    const expired=roll(indices,1);
    if(expired.length){await db.remove(expired);indices=indices.filter(k=>!expired.includes(k))}
   }
  }
  if(total>1){
   for(let n=1;n<=6;n++){
    check(signal);
    const part=await guard(db.read(n),5000,signal,'storage');
    if(n===2?!!part:!part?.size)throw problem('storage');
   }
   result.rotation=1;
  }
  result.outcome='ok';
 }finally{
  if(db)try{await guard(db.clean(),6500,new AbortController().signal,'storage')}catch{result.outcome='storage';throw problem('storage')}
 }
}
