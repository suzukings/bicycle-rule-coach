// SPDX-License-Identifier: MIT
// Run with Node + Playwright. Optionally set BRC_CHROMIUM or WEBKIT=1.
// No network fallback, microphone, camera hardware, or audible speech.
// Browser inference, the app, the MP4 decoder and canvas drawing are real.
'use strict';
const {chromium,webkit} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const root = path.resolve(__dirname,'..');
const prefix = '/bicycle-rule-coach/';
const fixture = 'training/Bicycle_Rule_Coach_3D_Mobile.mp4';

const mime = {'.mjs':'text/javascript','.js':'text/javascript','.html':'text/html; charset=utf-8',
  '.png':'image/png','.webmanifest':'application/manifest+json','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.wasm':'application/wasm',
  '.bin':'application/octet-stream','.mp3':'audio/mpeg','.mp4':'video/mp4','.jpg':'image/jpeg'};
const server=http.createServer(async (req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname;
  const src=path.resolve(root,pathname.slice(prefix.length));
  if (!pathname.startsWith(prefix) || !src.startsWith(root+path.sep) || !mime[path.extname(src)]) {
    return res.writeHead(403).end();
  }
  try {
    const {size}=await fs.promises.stat(src);
    const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
    const start=range?+range[1]:0, end=Math.min(size-1,+(range?.[2]||size-1));
    if (end<start) return res.writeHead(416).end();
    const headers={'Content-Type':mime[path.extname(src)],'Content-Length':end-start+1,'Accept-Ranges':'bytes'};
    if (range) headers['Content-Range']='bytes '+start+'-'+end+'/'+size;
    res.writeHead(range?206:200,headers);
    const stream=fs.createReadStream(src,{start,end});
    res.on('close',()=>stream.destroy());
    stream.on('error',()=>res.destroy());
    stream.pipe(res);
  } catch { res.writeHead(404).end(); }
});

// Intercept only the device boundary. Model inputs come from the original
// MP4 or a track painted continuously from that MP4. No detection is mocked.
function testDevices(clip) {
  const q=window.testLive={requests:[],tracks:[],speech:[],cancelled:0,frames:[],camera:'deny'};
  const clock=()=>Math.round(performance.now());
  const start=AudioBufferSourceNode.prototype.start;
  q.sound=[];
  AudioBufferSourceNode.prototype.start=function(...args) {
    const [when,offset,duration]=args;
    const b=this.buffer,data=b.getChannelData(0);
    const a=Math.round(offset*b.sampleRate),end=Math.min(data.length,Math.round((offset+duration)*b.sampleRate));
    let energy=0;
    for (let i=a;i<end;i+=10) energy+=data[i]*data[i];
    q.sound.push({offset,duration,energy,at:clock(),cue:document.querySelector('#advice').dataset.cue});
    return start.apply(this,args);
  };
  class Utterance { constructor(text){this.text=text;} }
  Object.defineProperty(window,'SpeechSynthesisUtterance',{value:Utterance,configurable:true});
  Object.defineProperty(window,'speechSynthesis',{value:{
    getVoices:()=>['ja-JP','en-US'].map(lang=>({lang,localService:true})),
    speak(u){
      q.speech.push({text:u.text,lang:u.lang,at:clock(),cue:document.querySelector('#advice').dataset.cue});
    },
    cancel(){q.cancelled++;}
  },configurable:true});
  async function getUserMedia(constraints) {
    q.requests.push(constraints);
    if (q.camera==='deny') throw new DOMException('Test permission denied','NotAllowedError');
    if (q.camera==='pending') await new Promise(resolve=>{q.release=resolve;});
    const canvas=document.createElement('canvas');
    canvas.width=640; canvas.height=360;
    const ctx=canvas.getContext('2d');
    const stream=canvas.captureStream(15);
    const [track]=stream.getVideoTracks();
    q.tracks.push(track);
    if (q.camera==='pending') return stream;
    const v=document.createElement('video');
    v.muted=true;
    v.playsInline=true;
    v.src=URL.createObjectURL(new Blob([globalThis.brcBytes('Bicycle_Rule_Coach_3D_Mobile.mp4')],{type:'video/mp4'}));
    await v.play();
    function draw() {
      if (track.readyState==='ended') {
        v.pause(); v.removeAttribute('src'); v.load();
        return;
      }
      if (q.blackout) {
        ctx.fillStyle='#111'; ctx.fillRect(0,0,640,360);
      } else {
        ctx.drawImage(v,0,0,640,360);
      }
      requestAnimationFrame(draw);
    }
    draw();
    return stream;
  }
  Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia},configurable:true});
  document.addEventListener('DOMContentLoaded',()=>{
    const $=id=>document.getElementById(id);
    const feed=$('feed'), boxes=$('boxes');
    const draw=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(source,...args) {
      // Observe sampling times separately from the later DOM update.
      if (source===feed || source.id==="world") q.capture={at:clock(),media:+feed.currentTime.toFixed(3)};
      return draw.call(this,source,...args);
    };
    q.ink=()=> {
      const data=boxes.getContext('2d').getImageData(0,0,boxes.width,boxes.height).data;
      for (let i=3;i<data.length;i+=4) if (data[i]) return true;
      return false;
    };
    new MutationObserver(()=>{
      const latency=$('latency').textContent;
      if (!latency) return;
      q.frames.push({
        sample:q.capture?.media, render:+feed.currentTime.toFixed(3),
        elapsed:clock()-q.capture?.at, latency, cue:$('advice').dataset.cue,
        advice:$('advice').textContent, objects:$('observed').textContent, drawn:q.ink(),
      });
    }).observe($('latency'),{childList:true});
  });
}

