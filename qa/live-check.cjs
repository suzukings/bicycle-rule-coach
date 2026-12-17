// SPDX-License-Identifier: MIT
// Local UI/integration checks. Run with Node + Playwright, BRC_MODEL_DIR
// (unmodified model, shards, JS and WASM), and optionally BRC_CHROMIUM.
// No network fallback, microphone, camera hardware, or audible speech.
// Browser inference, the app, the MP4 decoder and canvas drawing are real.
'use strict';
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const root = path.resolve(__dirname,'..');
const prefix = '/bicycle-rule-coach/';
const fixture = 'training/Bicycle_Rule_Coach_3D_Mobile.mp4';
const assets = process.env.BRC_MODEL_DIR;
const mime = {'.mjs':'text/javascript','.js':'text/javascript','.html':'text/html; charset=utf-8',
  '.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.wasm':'application/wasm',
  '.mp4':'video/mp4','.jpg':'image/jpeg'};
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
    v.src=clip;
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
      if (source===feed) q.capture={at:clock(),media:+feed.currentTime.toFixed(3)};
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
      if(['x','y','width','height'].some(k=>Math.abs(feed[k]-boxes[k])>1)) issues.push('boxes');
      if(['#feed','#boxes'].some(s=>getComputedStyle(document.querySelector(s)).objectFit!=='contain'))
        issues.push('object fit');
    } else {
      for(const id of ['#mode','#start','#sample','#language','.settings']) if(!fits(rect(id))) issues.push(id);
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
  page.setDefaultTimeout(15000);
  const errors=[],denied=[],models=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if (url.href.startsWith(base) && ['GET','HEAD'].includes(route.request().method())) return route.continue();
    const name=path.basename(url.pathname);
    if(['https://cdn.jsdelivr.net','https://storage.googleapis.com'].includes(url.origin) &&
        /^(tf\.min\.js|coco-ssd\.min\.js|tf-backend-wasm\.min\.js|tfjs-backend-wasm[\w-]*\.wasm|model\.json|group1-shard[1-5]of5)$/.test(name)) {
      models.push(name);
      const body=await fs.promises.readFile(path.join(assets,name));
      return route.fulfill({contentType:mime[path.extname(name)]||'application/octet-stream',
        headers:{'access-control-allow-origin':'*'},body});
    }
    denied.push(url.origin+url.pathname);
    return route.abort();
  });
  await page.addInitScript(testDevices,base+fixture);
  const mode=ja?'bicycle':'scooter';
  const url=base+'live.html?lang='+lang+'&mode='+mode;
  await page.goto(url);
  assert.equal(await page.locator('html').getAttribute('lang'),lang);
  assert.equal(await page.locator('#mode').inputValue(),mode);
  assert.equal(await page.locator('#mode option').count(),3);
  for (const [width,height] of [[320,568],[375,667],[568,320],[1280,720],[320,568]]) {
    await page.setViewportSize({width,height}); await layout(page);
  }
  assert.deepEqual(models,[]);
  // Camera denied and a late permission result after Stop.
  await page.locator('#voice').uncheck();
  await page.locator('#start').click();
  await stopped(page);
  assert.match(await page.locator('#status').textContent(),ja?/許可/:/blocked/i);
  await page.evaluate(()=>{testLive.camera='pending';});
  await page.locator('#start').click();
  await page.waitForFunction(()=>typeof testLive.release==='function');
  await page.locator('#stop').click();
  await page.evaluate(()=>testLive.release());
  await page.waitForFunction(()=>testLive.tracks.length===1 && testLive.tracks[0].readyState==='ended');
  await stopped(page);
  assert.equal(await page.evaluate(()=>testLive.speech.length),0);
  assert.deepEqual(models,[]);

  // Start a normal clip. Let natural frame sampling and inference produce
  // both visible boxes and speech text distinct from the opening message.
  await page.locator('#voice').check();
  if(!ja) await page.locator('#eco').uncheck();
  await page.locator('#sample').click();
  await page.locator('#stage').waitFor();
  await page.waitForFunction(()=>testLive.frames.some(f=>f.drawn),null,{timeout:30000});
  await page.waitForFunction(()=>testLive.speech.some(s=>s.cue!=='loading'),null,{timeout:25000});
  const sample=await page.evaluate(()=>({
    frames:testLive.frames.slice(),speech:testLive.speech.slice(),requests:testLive.requests.length,
    width:document.querySelector('#boxes').width,height:document.querySelector('#boxes').height,
    backend:window.tf.getBackend()
  }));
  assert.equal(sample.requests,2);
  assert.deepEqual([sample.width,sample.height],[640,360]);
  assert.ok(sample.frames.some(f=>f.drawn&&f.objects.includes('×')&&/\d+\.\d{2}/.test(f.latency)));
  assert.ok(sample.frames.every(f=>f.drawn===f.objects.includes('×')));
  assert.ok(sample.speech.every(s=>s.lang===(ja?'ja-JP':'en-US')));
  assert.ok(sample.speech.some(s=>s.cue!=='loading' && (ja?/[ぁ-龥]/u:/[a-z]/i).test(s.text)));
  assert.ok(models.includes('model.json') && models.includes('group1-shard5of5'));
  await layout(page,true);
  await page.setViewportSize({width:568,height:320});
  await layout(page,true);
  if(ja) {
    // Without new frames, wait for the app to retract its old advice.
    await page.locator('#feed').evaluate(v=>v.pause());
    await page.waitForFunction(()=>document.querySelector('#advice').dataset.cue==='waiting');
    assert.ok(await page.evaluate(()=>!testLive.ink()&&!document.querySelector('#observed').textContent));
    await page.locator('#stop').click();
  } else {
    // The native ended event should stop analysis even while work is pending.
    await page.locator('#feed').evaluate(v=>{v.currentTime=v.duration-.35;});
  }
  await stopped(page);
  assert.ok(await page.evaluate(()=>testLive.cancelled>0));
  if(!ja) assert.match(await page.locator('#status').textContent(),/complete/i);
  const report={lang,backend:sample.backend,clipFirst:sample.frames.find(f=>f.drawn),
    clipSpeech:sample.speech.find(s=>s.cue!=='loading')};

  // Exercise the camera path with a real MediaStream but no hardware.
  if(ja) {
    await page.setViewportSize({width:375,height:667});
    await page.locator('#mode').selectOption('wheelchair');
    await page.locator('#voice').uncheck();
    await page.evaluate(()=>{testLive.camera='stream';testLive.frames=[];testLive.speech=[];});
    await page.locator('#start').click();
    await page.waitForFunction(()=>testLive.frames.some(f=>f.drawn),null,{timeout:30000});
    report.simulatedCamera=await page.evaluate(()=>testLive.frames.find(f=>f.drawn));
    assert.ok(await page.evaluate(()=>{
      const request=testLive.requests.at(-1);
      return request.audio===false && request.video.facingMode.ideal==='environment' &&
        document.querySelector('#feed').srcObject?.getVideoTracks()[0]===testLive.tracks.at(-1);
    }));
    await layout(page,true);
    await page.evaluate(()=>{testLive.blackout=true;});
    await page.waitForFunction(()=>testLive.frames.some(f=>f.cue==='dark'));
    assert.ok(await page.evaluate(()=>!testLive.ink() && !testLive.speech.length));
    await page.evaluate(()=>{
      Object.defineProperty(document,'hidden',{value:true,configurable:true});
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await stopped(page);
    assert.ok(await page.evaluate(()=>testLive.tracks.every(t=>t.readyState==='ended')));
    report.cameraReleased=true;
  }
  assert.deepEqual(denied,[]);
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({...report,permissionDenied:true,lateStop:true,ui:'pass'}));
  await page.close();
}

(async()=>{
  if (!assets) throw new Error('Set BRC_MODEL_DIR to a local copy of the pinned JS, WASM and model files.');
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base='http://127.0.0.1:'+server.address().port+prefix;
  let browser;
  try {
    browser=await chromium.launch({executablePath:process.env.BRC_CHROMIUM,args:['--disable-gpu']});
    for (const lang of ['ja','en']) await exercise(browser,base,lang);
  } finally {
    await browser?.close();
    server.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
