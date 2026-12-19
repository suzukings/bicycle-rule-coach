// SPDX-License-Identifier: MIT
// Live surfaces are isolated from the chart encoder. Never retain footage or use a microphone.
import {check,problem,wait,guard} from './check19-core.mjs';
async function announce(signal){
 const a=new Audio(new URL('./camera-check19.m4a',import.meta.url).href);
 try{
  const end=new Promise((resolve,reject)=>{a.onended=resolve;a.onerror=()=>reject(problem('permission'))});
  await guard(Promise.all([a.play(),end]),11000,signal,'permission');
  check(signal);
 }finally{a.pause();a.removeAttribute('src');a.load()}
}
function close(stream){for(const t of stream.getTracks())t.stop()}
async function start(facing,signal,items,host){
 check(signal);
 let abandoned=false,stream;
 const pending=navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{exact:facing},
  width:{ideal:1920},height:{ideal:1080},frameRate:{ideal:30}}});
 pending.then(s=>{if(signal.aborted||abandoned)close(s)},()=>{});
 try{stream=await guard(pending,40000,signal)}
 catch(e){abandoned=true;pending.then(close,()=>{});throw e}
 const track=stream.getVideoTracks()[0],video=document.createElement('video');
 const item={side:facing==='user'?'inner':'outer',track,video,stream,count:0,stamp:-1,gap:0,last:0,frame:null,previous:null};
 items.push(item);check(signal);
 if(!track||track.getSettings?.().facingMode!==facing)throw problem('wrongCamera');
 video.playsInline=true;video.muted=true;video.autoplay=true;video.disablePictureInPicture=true;
 video.setAttribute('playsinline','');video.setAttribute('webkit-playsinline','');video.setAttribute('aria-hidden','true');
 host.append(video);video.srcObject=stream;
 await guard(video.play(),6800,signal,'stalled');
 check(signal);
 return item;
}
export function monitor(x,begin){
 const v=x.video;
 x.last=begin;x.gap=0;
 // A timestamp on an iPhone camera feed may repeat. Read all available counters
 // independently. One poll can contribute at most one observed update.
 let stamp=-1,presented=-1,changedTime=false,changedCount=false;
 function frame(_now,m){
  if(x.closed)return;
  if(x.onFresh&&((stamp>=0&&Number.isFinite(m?.mediaTime)&&m.mediaTime>stamp)||
      (presented>=0&&Number.isFinite(m?.presentedFrames)&&m.presentedFrames>presented)))x.onFresh(performance.now());
  if(Number.isFinite(m?.mediaTime)&&m.mediaTime>stamp){
   changedTime=changedTime||stamp>=0;stamp=m.mediaTime;
  }
  if(Number.isFinite(m?.presentedFrames)&&m.presentedFrames>presented){
   changedCount=changedCount||presented>=0;presented=m.presentedFrames;
  }
  subscribe();
 }
 function subscribe(){
  try{if(v.requestVideoFrameCallback)x.frame=v.requestVideoFrameCallback(frame)}catch{}
 }
 subscribe();
 const tiny=document.createElement('canvas');tiny.width=25;tiny.height=15;
 const ctx=tiny.getContext('2d',{willReadFrequently:true});
 let change=begin,lit=begin,valid=begin,lastTime=-1,displayed=-1,decoded=-1,drawn=false;
 const counts=x.counts={ready:0,presented:0,counter:0,pixels:0};
 x.dispose=()=>{
  x.previous?.fill(0);x.previous=null;tiny.width=1;tiny.height=1;
  if(x.frame!==null)try{v.cancelVideoFrameCallback?.(x.frame)}catch{}
 };
 x.poll=t=>{
  let counter=false;
  try{
   const q=v.getVideoPlaybackQuality?.();
   const n=q?.totalVideoFrames-(q?.droppedVideoFrames||0)-(q?.corruptedVideoFrames||0);
   if(Number.isFinite(n)&&n>=0&&n>displayed){counter=displayed>=0;displayed=n}
  }catch{}
  try{
   const n=v.webkitDecodedFrameCount;
   if(Number.isFinite(n)&&n>=0&&n>decoded){counter=counter||decoded>=0;decoded=n}
  }catch{}
  const clock=v.currentTime;
  const clockAdvanced=Number.isFinite(clock)&&lastTime>=0&&clock>lastTime;
  if(Number.isFinite(clock))lastTime=clock;
  const byTime=changedTime,byCount=changedCount;
  changedTime=changedCount=false;
  if(!ctx)return 'unreadable';
  if(v.readyState>=2&&v.videoWidth>0&&v.videoHeight>0){
   let next;
   try{
    ctx.drawImage(v,0,0,25,15);
    next=ctx.getImageData(0,0,25,15).data;
   }catch{return 'unreadable'}
   finally{ctx.clearRect(0,0,25,15)}
   let sum=0,diff=0,changed=0;
   for(let j=1;j<next.length;j+=4){
    sum+=next[j];
    if(x.previous){const d=Math.abs(next[j]-x.previous[j]);diff+=d;if(d>0)changed++}
   }
   x.previous?.fill(0);x.previous=next;
   drawn=true;valid=t;
   const motion=diff>50&&changed>=5,bright=sum>375*12;
   if(bright)lit=t;
   if(motion)change=t;
   // The playback clock alone can keep advancing on a frozen frame. Pixels are
   // an independent freshness check even when the browser reports new frames.
   const source=byTime?'ready':byCount?'presented':counter?'counter':motion&&clockAdvanced?'pixels':'';
   if(source){
    // With no new presentation callback, use an independently advanced counter or pixels.
    if(!byTime&&!byCount)x.onFresh?.(t);
    counts[source]++;x.count++;
    x.gap=Math.max(x.gap,t-x.last);x.last=t;
   }
  }
  if(t-valid>1100)return 'unready';
  if(t-lit>2000)return 'dark';
  if(t-change>2400)return 'frozen';
  if(t-x.last>1100&&(!drawn||t-lit<1100))return 'stalled';
  return '';
 };
}
// Report the source that supplied the most updates. No sensor values are logged.
function method(items){
 const priority=['ready','presented','counter','pixels'];
 return items.map(x=>priority.reduce((a,b)=>x.counts[a]>=x.counts[b]?a:b)).sort((a,b)=>priority.indexOf(b)-priority.indexOf(a))[0];
}

