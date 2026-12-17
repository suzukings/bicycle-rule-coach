// SPDX-License-Identifier: MIT
// Frame-level cues, never a right of way, lane, distance or a prediction.
// Traffic Order art. 2 (including flashing lights, arrows and yellow exceptions)
// https://laws.e-gov.go.jp/law/335CO0000000270
// https://www.npa.go.jp/bureau/traffic/bicycle/portal/rule.html
// https://www.npa.go.jp/bureau/traffic/anzen/tokuteikogata.html
// https://www.npa.go.jp/bureau/traffic/anzen/e_wheelchair.html
import {messages} from './action-guide.mjs';

const MAX_AGE=1000, MAX_GAP=1900, CONFIRM=100, VOICE_GAP=5500, REPEAT_GAP=15000;
export const severity = priority => priority>=90?'alert':priority>=50?'warning':priority>0?'check':'';

function box(item,w,h) {
  const b=item?.bbox;
  if (!Array.isArray(b)||b.length!==4||!b.every(Number.isFinite)) return null;
  const [x,y,a,d]=b, l=Math.max(x/w,0), r=Math.min((x+a)/w,1);
  const top=Math.max(0,y/h),bottom=Math.min(1,(y+d)/h);
  if(!(l<r&&top<bottom))return null;
  return {item,l,r,top,bottom,x:(l+r)/2,size:bottom-top,area:(r-l)*(bottom-top)};
}
function overlap(a,b) {
  return Math.max(0,Math.min(a.r,b.r)-Math.max(a.l,b.l))*
    Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top))/Math.min(a.area,b.area);
}
function dedup(list) {
  const distinct=[];
  for (const p of list.sort((a,b)=>b.area-a.area))
    if(!distinct.some(other=>overlap(other,p)>=.5))distinct.push(p);
  return distinct;
}
// Three consistent screen positions, never a speed, depth or right-of-way estimate.
// Pans, occlusion or multiple subjects can make optical motion ambiguous.
function lateral(history,p,at) {
  const prev=history[history.length-1];
  if(prev&&(at-prev.at>1150||Math.abs(p.x-prev.x)>.2||
    Math.abs(p.bottom-prev.bottom)>.14||p.size/prev.size<.64||p.size/prev.size>1.56)) history.length=0;
  history.push({...p,at});
  if(history.length>3)history.shift();
  if(history.length!==3||p.x<.24||p.x>.76)return;
  const [a,b,c]=history;
  const u=b.x-a.x,v=c.x-b.x;
  if(c.at-a.at<190||u*v<=0||Math.min(Math.abs(u),Math.abs(v))<.018||Math.abs(c.x-a.x)<.072)return;
  if(a.x<.39&&u>0)return 'crossingLeft';
  if(a.x>.61&&u<0)return 'crossingRight';
}
function classify(items,w,h,history,at) {
  const signals=items.filter(i=>i?.kind==='signal'),light=signals[0];
  if(light) {
    const ambiguous=signals.length!==1||light.multipleHeads||light.multipleColors||
      (light.signalContext!==undefined&&light.signalContext!=='single')||!box(light,w,h)||
      !['red','yellow','green'].includes(light.color);
    if(ambiguous||light.color!=='green'){
      history.length=0;
      return ambiguous?'ambiguous':light.color;
    }
  }
  const seen=items.map(i=>box(i,w,h)).filter(Boolean);
  const kind=k=>seen.filter(o=>o.item.kind===k);
  const bikes=kind('bicycle'),cars=kind('vehicle');
  // Do not count a possible rider as a separate pedestrian.
  const people=dedup(kind('person')).filter(p=>!bikes.some(b=>overlap(p,b)>.18&&b.bottom>p.top+.4*p.size));
  const n=people.length,p=people[0];
  if(n!==1||light||bikes.length)history.length=0;
  if(n && light)return 'greenPeople';
  if(n && bikes.length)return 'personBike';
  if(n>=2){
    const left=Math.min(...people.map(v=>v.x)),right=Math.max(...people.map(v=>v.x));
    if(right<.32||left>.68)return 'groupSide';
    if(n>=4)return 'dense';
    if(left<.48&&right>.52&&right-left>=.16)return 'spread';
    return 'pair';
  }
  if(n===1){
    const side=lateral(history,p,at);
    if(side)return side;
    if(p.x>=.32&&p.x<=.68&&p.size>=.44&&p.bottom>=.7)return 'larger';
    if(cars.some(c=>c.size>.12&&Math.abs(c.x-p.x)<.42))return 'personVehicle';
    return p.x<.32?'left':p.x>.68?'right':'person';
  }
  if(bikes.length)return 'bicycle';
  if(cars.length)return 'vehicle';
  if(light)return 'green';
  if(kind('sign').some(b=>b.item.cue==='round-blue'))return 'sign';
  return 'idle';
}

