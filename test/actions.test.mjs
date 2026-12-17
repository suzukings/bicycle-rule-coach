import test from 'node:test';
import assert from 'node:assert/strict';
import {createLiveRules,severity} from '../src/live-rules.mjs';
import {messages} from '../src/action-guide.mjs';
import {lines as ja} from '../src/clip-voice-ja.mjs';
import {lines as en} from '../src/clip-voice-en.mjs';
const person=(x,y=145,w=42,h=125)=>({kind:'person',bbox:[x-w/2,y,w,h]});
const car={kind:'vehicle',bbox:[330,135,162,114]};
const bike={kind:'bicycle',bbox:[435,188,76,117]};
const light=color=>({kind:'signal',bbox:[275,60,54,21],color});
const frame=(items,now,extra={})=>({items,width:640,height:360,latency:32,now,...extra});
const run=(items,mode='bicycle',english=false)=>{
 const r=createLiveRules({mode,english});r.update(frame(items,100));
 return r.update(frame(items,550));
};
test('both local audio banks cover every spoken variant in all profiles',()=>{
 for(const english of [false,true])for(const mode of ['bicycle','scooter','wheelchair']){
   for(const c of Object.values(messages(mode,english))){
     if(!c.voice)continue;
     assert.equal(c.text.split('\n').length,2);
     const clip=(english?en:ja).get(c.voice);
     assert.ok(clip&&clip[0]>=0&&clip[1]>1&&clip[1]<8,c.voice);
   }
 }
});
test('no fabricated clearance on green, no vehicle rules for a wheelchair crossing',()=>{
 const a=run([light('green'),person(320)]), b=run([light('red')],'wheelchair');
 assert.notEqual(a.key,'green');assert.match(b.text,/歩行者用/);
 assert.equal(severity(b.priority),'alert');
});
test('a pair, a group on one side, people across the lane and five people require different actions',()=>{
 const actions=[[250,300],[50,115],[190,430],[100,220,325,410,540]].map(xs=>run(xs.map(x=>person(x))).say);
 assert.equal(new Set(actions).size,4);
 assert.ok(actions.every(Boolean));assert.match(actions[2],/間を通らず/);
});
test('a person by a car, a bike and a person, and a rider are different observations',()=>{
 assert.match(run([person(300),car]).say,/陰/);
 assert.match(run([person(300),bike]).say,/自転車と人/);
 assert.equal(run([person(470),bike]).key,'bicycle');
 assert.equal(run([person(282),person(284)]).key,'person');
});
test('crossing needs three observations and is suppressed during a pan',()=>{
 for(const looking of [false,true]){
   const r=createLiveRules();
   const out=[159,198,246].map((x,i)=>r.update(frame([person(x)],100+i*330,{looking})));
   assert.equal(out[2].text.includes('横切'),!looking);
 }
});
test('voice stays bounded under a 120 Hz input, even across compare resets',()=>{
 const rules=createLiveRules();let spoken=[];
 for(let i=0;i<3600;i++){
   if(i===150)rules.reset(false);
   const cue=rules.update(frame([person(310)],70+i*1000/120));
   if(cue.say)spoken.push(i);
 }
 assert.equal(spoken.length,2);assert.ok(spoken[1]-spoken[0]>=1800);
});
test('no speech queue, only confirmed higher urgency can interrupt',()=>{
 const r=createLiveRules();const call=(a,t,busy)=>r.update(frame(a,t,{speaking:busy})).say;
 call([person(300)],150);assert.ok(call([person(300)],360));
 call([car],650,true);assert.equal(call([car],1000,true),'');
 call([light('red')],1450,true);assert.ok(call([light('red')],1750,true));
 assert.equal(call([light('red')],3750,false),'');
});
test('expired and backwards frames never announce',()=>{
 const r=createLiveRules();
 r.update(frame([light('red')],3000));
 for(const f of [frame([light('red')],2900),frame([light('red')],5500,{latency:1001})]){
   const result=r.update(f);assert.equal(result.key,'stale');assert.equal(result.say,'');
 }
});
