// Simultaneous road/user cameras are optional. Keep only transient boxes and timestamps.
// The lens must physically face behind the rider. Image growth is not a distance reading.
(function(root){
'use strict';
const J=root.MMJ18;
const sameClass=(a,b)=>a===b&&['Car','Moto'].includes(a);
function backTracker(){
 let q=[],last=-Infinity,dim='',kind='';
 function clear(){q=[];last=-Infinity;dim='';kind=''}
 function current(now){return Number.isFinite(now)&&now-last<=970&&now>=last?kind:''}
 function read(items,w,h,t,motion='still'){
  const arr=items.filter(a=>a.kind==='vehicle'&&a.score>=.49&&!a.tentative&&a.bbox?.length===4&&a.bbox.every(Number.isFinite));
  if(!(w>0&&h>0&&Number.isFinite(t))||arr.length!==1||!['still','straight'].includes(motion)){clear();return ''}
  if(dim!==w+'/'+h||t-last>1020||t<=last)clear();
  dim=w+'/'+h;
  const a=arr[0],[x,y,b,c]=a.bbox,center=(x+b/2)/w,foot=(y+c)/h;
  if(x<1||y<1||x+b>w-1||y+c>h-1||b/w<.036||c/h<.083||c/h>.78||b/w>.78||foot<.32||center<.065||center>.935){clear();return ''}
  const tag=a.score>=.61&&['Car','Moto'].includes(a.motor)?a.motor:'Any';
  const p={center,foot,b:b/w,c:c/h,t,tag};
  const r=q.at(-1);
  if(r&&(Math.abs(center-r.center)>.11||Math.abs(foot-r.foot)>.125||p.c/r.c>1.53||p.b/r.b>1.55||p.c/r.c<.87||p.b/r.b<.85))q=[];
  last=t;kind='';q.push(p);if(q.length>3)q.shift();
  if(q.length!==3)return '';
  const [u,v,z]=q;
  if(t-u.t<500||t-u.t>2020||z.foot<u.foot+.015||z.c<.14||z.b<.058)return '';
  const grows=(l,r)=>r.c*r.b>l.c*l.b*1.08&&r.c>l.c*.98&&r.b>l.b*.96;
  if(!grows(u,v)||!grows(v,z)||z.c<u.c*1.15||z.b<u.b*1.09||z.b*z.c<u.b*u.c*1.42)return '';
  if(Math.abs(z.center-u.center)>.16||Math.abs((z.center-v.center)-(v.center-u.center))>.065)return '';
  kind=sameClass(u.tag,v.tag)&&sameClass(v.tag,z.tag)?z.tag:'Any';
  return kind;
 }
 return {read,clear,current};
}
const titles={bothCar:['前に歩行者・後ろに車','Person ahead and car behind'],bothMoto:['前に歩行者・後ろにバイク','Person ahead and motorcycle behind'],bothAny:['前後の接近に注意','Possible hazards ahead and behind'],backCar:['後方から車が接近する可能性','Possible car behind'],backMoto:['後方からバイクが接近する可能性','Possible motorcycle behind'],backAny:['後方の車両に注意','Possible vehicle behind'],urgentPed:['進路に歩行者','Pedestrian in your path'],edgePed:['歩行者との間隔に注意','Leave room for pedestrians'],lane:['通行帯をふさぐ車','Obstructed cycle lane'],blockedView:['後方の視界なし','Rear view unavailable'],restart:['止まった後の確認','Check before restarting']};
const danger={urgentPed:96,edgePed:89,backCar:78,backMoto:78,backAny:78,bothCar:94,bothMoto:94,bothAny:94};
const title=(id,en)=>titles[id]?.[en?1:0]||J.title(id,en);
const describe=(id,en)=>({key:'safety-'+id,text:title(id,en)+'\n'+J.phrase(id,en),priority:danger[id],say:J.phrase(id,en)});
function risk(items,w,h,base){
 const ppl=items.filter(o=>o.kind==='person'&&!o.rider&&!o.tentative&&o.score>=.48&&o.bbox?.length===4&&o.bbox.every(Number.isFinite));
 let level=0;
 for(const a of ppl){
  const [x,y,b,c]=a.bbox,center=(x+b*.5)/w,end=(y+c)/h;
  if(!(b>0&&c/h>.11&&end>.39&&center>.015&&center<.985))continue;
  const mid=x/w<.64&&(x+b)/w>.36;
  const entering=/(crossingLeft|crossingRight|path-person)/.test(base.key||'');
  if((mid&&c/h>=.42&&end>.72)||(entering&&end>.66&&c/h>=.26))return 3;
  if((mid&&end>.47)||entering)level=2;
  else if(end>.56&&c/h>.18&&center>.08&&center<.92)level=Math.max(level,1);
 }
 return level;
}
// One voice per scene. Do not wait for a rear estimate or announce that the way is clear.
function control(){
 let last,previous,n,lastLevel,lastRear,quiet,first,lastCombined,lastUrgent;
 function clear(){last=previous=lastLevel=n=0;first=-Infinity;quiet=lastRear=lastCombined=lastUrgent=-Infinity}
 clear();
 function step(items,w,h,t,rear,base={},audio={}){
  if(!Number.isFinite(t)||['stale','dark'].includes(base.key)){clear();return {}}
  if(t<=last||t-last>1100){lastLevel=n=previous=0}
  last=t;
  const level=risk(items,w,h,base);
  if(!level){if(t-previous>1500)lastLevel=0;n=0}else{previous=t;n++}
  const critical=['red','yellow','ambiguous','stop','text-stop','no-entry'].includes(base.key);
  const wait=['blocked17','wait17','recheck17','mixed'].includes(base.key);
  const crossing=/^(crossing|path-person|larger)/.test(base.key||'');
  const imminent=level===3&&(n>=2||crossing);
  const noInterrupt=audio.busy&&(audio.priority>=95||audio.locked);
  const both=level>=2&&n>=2&&rear;
  const event=id=>({id,replace:true});
  if(critical||noInterrupt)return {};
  if(imminent&&lastLevel!==3&&t-lastUrgent>=4600){
   lastLevel=3;lastUrgent=t;first=t;quiet=t+5400;
   return event('urgentPed');
  }
  if(both&&!imminent&&t-lastCombined>=9000&&lastLevel!==3&&!(audio.busy&&audio.priority>=93)){
   lastCombined=lastRear=t;lastLevel=2;first=t;quiet=t+8200;
   return event('both'+rear);
  }
  if(t<quiet&&((level&&!crossing&&(!wait||lastLevel>1))||(!level&&!wait&&(base.priority||0)<80)))return {hush:true};
  if(wait||crossing||(base.priority||0)>=92)return {};
  if(level&&n>=2&&!wait&&!(audio.busy&&audio.priority>=85)&&t-first>9000&&lastLevel<level){
   first=t;lastLevel=level;quiet=t+5300;return event('edgePed');
  }
  if(rear&&!level&&t-previous>1000&&!wait&&!base.say&&(base.priority||0)<75&&t-lastRear>=10000&&!audio.busy){
   lastRear=t;quiet=t+4300;return event('back'+rear);
  }
  return {};
 }
 return {step,clear};
}
function rearMonitor(opt){
 const tracker=backTracker(),flow=J.flowReader();
 let model,off=false,epoch=0,running=false,at=-Infinity,c=null,g=null;
 const clear=()=>{epoch++;tracker.clear();flow.clear();at=-Infinity};
 function end(){if(off)return;off=true;clear();model?.dispose();if(c)c.width=c.height=1;opt.signal.removeEventListener('abort',end)}
 function fail(){if(off)return;end();opt.report(false)}
 async function start(){
  if(off||opt.signal.aborted)return;
  opt.signal.addEventListener('abort',end,{once:true});
  try{
   c=document.createElement('canvas');g=c.getContext('2d',{willReadFrequently:true,alpha:false});
   model=await opt.create();
   if(off||opt.signal.aborted){model.dispose();return}
   if(!g)return fail();
   opt.report(true);
  }catch{fail()}
 }
 async function sample(video,now){
  if(!model||off||running||opt.disabled()||now-at<470)return;
  running=true;at=now;const token=epoch;
  try{
   const u=video.videoWidth,v=video.videoHeight;
   if(!u||!v||video.readyState<2||video.paused){clear();return}
   const s=320/Math.max(u,v),w=Math.round(u*s),h=Math.round(v*s);
   c.width=w;c.height=h;
   g.drawImage(video,0,0,w,h);
   const px=g.getImageData(0,0,w,h);
   const items=await model.detect(c);
   if(off||token!==epoch||opt.disabled())return;
   if(performance.now()-now>510){clear();return}
   const quality=items.some(o=>o.kind==='person'&&o.bbox[3]>.67*h&&o.bbox[2]>.28*w);
   if(quality){clear();return}
   tracker.read(items,w,h,now,flow.step(px,now,items));opt.observed?.();
  }catch{fail()}finally{if(c)g?.clearRect(0,0,c.width,c.height);running=false}
 }
 return {start,sample,clear,end,current:t=>off||opt.disabled()?'':tracker.current(t)};
}
function lightGate(){
 let hold=false,clean=0,first=0,previous=-Infinity,lastVoice=-Infinity;
 function read(dark,t){
  if(t<=previous||t-previous>1100)clean=0;
  previous=t;
  if(dark!==false){
   clean=0;hold=true;
   if(t-lastVoice>=16000){lastVoice=t;return 'warn'}
   return 'hold';
  }
  if(!hold)return 'ok';
  if(!clean++)first=t;
  if(clean<4||t-first<1200)return 'hold';
  hold=false;return 'ok';
 }
 return {read};
}
root.MMSafety18={lightGate,backTracker,risk,control,title,describe,rearMonitor};
})(globalThis);
