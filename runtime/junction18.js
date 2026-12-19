// MichiMimi r18. Inputs are image-space observations, not distances or right of way.
(function(root){
'use strict';
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const levels={cycle:91,walker:91,approach:44,side:64,chairSide:64,hook:93,cross:93,cut:93,second:76,again:76,exit:38,straight:43,left:56,right:56,uncertain:45,chairTurn:56};
const titles={cycle:['脇道から来る自転車','Bicycle from a side street'],walker:['夕暮れの歩行者','Pedestrian at dusk'],
 approach:['交差点に接近','Approaching a junction'],side:['信号の見えない交差点・T字路','Side street or T-junction'],hook:['左折車の巻き込み','Left-turn conflict'],cross:['対向右折車と直進の交錯','Oncoming turn across your path'],cut:['車の横切り','Vehicle crossing'],second:['二段階右折・向きを変更','Two-stage turn · change of view'],again:['正面の信号を再確認','Recheck the new signal'],exit:['通過後の周囲確認','Beyond the junction'],straight:['直進の可能性','Possible straight movement'],left:['左折の可能性','Possible left turn'],right:['右折の可能性','Possible right turn'],uncertain:['方向を特定できません','Direction uncertain'],phone:['顔と両目の位置を検出','Face and eye positions detected'],single:['内カメラは開始時のみ','Initial check only'],lost:['内カメラの確認中断','Front check interrupted'],chairTurn:['向きを変更','Changing direction'],chairSide:['脇道で左右確認','Check both ways']
};
function phrase(key,en=false){return root.MMclips18.lines[key][en?1:0]}
function title(key,en=false){return titles[key][en?1:0]}
// Mask moving objects when reading the background. Median lateral motion from both halves.
function flowReader(){
 let prev,when,dimensions;
 function clear(){prev=null;when=dimensions=undefined}
 function step(image,at,items=[]){
  const W=96,H=54,{data,width,height}=image, p=new Uint8Array(W*H);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   const i=(Math.floor((y+.5)*height/H)*width+Math.floor((x+.5)*width/W))*4;
   p[y*W+x]=(data[i]+2*data[i+1]+data[i+2])>>2;
  }
  const q=prev,last=when,dim=width*1e4+height,reset=dimensions!==dim;
  prev=p;when=at;dimensions=dim;
  if(!q||reset||at-last>950||at<=last)return 'unknown';
  const mask=items.filter(o=>['person','bicycle','vehicle'].includes(o.kind)&&o.bbox?.length===4).map(({bbox:[x,y,w,h]})=>[x*W/width-3,y*H/height-3,(x+w)*W/width+3,(y+h)*H/height+3]);
  let l=[],r=[];
  for(let y=10;y<=42;y+=8)for(let x=13;x<=83;x+=10){
   if(mask.some(b=>x>b[0]&&y>b[1]&&x<b[2]&&y<b[3]))continue;
   let best=1e6,alt=1e6,dx=0,dy=0;
   for(let u=-8;u<=8;u++)for(let v=-3;v<=3;v++){
    let sum=0;
    for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){
     const i=(y+a)*W+x+b;sum+=Math.abs(p[i+v*W+u]-q[i]);
    }
    if(sum<best){alt=best;best=sum;dx=u;dy=v}else alt=Math.min(alt,sum);
   }
   if(best<565&&alt>best*1.12+18&&Math.abs(dy)<3)(x<48?l:r).push(dx);
  }
  if(Math.min(l.length,r.length)<5)return 'unknown';
  const med=a=>a.sort((a,b)=>a-b)[a.length>>1];
  const a=med(l),b=med(r),flow=(a+b)/2;
  if(a===0&&b===0&&[...l,...r].filter(x=>x===0).length>=(l.length+r.length)*.72)return 'still';
  if(a<=-1&&b>=1)return 'straight';
  return a>0&&b>0&&flow>=2?'left':a<0&&b<0&&flow<=-2?'right':'unknown';
 }
 return {step,clear};
}
// Look for an opening through the road margins, a far boundary or repeated crossing paint.
// A missing traffic light by itself is never enough evidence of a junction.
function markings(frame){
 const {width:w,height:h,data}=frame;
 if(w<96||h<64||data?.length!==w*h*4)return {};
 function sample(x,y){
  const i=(Math.floor(y*h)*w+Math.floor(x*w))*4;
  const a=data[i],b=data[i+1],c=data[i+2];
  const lum=(a+b*2+c)/4,neutral=Math.max(a,b,c)-Math.min(a,b,c)<36;
  return {lum,neutral};
 }
 const road=[];
 for(let j=0;j<4;j++)for(let i=0;i<7;i++){
  const p=sample(.34+i*.05,.74+j*.041);
  if(p.neutral&&p.lum>32&&p.lum<204)road.push(p.lum);
 }
 if(road.length<9)return {};
 const ref=road.sort((a,b)=>a-b)[road.length>>1];
 function similar(x,y){const p=sample(x,y);return p.neutral&&Math.abs(p.lum-ref)<28}
 function fraction(y,x0,x1){let n=0;for(let x=0;x<16;x++)n+=similar(x0+(x+.5)*(x1-x0)/16,y);return n/16}
 let zebra=0,approach=false,opening=false,tee=false;
 for(let j=0;j<27;j++){
  const y=.43+j*.015;
  let n=0,runs=0,prev=false;
  for(let i=0;i<64;i++){
   const p=sample(.15+i*.011,y),paint=p.neutral&&p.lum>Math.max(ref+49,158);
   if(paint)n++;if(paint&&!prev)runs++;prev=paint;
  }
  if(n>=12&&n<47&&runs>=4&&runs<=13)zebra++;
  if(y>.69||fraction(y,.24,.76)<.76)continue;
  const side=(l,r)=>fraction(y,l,r)>.8&&fraction(y+.037,l,r)>.74&&fraction(y+.137,l,r)<.48&&fraction(y-.065,l,r)<.59;
  const a=side(.03,.21),b=side(.79,.97);
  const ends=fraction(y-.07,.32,.68)<.38&&fraction(y-.095,.32,.68)<.46;
  if(a&&b&&ends)tee=true;
  if(a||b){approach=true;if(a&&b||ends||zebra>=2)opening=true}
 }
 return {tee,opening:opening||(approach&&zebra>=2),zebra:zebra>=2};
}
function observe(items,w,h,mark={}){
 const all=items.filter(o=>!o.tentative&&o.bbox?.length===4&&o.bbox.every(Number.isFinite)&&o.bbox[2]>0&&o.bbox[3]>0);
 const signals=all.filter(o=>o.kind==='signal'&&o.bbox[1]<h*.72);
 const lamp=signals.length===1?signals[0]:null;
 const single=lamp&&!lamp.multipleHeads&&!lamp.multipleColors&&(!lamp.signalContext||lamp.signalContext==='single')&&['red','yellow','green'].includes(lamp.color);
 const stop=all.some(o=>o.kind==='sign'&&['stop','text-stop'].includes(o.cue));
 const cars=all.filter(o=>o.kind==='vehicle'&&(o.score??1)>.4).map(({bbox:[x,y,a,b]})=>({x:(x+a/2)/w,width:a/w,height:b/h,foot:(y+b)/h})).filter(c=>c.foot>.32&&c.width>.045&&c.width<.84&&c.height>.065);
 const people=all.some(o=>['person','bicycle'].includes(o.kind)&&o.bbox[1]+o.bbox[3]>.35*h&&o.bbox[0]<.74*w&&o.bbox[0]+o.bbox[2]>.26*w);
 const near=all.filter(o=>['person','bicycle'].includes(o.kind)&&o.bbox[1]+o.bbox[3]>.48*h&&o.bbox[0]<.73*w&&o.bbox[0]+o.bbox[2]>.27*w);
 const person=near.some(o=>o.kind==='person'&&!o.rider),bike=near.some(o=>o.kind==='bicycle'||o.rider);
 return {person,bike,lamp:single?lamp.color:'',signal:!!signals.length,confused:signals.length>0&&!single,side:!!(mark.opening||mark.tee||stop),zebra:!!mark.zebra,tee:!!mark.tee,stop,cars,people};
}
// Use only tracks with one consistent association. No claim about turn indicators or driver intent.
function project(track,straight,chair){
 if(track.length!==3)return '';
 const [a,b,c]=track,dt=c.t-a.t;
 if(dt<320||dt>1650||c.t<=b.t||b.t<=a.t)return '';
 const shift=(a.x-c.x),v=shift/dt;
 if(a.x-b.x<.008||b.x-c.x<.008||shift<.047||shift>.39||c.x<.3||c.x>.9)return '';
 if(Math.abs((a.x-b.x)/(b.t-a.t)-(b.x-c.x)/(c.t-b.t))>.0006)return '';
 const projected=c.x-c.width/2-v*Math.min(650,dt*.87);
 if(projected>.57||c.x+c.width/2<.39)return '';
 const depth=c.height/a.height,near=a.foot>.65&&a.height>.18;
 if(near&&a.x>.46&&a.x<.9&&c.foot>.53&&depth>.69&&depth<1.14)return chair?'cut':'hook';
 if(straight&&a.x>.56&&a.foot<.65&&depth>=1.14&&c.foot-a.foot>.038)return chair?'cut':'cross';
 return depth>.82&&c.foot>.46?'cut':'';
}
function guide(mode='bicycle'){
 const chair=mode==='wheelchair';
 let walkers,cycles,last,seenAt,start,frames,first,track,issued,heading,history,phase,secondAt,headCount,afterTurn,lastAlert,entered,hadSignal,hadSide,stopped,conflictAt,prevCar,continued,changed,exitSince,frontier;
 function clear(){
  walkers=cycles=0;last=seenAt=first=secondAt=exitSince=null;frames=0;start=null;track=[];history=[];issued=new Set();
  phase='search';heading='unknown';headCount=0;afterTurn=0;lastAlert=-Infinity;entered=hadSignal=hadSide=stopped=changed=false;conflictAt=-Infinity;prevCar=null;continued=0;frontier=0;
 }
 clear();
 function resetView(){track=[];prevCar=null;}
 function step(o,t,motion='unknown',base={},busy=false){
  if(!Number.isFinite(t)||['stale','dark'].includes(base.key)){clear();return}
  if(last!==null&&(t<=last||t-last>1050))clear();
  last=t;
  if(phase==='cooldown'){
   if(t-exitSince<3000)return;
   clear();last=t;
  }
  history.push({m:motion,t});history=history.filter(f=>t-f.t<=5400);
  const seq=history.map(f=>f.m),lastN=(tag,k)=>seq.length>=k&&seq.slice(-k).every(x=>x===tag);
  const forward=lastN('straight',3),pan=motion==='left'||motion==='right';
  if(o.lamp||o.side||o.zebra||o.confused){
   if(!frames)first=t;
   seenAt=t;frames++;hadSignal||=o.signal;hadSide||=o.side;
  }else if(start===null&&seenAt!==null&&t-seenAt>620){frames=0;hadSignal=hadSide=false}
  if(start===null&&frames>=3&&t-first>=440){start=t;phase='approach'}
  if(pan||o.cars.length!==1||motion==='unknown'){resetView()}
  else{
   const c=o.cars[0];
   if(prevCar&&(Math.abs(prevCar.x-c.x)>.205||Math.abs(prevCar.foot-c.foot)>.155||c.height/prevCar.height>1.55||c.height/prevCar.height<.62))track=[];
   prevCar=c;track.push({...c,t});if(track.length>3)track.shift();
  }
  if(start===null)return;
  if(t-start>125000||t-seenAt>8000&&phase!=='second'){clear();return}
  const side=hadSide&&!hadSignal;
  walkers=o.person?walkers+1:0;cycles=o.bike?cycles+1:0;
  const blocked=o.confused||o.stop||['red','yellow'].includes(o.lamp)||['red','yellow','ambiguous','blocked17','wait17','recheck17','mixed','stop'].includes(base.key);
  const conflict=project(track,forward,chair);
  if(conflict)conflictAt=t;
  const actions=[];
  if(conflict)actions.push(conflict);
  if(phase==='second'){
   if(motion==='left'&&lastN('left',2)){clear();return}
   headCount=o.lamp&&!pan?headCount+1:0;
   if(!issued.has('second')&&t-secondAt<=6500)actions.push('second');
   else if(issued.has('second')&&headCount>=3&&t-secondAt>=2200)actions.push('again');
   if(headCount>=3&&o.lamp==='green'&&forward&&!blocked&&t-secondAt>2500&&issued.has('again')){
    phase='crossing';continued=0;heading='right';entered=true;
   }
   if(t-secondAt>60000){clear();return}
  }else{
   if(forward&&!blocked&&!o.people&&!o.tee)frontier++;else frontier=0;
   if(frontier>=2&&!blocked&&!o.people&&!o.tee){phase='crossing';entered=true}
   if(entered&&lastN('still',2))stopped=true;
   if(blocked&&!pan&&!entered){stopped=false;continued=0;heading='unknown'}
   if(lastN('right',2)&&hadSignal&&entered&&!chair&&(stopped||t-seenAt>=500)&&!seq.slice(-5).includes('left')){
    phase='second';secondAt=t;headCount=0;heading='right';issued.delete('again');resetView();actions.push('second');changed=true;
   }else{
    if(pan){continued=0;afterTurn=0}
    if(motion==='straight'&&!blocked)continued++;else continued=0;
    const recent=seq.slice(-8),before=recent.slice(0,-1);
    const turn=recent.includes('left')&&recent.includes('right')?'mixed':before.slice(-2).every(x=>x==='left')?'left':before.slice(-2).every(x=>x==='right')?'right':'';
    if(motion==='straight'&&turn&&turn!=='mixed'&&before.includes('straight')&&entered){
     heading=turn;changed=true;afterTurn=t;
    }else if(turn==='mixed'){heading='unknown';afterTurn=0}
    else if(!changed&&lastN('straight',5)&&!o.tee&&t-start>=1050)heading='straight';
    if(o.tee)heading='unknown';
    if(side)actions.push(chair?'chairSide':'side');
    else if(t-start<1700&&t-seenAt<520&&!pan&&(forward||o.zebra||o.lamp))actions.push('approach');
    if(entered&&continued>=5&&t-seenAt>=1450&&t-start>=2100&&!o.signal&&!o.side&&!o.zebra&&!o.people&&!o.cars.length){
     actions.unshift('exit');
     if(t-seenAt>4400){phase='cooldown';exitSince=t}
    }else if(afterTurn&&t-afterTurn<=1500)actions.push(chair?'chairTurn':heading);
    else if(heading==='straight'&&forward&&!side&&t-seenAt<1100&&t-start>2200)actions.push('straight');
    else if(!changed&&!side&&t-start>3400&&heading==='unknown'&&t-seenAt<800&&!pan&&!stopped)actions.push('uncertain');
   }
  }
  // Never replay stale directions or suggest that the road has cleared.
  if(blocked)return;
  if(o.people){
   const key=cycles>=2&&side?'cycle':walkers>=2?'walker':null;
   if(key&&!issued.has(key)&&!base.say&&!busy&&(base.priority||0)<86&&t-lastAlert>=1800){
    issued.add(key);lastAlert=t;return key;
   }
   return;
  }
  if(!actions.length)return;
  for(const key of actions){
   if(!key||issued.has(key)||!levels[key])continue;
   const urgent=['cut','hook','cross'].includes(key);
   if(urgent&&['cut','hook','cross'].some(k=>issued.has(k)))continue;
   if(urgent){
    if((base.priority||0)>=94||busy==='urgent')return;
   }else if(busy||base.say||(base.priority||0)>=70||o.cars.length||t-lastAlert<2400||t-conflictAt<2500)return;
   issued.add(key);lastAlert=t;
   if(key==='exit'){phase='cooldown';exitSince=t}
   return key;
  }
 }
 return {step,clear,get phase(){return phase},get heading(){return heading}};
}
function combine(key,base,en){
 if(!key)return base;
 const msg=phrase(key,en);
 return {key:'junction-'+key,priority:levels[key],text:title(key,en)+'\n'+msg,say:msg};
}
const api={observe,markings,guide,flowReader,phrase,title,combine,project};
root.MMJ18=api;
if(typeof module==='object')module.exports=api;
})(globalThis);