export async function runCamera(host,r,signal,tick){
 if(!navigator.mediaDevices?.getUserMedia)throw problem('noapi');
 const items=[];
 function release(){
  for(const x of items){
   x.closed=true;x.dispose?.();
   close(x.stream);x.video.pause();x.video.srcObject=null;x.video.remove();
  }
 }
 signal.addEventListener('abort',release,{once:true});
 try{
  check(signal);r.detail='sound';tick('sound',1,0);await announce(signal);check(signal);
  tick('open',1,0);r.detail=(r.mode==='inner'?'inner':'outer')+'_open';
  await start(r.mode==='inner'?'user':'environment',signal,items,host);
  if(r.mode==='dual'){
   r.detail='inner_open';await start('user',signal,items,host);
   const [a,b]=items.map(x=>x.track);
   const id=a.getSettings().deviceId;
   if((id&&id===b.getSettings().deviceId)||(a.id&&a.id===b.id)){r.detail='duplicate';throw problem('noPair')}
  }
  function inactive(){
   for(const x of items){
    if(x.track.readyState!=='live')return x.side+'_ended';
    if(x.track.muted)return x.side+'_muted';
    if(x.video.paused)return x.side+'_paused';
   }
   return '';
  }
  // Give transient start-up mutes a bounded settling period. Once both streams
  // are running, any interruption still fails immediately. Never reopen a camera.
  await wait(350,signal);check(signal);
  const until=performance.now()+1250;
  let state=inactive();
  while(state&&!state.endsWith('_ended')&&performance.now()<until){
   await wait(100,signal);check(signal);state=inactive();
  }
  if(state){r.detail=state;throw problem(items.length===2?'noPair':'ended')}
  r.detail=r.mode+'_running';
  const begin=performance.now();
  for(const x of items)monitor(x,begin);
  r.width=items[0].video.videoWidth;r.height=items[0].video.videoHeight;
  while(r.elapsed_ms<10000){
   check(signal);
   const t=performance.now();r.elapsed_ms=Math.round(t-begin);
   const issue=inactive();
   if(issue){r.detail=issue;throw problem(items.length===2?'noPair':'ended')}
   for(const x of items){
    const status=x.poll(t);
    r.gap_ms=Math.max(r.gap_ms,Math.round(x.gap),Math.round(t-x.last));
    if(status){r.detail=x.side+'_'+status;throw problem(status==='dark'?'lowLight':'stalled')}
   }
   r.width=items[0].video.videoWidth;r.height=items[0].video.videoHeight;
   r.frames=items[0].count;r.frames2=items[1]?.count||0;
   if(items.length===2)r.sync_ms=Math.max(r.sync_ms,Math.round(Math.abs(items[0].last-items[1].last)));
   tick('live',1,r.elapsed_ms);
   if(r.elapsed_ms<10000)await wait(80,signal);
  }
  check(signal);
  const issue=inactive();
  if(issue){r.detail=issue;throw problem(items.length===2?'noPair':'ended')}
  r.outcome=!r.width||!r.height||items.some(x=>x.count<20)||r.gap_ms>750?'partial':'ok';
  if(r.outcome==='ok')r.detail=r.mode+'_'+method(items);
 }finally{signal.removeEventListener('abort',release);release()}
}