// Keep the original public categories while making advice and cooldowns
// specific to the image. Audio can be busy, and prompts are never queued.
const types={pair:'crowd',spread:'crowd',dense:'crowd',groupSide:'crowd',
  crossingLeft:'person',crossingRight:'person',larger:'person',left:'person',
  right:'person',personBike:'person',personVehicle:'person'};
export function createLiveRules({mode='bicycle',english=false}={}){
  const cues=messages(mode,english),spoken=new Map(),history=[];
  let previous,lastCapture,lastNow,lastSpeech;
  function reset(clearSpeech=true){
    history.length=0;previous=lastCapture=lastNow=undefined;
    if(clearSpeech){lastSpeech=undefined;spoken.clear();}
  }
  function output(id,say='',count=0){
    const {text,priority}=cues[id];
    const key=id==='greenPeople'?(count>=2?'crowd':'person'):(types[id]||id);
    return {key,text,say,priority};
  }
  function update(frame){
    const {items,width,height,now,latency,dark,speaking=false}=frame??{};
    const capture=Number.isFinite(now)&&Number.isFinite(latency)?now-latency:NaN;
    if(!Number.isFinite(capture)||now<0||latency<0||latency>MAX_AGE||
      (lastNow!==undefined&&now<=lastNow)||(lastCapture!==undefined&&capture<=lastCapture)||
      !Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0||!Array.isArray(items)){
      previous=undefined;history.length=0;return output('stale');
    }
    lastCapture=capture;lastNow=now;
    if(dark||frame.looking)history.length=0;
    const id=dark?'dark':classify(items,width,height,history,capture);
    if(id==='idle'){previous=undefined;return output(id);}
    const n=id==='greenPeople'?dedup(items.filter(x=>x?.kind==='person').map(i=>box(i,width,height)).filter(Boolean)).length:0;
    const {voice,priority}=cues[id];
    const family=types[id]||id;
    // A change within the same family may show immediately. It must
    // reconfirm its own spoken action before it can be read aloud.
    const same=previous?.family===family&&capture-previous.at<=MAX_GAP;
    if(previous?.id!==id||!same)previous={id,family,first:capture,at:capture};
    previous.at=capture;
    if(capture-previous.first<CONFIRM&&!id.startsWith('crossing'))
      return output(priority>=90||same?id:'pending','',n);
    const elapsed=now-(lastSpeech?.at??-Infinity);
    const escalate=priority>=90&&priority>(lastSpeech?.priority??0);
    const urgent=priority>=94&&escalate;
    const recent=now-(spoken.get(id)??-Infinity)<REPEAT_GAP;
    // Only a newly confirmed stop/uncertain signal may interrupt a phrase.
    if(recent||(speaking&&!urgent)||elapsed<(urgent?900:escalate?2500:VOICE_GAP))return output(id,'',n);
    spoken.set(id,now);lastSpeech={at:now,priority};
    return output(id,voice,n);
  }
  return {update,reset};
}
