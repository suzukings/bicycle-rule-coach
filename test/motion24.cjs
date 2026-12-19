// SPDX-License-Identifier: MIT
// Run from repository root with node test/motion24.cjs. No device, camera or network.
const fs=require('fs'),assert=require('node:assert/strict'),path=require('path');
const src=fs.readFileSync('street-056.html','utf8');
const line=src.indexOf('function lineState24('), click=src.indexOf('\n    if(s.cross17&&s.world.atLine){',src.indexOf('$("motion").addEventListener("click"'));
assert(line>0&&click>line);
const compile=Function('active','$','notice','tr','performance','setTimeout','clearTimeout',src.slice(line,src.indexOf('  function render(s, items, result',line))+';return {guide:crossingGuide,paint:lineUI24,go:function(s){'+src.slice(click,src.indexOf('    if (s.waiting) {',click))+'}}');
let n=0;
for(const lang of ['ja','en'])for(const mode of ['bicycle','scooter','wheelchair'])for(const voice of [false,true]){
 const tr=(a,b)=>lang==='ja'?a:b,button={};
 let timer=()=>{},moves=0,clock=100,say='',hint='';
 const s={cross17:{ped:mode==='wheelchair'},voice,world:{atLine:true,demoPhaseReady:false,toggle(){moves++}},narrator:{speaking:false},detecting:true};
 const fn=compile(s,()=>button,(_,txt)=>hint=txt,tr,{now:()=>clock},cb=>timer=cb,()=>{});
 function feed(color,key='none',opts={},two=false){
   clock+=250;
   const light={kind:'signal',color,bbox:[200,50,28,12],...opts};
   const res=fn.guide(s,null,two?[light,light]:color?[light]:[],{key,color,text:'',priority:0});
   s.cue=res.key;
   if(res.say){say=res.say;s.narrator.speaking=true}
   fn.paint(s);
 }
 function locked(){
   n++;assert.equal(button.disabled,true);assert.equal(button.textContent,tr('待機','Wait'));
   fn.go(s);assert.equal(moves,0);
 }
 function ready(){n++;assert.equal(button.disabled,false);assert.equal(button.textContent,tr('進む','Move'))}
 feed('red');feed('red');locked();s.narrator.speaking=false;
 feed('green');feed('green');locked();s.narrator.speaking=false;s.world.demoPhaseReady=true;
 s.cross17.ready=false;s.cross17.count=0;delete s.cross17.checkVoice;
 feed('green');locked();feed('green');if(voice){locked();assert(say);clock+=300;s.narrator.speaking=false;timer()}
 ready();assert(hint.includes(tr('進む','Move')));
 clock+=1300;timer();locked();
 for(const key of ['wait17','blocked17','cut17','text-stop','stop','no-entry','path-vehicle','dark','stale','ambiguous']){
   feed('green',key);locked();
 }
 feed(null);locked();feed('green','none',{},true);locked();
 feed('green','none',{multipleHeads:true});locked();feed('green','none',{multipleColors:true});locked();
 s.looking=true;feed('green');locked();s.looking=false;feed('green');locked();feed('green');ready();
 s.detecting=false;fn.paint(s);locked();s.detecting=true;
 s.narrator.speaking=true;fn.paint(s);locked();s.narrator.speaking=false;timer();ready();
 fn.go(s);assert.equal(moves,1);assert(s.cross17.passed);n++;
}
console.log('PASS junction state checks',n);
(async()=>{
 const {qualify,proofOK}=await import(require('url').pathToFileURL(path.resolve('runtime/gate21.mjs')));
 const data={flags:7,types:[['avc']]};
 function row(kind,n){
  const parts=n===1?null:[...Array(n).fill(900),1,n];
  return {rev:n===1?200:n===6?220:230,r:{kind,parts,mode:'outer',flags:7,outcome:'ok',codec:'avc',width:1280,height:720,bytes:3000000*n,frames:900*n,frames2:120*n,elapsed_ms:30000*n,gap_ms:20,sync_ms:15,segments:n,stored:1,rotation:+(n!==1),markers:3,detail:'direct.late.replay'}};
 }
 const a=row('real',1),b=row('loop',6),c=row('loop10',20),d=row('loop30',60);
 const opts=(...rows)=>qualify(rows,data).options;
 assert.deepEqual(opts(),['real']);assert.deepEqual(opts(b),['real']);assert.deepEqual(opts(a),['loop']);
 assert.deepEqual(opts(b,a),['use','loop10','loop30']);assert.deepEqual(opts(d,c,b,a),['use','use10','use30']);
 assert.deepEqual(opts({...b,r:{...b.r,flags:4}},a),['real']);
 let g=6;
 for(const {r} of [a,b,c,d]){
  assert(proofOK(r,7,r!==a.r));g++;
  for(const [key,value] of Object.entries({detail:'skip',width:1,frames:4,frames2:1,stored:0,mode:'front',flags:2,elapsed_ms:1,gap_ms:251,sync_ms:251,outcome:'error',bytes:0,segments:-1,codec:'none'})){
    assert(!proofOK({...r,[key]:value},7,r!==a.r));g++;
  }
 }
 console.log('PASS recording eligibility checks',g);
})().catch(e=>{console.error(e);process.exitCode=1});

