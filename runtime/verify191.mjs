// SPDX-License-Identifier: MIT
import {check,guard,problem,wait} from './check19-core.mjs';
export const targets=[.5,15,29.45];
export const okMark=code=>['direct','late','replay'].includes(code);
export function readMark(pixels,long=false){
 const count=long?15:12;
 if(!pixels||pixels.length<count*40)return -1;
 let bits=0;
 for(let j=0;j<count;j++){
  const v=pixels[(j*10+5)*4];
  if(v>80&&v<175)return -1;
  if(v>=175)bits|=1<<j;
 }
 return bits;
}
// A completed seek can precede the update of the pixels copied from the video.
// Keep the original timing and segment checks. Never accept a timestamp alone.
async function onMedia(video,signal,event,trigger,ms=6000){
 let done,fail;
 try{
  await guard(new Promise((ok,bad)=>{
   done=ok;fail=()=>bad(problem('decode'));
   video.addEventListener(event,done);video.addEventListener('error',fail);trigger();
  }),ms,signal,'decode');
  check(signal);
 }finally{video.removeEventListener(event,done);video.removeEventListener('error',fail)}
}
async function nextFrame(video,signal){
 if(!video.requestVideoFrameCallback)return wait(55,signal);
 let token,clock;
 try{
  await guard(new Promise(resolve=>{
   token=video.requestVideoFrameCallback(resolve);
   clock=setTimeout(resolve,85);
  }),700,signal,'decode');
 }finally{
  clearTimeout(clock);
  if(token!==undefined)video.cancelVideoFrameCallback?.(token);
 }
}
export async function verifyPoint(video,sec,part,read,signal){
 let failure='seek';
 function matches(){
  check(signal);
  if(video.seeking||video.readyState<2){failure='unready';return false}
  const t=video.currentTime;
  if(!Number.isFinite(t)||Math.abs(t-sec)>=.46){failure='range';return false}
  let bits=-1;
  try{bits=read()}catch{failure='read';return false}
  if(bits<0||bits>>9!==part){failure='mark';return false}
  if(Math.abs((bits&511)/10-sec)>=.46){failure='stale';return false}
  return true;
 }
 const seek=async time=>{
  check(signal);
  if(!video.seeking&&Math.abs(video.currentTime-time)<.002&&video.readyState>=2)return;
  await onMedia(video,signal,'seeked',()=>{video.currentTime=time},3000);
 };
 try{
  await seek(sec);
  if(matches())return 'direct';
  for(let i=0;i<4;i++){
   await nextFrame(video,signal);
   if(matches())return 'late';
  }
 }catch{check(signal)}
 // Retry with a short muted pre-roll from the same file. No new recording.
 const initial=failure;
 try{
  await seek(Math.max(0,sec-.28));
  await guard(video.play(),1300,signal,'decode');
  for(let i=0;i<15;i++){
   await nextFrame(video,signal);check(signal);
   if(video.currentTime>=sec-.05&&matches())return 'replay';
   if(video.ended||video.currentTime>sec+.46)break;
  }
 }catch{check(signal)}
 finally{video.pause()}
 return initial;
}
export async function verify(blob,result,part,video,signal,strip=false,long=false){
 const wide=strip&&long;
 if(wide&&(!Number.isInteger(part)||part<1||part>60))throw problem('size');
 const rowWidth=wide?150:120;
 const url=URL.createObjectURL(blob);
 const canvas=document.createElement('canvas');canvas.width=rowWidth;canvas.height=54;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 const marks=['skip','skip','skip'];
 const read=()=>{
  ctx.clearRect(0,0,rowWidth,54);
  if(strip)ctx.drawImage(video,video.videoWidth-360,video.videoHeight-24,360,24,0,0,rowWidth,54);
  else ctx.drawImage(video,0,0,120,54);
  return readMark(ctx.getImageData(0,strip?27:50,rowWidth,1).data,wide);
 };
 try{
  check(signal);
  video.muted=true;video.playsInline=true;video.preload='auto';
  await onMedia(video,signal,'loadedmetadata',()=>{video.src=url;video.load()});
  result.width=video.videoWidth;result.height=video.videoHeight;
  if(!Number.isFinite(video.duration))await onMedia(video,signal,'seeked',()=>{video.currentTime=1e6});
  for(let j=0;j<targets.length;j++){
   marks[j]=await verifyPoint(video,targets[j],part,read,signal);
   if(okMark(marks[j]))result.markers++;
  }
  if(result.markers!==3)throw problem('decode');
  if(strip&&(wide||part!==7)){
   // Decode the first and last stamped tenths as well as the usual three points.
   // A successful seek alone cannot prove that the adjacent clip boundaries survived.
   for(const [bin,seeks] of [[0,[.025,0,.065]],[299,[29.975,29.94,29.995]]]){
    // Some MP4 timelines have a shifted first presentation timestamp. Retry
    // the same edge of the same stored clip, never an adjacent timecode.
    const exact=()=>{const bits=read();return bits===part*512+bin?bits:-1};
    let matched=false;
    for(const sec of seeks){
     check(signal);
     if(okMark(await verifyPoint(video,sec,part,exact,signal))){matched=true;break}
    }
    if(!matched)throw problem('seam');
   }
  }
 }finally{
  result.detail=marks.join('.');
  video.pause();video.removeAttribute('src');video.load();URL.revokeObjectURL(url);canvas.width=1;
 }
}