async function layout(page, active=false) {
  const result=await page.evaluate(active=>{
    const rect=id=>document.querySelector(id).getBoundingClientRect();
    const fits=r=>r.left>=-1&&r.right<=innerWidth+1;
    const issues=[];
    if(document.documentElement.scrollWidth>innerWidth+1)issues.push('horizontal overflow');
    if(active) {
      const stop=rect('#stop'),advice=rect('#advice'),details=rect('.details'),status=rect('#status');
      if (!fits(stop)||stop.top<0||stop.bottom>innerHeight||stop.height<43) issues.push('stop control');
      if (!fits(advice)||advice.top<stop.bottom||details.bottom>status.top+1||details.bottom>innerHeight+1)
        issues.push('guidance');
      const feed=rect('#feed'),boxes=rect('#boxes');
      const overlaps=(a,b)=>a.left<b.right-.5 && a.right>b.left+.5 && a.top<b.bottom-.5 && a.bottom>b.top+.5;
      for(const part of ['.tools','.guidance','#status']) if(overlaps(feed,rect(part)))issues.push('overlap '+part);
      if(feed.height<95 || feed.width<150) issues.push('view size');
      if(!document.querySelector('#compare').hidden && rect('#hold').bottom>status.top+1)issues.push('controls offscreen');
      if(['x','y','width','height'].some(k=>Math.abs(feed[k]-boxes[k])>1)) issues.push('boxes');
      if(['#feed','#boxes'].some(s=>getComputedStyle(document.querySelector(s)).objectFit!=='contain'))
        issues.push('object fit');
    } else {
      for(const id of ['#mode','#start','#simulate','#language','.settings']) if(!fits(rect(id))) issues.push(id);
    }
    return {width:innerWidth,height:innerHeight,issues};
  },active);
  assert.deepEqual(result.issues,[],JSON.stringify(result));
}

async function stopped(page) {
  await page.locator('#setup').waitFor();
  assert.ok(await page.evaluate(()=>{
    const video=document.querySelector('#feed');
    return document.querySelector('#stage').hidden && !video.srcObject && !video.hasAttribute('src') &&
      video.paused && !document.querySelector('#latency').textContent &&
      !document.querySelector('#observed').textContent && !window.testLive.ink();
  }));
}