function cut(start,end){const i=src.indexOf(start),j=src.indexOf(end,i);assert(i>=0&&j>i);return src.slice(i,j)}
const {startGuard17,readPath17,tinyHeads}=Function(cut('function box(item, w, h)','function overlap(')+cut('const paths17=','function watch17(')+cut('function tinyHeads(','function lineState24(')+';return {startGuard17,readPath17,tinyHeads}')();
let checks=0;
function eq(a,b){assert.equal(a,b);checks++}
for(const kind of ['person','vehicle','bicycle'])for(const skew of [0,20,50]){
 const g=startGuard17(),near={kind,bbox:[445+skew,390,120,330]};
 function u(t,color='green',obstacle=false,extra={}){
   const head={kind:'signal',bbox:[285,60,45,18],color,...extra};
   return g.update(obstacle?[head,near]:[head],1000,800,t,'idle');
 }
 u(100,'red',true);u(300,'red',true);
 eq(u(500),'wait17');eq(u(900),'wait17');eq(g.changed,true);eq(u(1750),'wait17');eq(u(2599),'wait17');eq(u(2600),'recheck17');
 eq(u(2700,'green',true),kind==='vehicle'?'wait17':'blocked17');
 eq(u(2900),'wait17');eq(u(3200),'wait17');eq(u(4299),'wait17');eq(u(4300),'recheck17');
 eq(u(4500,'green',false,{multipleColors:true}),null);eq(g.changed,false);
 u(4600,'red');u(4800,'red');u(6300);u(6600);eq(g.changed,false);
}
for(const dir of [1,-1])for(const h of [.1,.2,.3]){
 const path=[0,1,2].map(i=>({x:.5-dir*(.27-.07*i),t:i*300,h:h*(1+i*.025)}));
 eq(readPath17(path)?.side,dir>0?'left':'right');eq(readPath17(path.map(p=>({...p,x:.5}))),undefined);
 eq(readPath17(path.map(p=>({...p,t:p.t*5}))),undefined);
}
console.log('PASS hold, reappearance, approach and cut-in checks',checks);
let pixels=0;
for(const color of ['green','red'])for(const d of [4,6,8,10,12,14,16])for(const x of [64,90,120])for(const y of [10,18,28]){
 const data=new Uint8ClampedArray(200*120*4);
 for(let j=y;j<y+d;j++)for(let i=x;i<x+d;i++)data.set(color==='green'?[5,240,150,255]:[255,12,6,255],(j*200+i)*4);
 const frame={data,width:200,height:120};
 assert.equal(tinyHeads(frame,false)[0]?.color,color);pixels++;
 data.fill(225);assert.equal(tinyHeads(frame,false).length,0);pixels++;
}
console.log('PASS synthetic signal/blank pixel cases',pixels);
// A stationary scripted frame can stay ambiguous or expire indefinitely.
// Reproduce that condition instead of supplying a perfect green detection.
for(const lang of ['ja','en'])for(const key of ['ambiguous','stale','blocked17','wait17','no-entry','idle']){
 let moves=0,now=0,button={};
 const s={sim:true,detecting:true,world:{atLine:true,demoPhaseReady:false,reviewComplete:false,toggle(){moves++}},cross17:{},narrator:{speaking:false}};
 const fn=compile(s,()=>button,()=>{},(ja,en)=>lang==='ja'?ja:en,{now:()=>now},()=>{},()=>{});
 const step=(allowed)=>{fn.guide(s,null,[],{key,text:'',priority:0});fn.paint(s);assert.equal(button.disabled,!allowed);fn.go(s);assert.equal(moves,+allowed)};
 step(false);s.world.demoPhaseReady=true;step(false);
 s.world.reviewComplete=true;s.sim=false;step(false);
 s.sim=true;s.looking=true;step(false);s.looking=false;s.narrator.speaking=true;step(false);
 s.narrator.speaking=false;now+=65000;step(true);
}
console.log('PASS delayed manual restart with frozen demo frames, both languages');
