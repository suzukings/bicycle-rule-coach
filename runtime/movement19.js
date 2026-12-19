// SPDX-License-Identifier: MIT
// Optional device-speed estimates, kept only in this session. Unknown is always quiet.
// A sighting is face landmarks in the camera. Gaze and rider identity are not inferred.
(function(root){
'use strict';
class Reminder {
 constructor(){this.last=-Infinity;this.quietUntil=0;this.reset()}
 reset(){this.moving=false;this.since=null;this.fix=-Infinity;this.count=0;this.clearFace()}
 clearFace(){this.eyes=null;this.seen=-Infinity;this.latched=false}
 touch(t){this.quietUntil=t+4500;this.eyes=null}
 speed(ms,accuracy,t){
  if(!Number.isFinite(ms)||ms<0||!Number.isFinite(accuracy)||accuracy<=0||accuracy>25||
     t<=this.fix||t-this.fix>3500)this.reset();
  if(!Number.isFinite(ms)||ms<1.0||!Number.isFinite(accuracy)||accuracy<=0||accuracy>25){this.reset();return}
  this.fix=t;
  if(ms<1.5&&!this.moving){this.count=0;this.since=null;return}
  if(this.since===null)this.since=t;
  this.count++;
  if(this.count>=3&&t-this.since>=2000)this.moving=true;
 }
 active(t){return this.moving&&t>=this.fix&&t-this.fix<=3000&&t>=this.quietUntil}
 see(kind,t,ready){
  if(!this.active(t)){this.eyes=null;return false}
  if(kind!=='eyes'){
   this.eyes=null;
   if(kind==='absent'&&t-this.seen>=2000)this.latched=false;
   return false;
  }
  if(this.eyes===null||t-this.seen>1200)this.eyes=t;
  this.seen=t;
  if(this.latched||!ready||t-this.eyes<1250||t-this.last<60000)return false;
  this.last=t;this.latched=true;return true;
 }
}
function connect({signal,enabled,canSpeak,play,stop}){
 if(!enabled||signal.aborted||!navigator.geolocation)return ()=>{};
 const gate=new Reminder(),now=()=>performance.now();
 let key,closed=false;
 const touch=()=>{gate.touch(now());stop()};
 const reset=()=>{gate.reset();stop()};
 const update=p=>{
  if(closed)return;
  const age=Date.now()-p.timestamp;
  if(!Number.isFinite(age)||age< -500||age>2200||document.hidden)return reset();
  gate.speed(p.coords.speed,p.coords.accuracy,now()-Math.max(0,age));
  if(!gate.active(now()))stop();
 };
 const off=()=>{
  if(closed)return;
  closed=true;clearInterval(timer);reset();
  if(key!==undefined)navigator.geolocation.clearWatch(key);
  for(const event of events)document.removeEventListener(event,touch,true);
  document.removeEventListener('visibilitychange',hidden);
 };
 const hidden=()=>{if(document.hidden)off()};
 const events=['pointerdown','pointermove','pointerup','touchstart','touchmove','touchend','keydown','keyup','input','click','wheel'];
 for(const event of events)document.addEventListener(event,touch,{capture:true,passive:true});
 const timer=setInterval(()=>{if(!gate.active(now()))stop()},350);
 document.addEventListener('visibilitychange',hidden);
 signal.addEventListener('abort',off,{once:true});
 try{key=navigator.geolocation.watchPosition(update,reset,{enableHighAccuracy:true,timeout:8000,maximumAge:0})}catch{off()}
 return kind=>{if(!closed&&!document.hidden&&gate.see(kind,now(),canSpeak()))play()};
}
root.MMReminder19={Reminder,connect};
})(globalThis);