async function exercise(browser,base,lang) {
  const ja=lang==='ja';
  const page=await browser.newPage({viewport:{width:320,height:568},hasTouch:true,serviceWorkers:'block'});
  page.setDefaultTimeout(30000);
  const errors=[],denied=[],models=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,210));});
  page.on('console',m=>{if(m.type()==='error'||m.text().startsWith('Setup failed'))console.error(m.text().slice(0,160));});
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.protocol==='blob:'||url.protocol==='data:')return route.continue();
    if (url.href.startsWith(base) && ['GET','HEAD'].includes(route.request().method())) return route.continue();
    denied.push(url.origin+url.pathname);
    return route.abort();
  });
  if(process.env.NO_WEBGL)await page.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      return /webgl/.test(type)?null:get.call(this,type,...args);
    };
  });
  await page.addInitScript(testDevices,base+fixture);
  await page.goto(base+'live.html?lang='+lang);
  const dir=process.env.BRC_QA_DIR;
  const pairs=process.env.ALL_MAPS?['bicycle','scooter','wheelchair'].flatMap(mode=>['river','crossing','station','avenue','park','lane'].map(scene=>[mode,scene])):[['bicycle','river'],['scooter','crossing'],['wheelchair','station']];
  async function shot(file) {
    if (dir) await page.screenshot({path:dir+'/'+file+'.jpg',quality:90});
  }
  await page.setViewportSize({width:375,height:667});
  await shot('ui-'+lang);
  await page.setViewportSize({width:1280,height:850});
  await shot('ui-wide-'+lang);
  for(const [mode,scene] of pairs) {
    const id=lang+'-'+mode+'-'+scene;
    await page.setViewportSize({width:390,height:844});
    await page.locator('#mode').selectOption(mode);
    await page.locator('#district').selectOption(scene);
    await page.locator('#voice').setChecked(!process.env.SMOKE_ONLY && scene==='river');
    await page.evaluate(()=>{testLive.frames=[];testLive.speech=[];testLive.sound=[]});
    await page.locator('#simulate').click();
    try{
      if(mode==='bicycle'&&scene==='river'&&!process.env.SMOKE_ONLY) await page.locator('#motion').click();
      await page.waitForFunction(()=>testLive.frames.length>=2||document.querySelector('#stage').hidden,null,{timeout:22000});
      const state=await page.evaluate(()=>({text:document.querySelector('#status').textContent,hidden:document.querySelector('#stage').hidden,video:document.querySelector('#feed').currentSrc,
        world:document.querySelector('#world').dataset.renderer,camera:testLive.requests.length}));
      assert.ok(!state.hidden&&!state.video&&state.world===(process.env.NO_WEBGL?'cpu':'webgl')&&!state.camera,JSON.stringify(state));
      if(process.env.SMOKE_ONLY){
        const facts=await page.evaluate(()=>({frames:testLive.frames.length,objects:[...new Set(testLive.frames.map(x=>x.objects))],errors:document.getElementById('status').textContent}));
        console.log(JSON.stringify({id,...facts}));
        await page.locator('#stop').click();
        await stopped(page);
        continue;
      }
      await page.waitForFunction(()=>testLive.frames.some(f=>f.drawn),null,{timeout:15500});
      await shot('model-'+id);
      if(scene==='river' && mode==='bicycle') {
        await page.waitForFunction(()=>testLive.sound.some(x=>x.offset>0),null,{timeout:14000});
        await page.locator('#left').click();
        await page.waitForTimeout(1050);
        await shot('turned-'+id);
        await page.locator('#left').click();
        await page.waitForTimeout(800);
      }
      await page.locator('#hold').click();
      await page.locator('#toggle').waitFor();
      const snap=await page.locator('#snapshot').evaluate(c=>c.toDataURL());
      await page.locator('#toggle').click();
      assert.ok(await page.locator('#boxes').isHidden());
      await page.locator('#toggle').click();
      assert.ok(await page.locator('#boxes').isVisible());
      assert.equal(snap,await page.locator('#snapshot').evaluate(c=>c.toDataURL()));
      if(mode==='bicycle'&&scene==='river') {
        for(const [width,height] of [[320,568],[375,667],[390,844],[568,320],[667,375],[844,390],[1280,720],[1440,900]]) {
          await page.setViewportSize({width,height});
          const issues=await page.evaluate(()=>{
            const rect=s=>document.querySelector(s).getBoundingClientRect();
            const w=rect('#world'),b=rect('#boxes'),problems=[];
            if(Math.max(...['x','y','width','height'].map(k=>Math.abs(w[k]-b[k])))>1)problems.push('boxes');
            for(const name of ['.tools','.guidance','#drive','#status','#compare']){
              const a=rect(name);
              if(a.left<w.right-.5&&a.right>w.left+.5&&a.top<w.bottom-.5&&a.bottom>w.top+.5)problems.push(name);
              if(a.left<-.1||a.right>innerWidth+.1||a.top<-.1||a.bottom>innerHeight+.1)problems.push('overflow '+name);
            }
            return problems;
          });
          await shot('app-'+lang+'-'+width);
          assert.deepEqual(issues,[],width+' '+JSON.stringify(issues));
        }
      }
      await page.locator('#hold').click();
      await page.locator('#reset').click();
      await page.waitForTimeout(300);
      const stats=await page.evaluate(()=>({frameCount:testLive.frames.length,candidates:[...new Set(testLive.frames.map(a=>a.objects).filter(x=>x.includes('×')))],voice:testLive.sound.length+testLive.speech.length,summary:document.querySelector('#status').textContent}));
      console.log(JSON.stringify({id,...stats}));
      await page.locator('#stop').click();await stopped(page);
    }catch(e){console.log('FAIL',id,errors,await page.locator('#status').textContent());await shot('err-'+id);throw e}
  }
  assert.deepEqual(denied,[]);assert.deepEqual(errors,[]);
  await page.close();
}

(async()=>{

  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base='http://127.0.0.1:'+server.address().port+prefix;
  let browser;
  try {
    browser=process.env.WEBKIT?await webkit.launch({executablePath:process.env.WK_BINARY}):await chromium.launch({executablePath:process.env.BRC_CHROMIUM,args:['--disable-gpu','--enable-unsafe-swiftshader','--disable-background-networking','--no-first-run']});
    for (const lang of (process.env.TEST_LANG?[process.env.TEST_LANG]:['ja','en'])) await exercise(browser,base,lang);
  } finally {
    await browser?.close();
    server.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
