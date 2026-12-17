// Run against a local server with a production MIME table, e.g. python -m http.server 8751.
// BASE=http://127.0.0.1:8751/ node qa/offline.cjs
// FILE=/absolute/path/to/self-contained.html node qa/offline.cjs
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
 const file=process.env.FILE;
 const url=file?pathToFileURL(file).href:new URL('live.html?lang=ja',process.env.BASE||'http://127.0.0.1:8751/').href;
 const browser=process.env.WEBKIT?await webkit.launch({executablePath:process.env.WK_BINARY}):await chromium.launch({
   executablePath:process.env.BRC_CHROMIUM,args:['--enable-unsafe-swiftshader','--disable-background-networking']});
 const ctx=await browser.newContext({viewport:{width:375,height:667},offline:!!file&&!process.env.WEBKIT});
 const p=await ctx.newPage();const network=[],errors=[];
 if(process.env.NO_WEBGL)await p.addInitScript(()=>{
   const get=HTMLCanvasElement.prototype.getContext;
   HTMLCanvasElement.prototype.getContext=function(type,...args){
     return /webgl/.test(type)?null:get.call(this,type,...args);
   };
 });
 let phase=0;
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,200))});
 p.on('console',m=>{if(m.type()==='error'||m.text().startsWith('Setup failed'))console.error(m.text().slice(0,220));});
 p.on('request',r=>{
   if(!/^https?:/.test(r.url()))return;
   if(file||!r.url().startsWith(new URL(url).origin+'/')||r.method()!=='GET')network.push(r.url());
 });
 p.on('response',r=>{
   if(phase===2&&/^https?:/.test(r.url())&&!r.fromServiceWorker())network.push(r.url());
 });
 try{
  console.log('start',browser.version(),file?'file':'pwa');
  await p.addInitScript(()=>document.addEventListener('error',e=>{if(e.target.id==='feed')console.error(e.target.error?.message,e.target.error?.code)},true));
  await p.goto(url,{timeout:60000});
  if(!file){
   await p.waitForFunction(()=>document.getElementById('storage').textContent.includes('保存済み'),null,{timeout:60000});
   await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
   if(process.env.WEBKIT&&process.env.TEST_SERVER_PID)process.kill(+process.env.TEST_SERVER_PID,'SIGTERM');
   else await ctx.setOffline(true);
   phase=1;
   await p.reload({timeout:30000});
   await p.waitForFunction(()=>!document.getElementById('simulate').disabled);
   console.log('cached reload',await p.locator('#storage').textContent());
  }
  phase=2;
  console.log('language');await p.click('#language');
  assert.equal(await p.locator('html').getAttribute('lang'),'en');
  await p.click('#preview');await p.waitForFunction(()=>document.getElementById('preview-note').textContent.includes('Stop short'));
  await p.click('#preview');await p.click('#language');
  await p.click('#simulate');
  await p.waitForFunction(()=>document.querySelector('#observed').textContent.includes('×')||document.querySelector('#stage').hidden);
  assert.equal(await p.isHidden('#stage'),false);
  assert.equal(await p.getAttribute('#world','data-renderer'),process.env.NO_WEBGL?'cpu':'webgl');
  console.log('inference',await p.locator('#observed').textContent(),await p.locator('#latency').textContent());
  await p.keyboard.press('Space');
  assert.equal(await p.textContent('#motion'),'進む');
  await p.keyboard.down('Space');await p.keyboard.down('Space');await p.keyboard.up('Space');
  assert.equal(await p.textContent('#motion'),'止まる');
  await p.keyboard.press('ArrowLeft');
  assert.equal(await p.getAttribute('#left','aria-pressed'),'true');
  await p.keyboard.press('ArrowRight');
  assert.equal(await p.getAttribute('#right','aria-pressed'),'true');
  await p.waitForFunction(()=>document.getElementById('street').value==='crossing'&&document.getElementById('advice').dataset.cue==='parked',null,{timeout:29000});
  await p.waitForTimeout(750);
  assert.equal(await p.textContent('#motion'),'進む');
  assert.equal(await p.textContent('#latency'),'');
  await p.keyboard.press('Space');
  await p.waitForFunction(()=>document.querySelector('#latency').textContent.includes('秒'));
  await p.selectOption('#street','station');
  await p.waitForFunction(()=>document.querySelector('#advice').dataset.cue==='parked');
  assert.equal(await p.textContent('#motion'),'進む');
  await p.click('#motion');
  await p.waitForFunction(()=>document.querySelector('#observed').textContent.includes('×'));
  console.log('station',await p.locator('#observed').textContent());
  await p.click('#stop');
  await p.click('#help summary');
  await p.click('#sample');
  await p.waitForFunction(()=>document.querySelector('#observed').textContent.includes('×')||document.querySelector('#stage').hidden);
  assert.equal(await p.isHidden('#stage'),false);
  await p.click('#stop');
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
  console.log('pass · offline, language, audio, true detection, space, key repeat, arrows, transitions, manual selection, help, no HTTP during use');
 }catch(e){
   console.log('state',await p.evaluate(()=>['status','boot','storage','preview-note','observed','motion','advice'].map(id=>document.getElementById(id)?.textContent)),network.slice(0,4));
   throw e;
 }finally{await browser.close();}
})().catch(e=>{console.error(e.message?.slice(0,300),e.stack?.split('\n').slice(-1));process.exitCode=1;});
