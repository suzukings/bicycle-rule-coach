// SPDX-License-Identifier: MIT
// Node 20+. Emulates cache messages and navigations under a GitHub Pages subdirectory.
const vm=require('vm'),fs=require('fs'),a=require('assert/strict');
const scope='https://example.test/bicycle-rule-coach/',source=scope+'live.html',src=f=>fs.readFileSync(f,'utf8');
const entry=src('runtime/entry19.js'),ui=src('runtime/check19-ui.mjs');
let routes=0;
for(const page of ['','index.html','en.html','live.html','training/index.html','street-056.html'])for(const lang of ['ja','en'])for(const consent of [true,false]){
 const loc=new URL(scope+page+'?lang='+lang+'&scene=crossing&unrelated=1#demo');
 const storage={getItem:()=>consent?'{"agreed":true,"flags":2,"at":1,"v":"20261219-web24"}':null};
 let next='';
 vm.runInNewContext(entry,{document:{currentScript:{src:scope+'runtime/entry19.js'},documentElement:{lang}},URL,URLSearchParams,location:Object.assign(loc,{replace(u){next=u}}),window:{stop(){},addEventListener(){},localStorage:storage,sessionStorage:storage}});
 if(consent)a.equal(next,'');
 else{
  const u=new URL(next);a.equal(u.pathname,'/bicycle-rule-coach/device-check.html');a.equal(u.searchParams.get('lang'),lang);
  const route=u.searchParams.get('next');
  if(['','index.html','en.html'].includes(page))a.equal(route,null);
  else{a(route.endsWith('#demo'));a(!route.includes('unrelated'))}
 }
 routes++;
}
const redirect=ui.slice(ui.indexOf('const next=params'),ui.indexOf('const codecName='));
for(const [next,ok] of [['/bicycle-rule-coach/live.html?lang=en#demo',true],['/bicycle-rule-coach/training/index.html',true],['/other/live.html',false],['//example.net',false],['/bicycle-rule-coach/../live.html',false],['/bicycle-rule-coach/live.html#record',false],['/bicycle-rule-coach/device-check.html',false]]){
 const enter={},tour={};
 vm.runInNewContext(redirect,{URL,location:new URL(scope+'device-check.html'),params:{get:()=>next},lang:'en',$:k=>k==='enter'?enter:tour,t:(j,e)=>e});
 a.equal(!!enter.href,ok);routes++;
}
console.log('PASS public first visit, consent and deep links',routes);
const ctx={};vm.runInNewContext(src('runtime/safety18.js'),ctx);vm.runInNewContext(src('runtime/movement19.js'),ctx);
for(const motor of ['Car','Moto','Any']){
 const tracker=ctx.MMSafety18.backTracker();
 for(const [i,d] of [100,120,146].entries()){
  const output=tracker.read([{kind:'vehicle',motor,score:.91,bbox:[500-d/2,330,d,d]}],1000,800,i*400);
  a.equal(output,i===2?motor:'');
 }
 a.equal(tracker.current(1800),'');
}
const l=ctx.MMSafety18.lightGate();a.deepEqual([l.read(true,0),l.read(true,100),...[1,2,3,4].map(i=>l.read(false,400*i))],['warn','hold','hold','hold','hold','ok']);
for(const speed of [0,1.2,3,6]){
 const m=new ctx.MMReminder19.Reminder();for(let i=1;i<=3;i++)m.speed(speed,5,i*1000);
 a.equal(m.see('eyes',3010,true),false);a.equal(m.see('eyes',3860,true),false);a.equal(m.see('eyes',4500,true),speed>=1.5);
 m.touch(4550);a.equal(m.active(4600),false);
}
console.log('PASS rear approach, low light and movement reminders');
const handlers={},stores=new Map(),key=u=>u.url||u,kept='other-app',client={url:source,id:'one'};
const caches={keys:async()=>[...stores.keys()],delete:async n=>stores.delete(n),has:async n=>stores.has(n),open:async name=>{
 if(!stores.has(name))stores.set(name,new Map());const c=stores.get(name);
 return {keys:async()=>[...c.keys()].map(url=>({url})),match:async u=>c.get(key(u))?.clone(),put:async(u,v)=>c.set(key(u),v),addAll:async rs=>{for(const r of rs)await load(r).then(v=>c.set(key(r),v))},delete:async u=>c.delete(key(u))};
}};
async function load(req){const url=key(req);a(url.startsWith(scope));a(fs.existsSync(url.slice(scope.length)),url);return new Response('asset')}
const self={registration:{scope},clients:{claim:async()=>{},matchAll:async()=>[]},skipWaiting:async()=>{},addEventListener:(type,f)=>(handlers[type]??=[]).push(f)};
vm.runInNewContext(src('sw.js'),{self,caches,fetch:load,Request,Response,Headers,URL});
async function fire(type,data,source=client){
 let reply;const promises=[];
 for(const f of handlers[type])f({source,data,ports:[{postMessage:m=>reply=m}],waitUntil:p=>promises.push(p)});
 await Promise.all(promises);return reply;
}
(async()=>{
 await caches.open(kept);await fire('install');await fire('activate');
 const post=cmd=>fire('message','mm17-'+cmd);
 const n=(await post('size')).count;a(n>80);a.equal(await fire('message','offline-version'),'056');
 a.equal((await fire('message','mm17-remove',{url:'https://example.test/elsewhere/'})).error,true);
 a.equal((await post('size')).count,n);
 for(let i=0;i<3;i++){
  a.equal((await post('remove')).count,0);a.equal(await fire('message','offline-version'),'paused');
  a.equal((await post('restore')).count,n);a.equal(await fire('message','offline-version'),'056');
  a(await caches.has(kept));
 }
 console.log('PASS simulated cache save/removal/restore ×3, files',n);
})().catch(e=>{console.error(e);process.exitCode=1});
