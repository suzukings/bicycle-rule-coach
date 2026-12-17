// Run with Node, Playwright and Chromium. Optional BRC_MODEL_DIR points to
// unmodified pinned TFJS, COCO-SSD and WASM files and the five model shards.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const root = path.resolve(__dirname, '..');
const mime = { '.js':'text/javascript', '.mjs':'text/javascript', '.html':'text/html; charset=utf-8', '.css':'text/css', '.json':'application/json', '.wasm':'application/wasm', '.svg':'image/svg+xml' };
const server = http.createServer(async (req, res) => {
  const name = new URL(req.url,'http://localhost').pathname;
  const file = path.resolve(root,'.'+name);
  if (!file.startsWith(root + path.sep)) return res.writeHead(403).end();
  try {
    const data = await fs.readFile(file);
    res.writeHead(200, {'Content-Type':mime[path.extname(file)] || 'application/octet-stream'}).end(data);
  } catch { res.writeHead(404).end(); }
});
const labels = [
  // seconds, hand-marked person box, hand-marked cycle box (if applicable).
  // Coordinates in the 480x270 Nagakute path MP4, not detection inputs.
  [3, [172,144,17,38], [173,161,14,27]],
  [3.5, [160,146,20,49], [161,165,18,36]],
  [4, [140,149,27,68], [142,177,23,48]],
  [4.25, [126,151,31,78], [127,185,29,59]],
  [4.5, [104,155,41,99], [103,191,37,79]],
  [4.75, [69,157,54,113], [64,202,51,68]],
  [6, [192,138,17,52]], [7, [204,143,20,61]], [8, [173,144,26,78]],
  [9, [134,145,34,99]], [10,[74,148,55,122]], [10.5,[36,154,60,116]],
];
// Additional timestamps kept separate from the tuning frames. Same footage.
const extraLabels = [
  [38/12,[168,144,17,43],[169,163,15,30]], [41/12,[162,145,19,47],[164,166,17,32]],
  [45/12,[151,146,23,55],[153,171,20,42]], [50/12,[131,150,30,75],[133,182,26,54]],
  [56/12,[83,156,49,114],[79,203,45,67]], [75/12,[195,139,18,55]],
  [89/12,[194,142,21,68]], [97/12,[167,144,27,78]], [111/12,[116,145,39,107]],
  [118/12,[88,145,48,125]],
];
if (process.env.BRC_EXTRA) labels.splice(0,labels.length,...extraLabels);

function iou([x,y,w,h], [a,b,c,d]) {
  const area = Math.max(0,Math.min(x+w,a+c)-Math.max(x,a))*Math.max(0,Math.min(y+h,b+d)-Math.max(y,b));
  return area/(w*h + c*d - area);
}
async function validateFrames(page) {
  const report = await page.evaluate(async times => {
    const {openRideVideo} = await import('./src/ride-video.mjs');
    const {createRideDetection, inspectRideSignals} = await import('./src/ride-detection.mjs');
    const {createRideScene} = await import('./src/ride-scene.mjs');
    const detector = createRideDetection();
    const preparation = performance.now();
    await detector.prepare();
    const setupMs = performance.now() - preparation;
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 270;
    const frames = [];
    async function check(label, seconds) {
      const start = performance.now();
      const scan = inspectRideSignals(canvas);
      const result = await detector.detect(canvas);
      const totalMs = performance.now() - start;
      frames.push({label,seconds,scanMs:scan.elapsedMs,elapsedMs:result.elapsedMs,totalMs,detections:result.detections});
    }
    for (const [label, data, points] of [
      ['street', (await Promise.all([import('./src/ride-sample-1.mjs'),import('./src/ride-sample-2.mjs'),import('./src/ride-sample-3.mjs')])).map(m=>m.default).join(''), [0,1,2,3,4,5,6]],
      ['path', (await import('./src/ride-path.mjs')).default, times],
    ]) {
      const source = await openRideVideo(new Blob([Uint8Array.from(atob(data), x=>x.charCodeAt(0))], {type:'video/mp4'}));
      try {
        for (const seconds of points) {
          await source.draw(canvas, {progress:(seconds + .025)/(source.duration - .067)});
          await check(label,seconds);
        }
      } finally { source.dispose(); }
    }
    const renderer = await createRideScene();
    for (const mode of ['intersection-red','intersection-green','bicycle','sidewalk','scooter','wheelchair']) {
      renderer.draw(canvas,{mode,progress:0});
      await check(mode,0);
    }
    detector.dispose();
    return {backend:tf.getBackend(),setupMs,frames};
  }, labels.map(a=>a[0]));
  const select = label => report.frames.filter(f=>f.label===label);
  const stats = {vehicleFrames:0, rider:0, bicycle:0, walker:0, signalCandidatesInClips:0};
  for (const f of select('street')) if (f.detections.some(d=>d.kind==='vehicle')) stats.vehicleFrames++;
  for (const f of select('path')) {
    const [,person,bike] = labels.find(l=>l[0]===f.seconds);
    const detected = (kind,box) => f.detections.some(d=>d.kind===kind && iou(box,d.bbox)>=0.5);
    f.personMatch = detected('person',person);
    if (f.personMatch) stats[bike?'rider':'walker']++;
    if (bike) {
      f.bicycleMatch = detected('bicycle',bike);
      if (f.bicycleMatch) stats.bicycle++;
    }
  }
  const real = [...select('street'),...select('path')];
  stats.signalCandidatesInClips = real.reduce((n,f)=>n+f.detections.filter(d=>d.kind==='signal').length,0);
  const full = real.map(f=>f.totalMs).sort((a,b)=>a-b);
  stats.timingMs = {min:full[0], median:full[Math.floor(full.length/2)],max:full.at(-1),within1s:full.filter(ms=>ms<=1000).length, n:full.length};
  console.log(JSON.stringify({stats,...report}));
  assert.ok(stats.vehicleFrames > 0 && stats.walker > 0);
  assert.equal(stats.signalCandidatesInClips,0);
  for (const color of ['red','green']) assert.deepEqual(select('intersection-'+color)[0].detections.filter(d=>d.kind==='signal').map(d=>d.color),[color]);
  assert.deepEqual(select('bicycle')[0].detections.filter(d=>d.kind==='signal').map(d=>d.color).sort(),['green','red']);
  for (const kind of ['person','bicycle']) assert.ok(select('sidewalk')[0].detections.some(d=>d.kind===kind));
}
async function exercise(page, lang) {
  const pick = (ja,en) => lang==='ja'?ja:en;
  const course=page.locator('#ride-course'), start=page.locator('#ride-start');
  const ended = () => page.waitForFunction(()=>/もう一度走る|Ride again/.test(document.querySelector('#ride-start').textContent));
  const read=()=>page.locator('#ride-advice').textContent();
  await page.locator('#training-films summary').click();
  assert.equal(await page.locator('#training-films a[href^="https://"]').count(),5);
  await page.locator('#training-films summary').click();
  assert.equal(await page.evaluate(()=>Boolean(window.tf)),false);
  await course.selectOption('sidewalk');
  await start.click();
  await page.waitForFunction(()=>document.querySelector('#ride-elapsed').hasAttribute('data-elapsed-ms'));
  assert.match(await read(),pick(/歩行者.*自転車/,/pedestrians.*bicycles/i));
  await start.click();
  for (const [action,rule] of Object.entries({stop:null,straight:pick(/左折車/,/turning left/),left:pick(/左端/,/far left/),right:pick(/二段階右折/,/two stages/)})) {
    await course.selectOption(action);
    await start.click();
    if (action==='stop') await ended();
    else await page.waitForFunction(()=>/次の信号|next light/.test(document.querySelector('#ride-start').textContent));
    assert.match(await read(),pick(/停止線/,/stop line/));
    assert.doesNotMatch(await read(),/二段階|直進します|two stages|turn slowly/i);
    if (rule) {
      await start.click();
      await ended();
      assert.match(await read(),rule);
      assert.match(await read(),pick(/横断/,/crossing/));
    }
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  await course.selectOption('path');
  await page.locator('#ride-inspected').waitFor();
  await page.waitForFunction(()=>document.querySelector('#ride-stage video')?.currentTime>0.6);
  await start.click();
  await page.locator('#ride-next').click();
  await page.locator('#ride-next').waitFor();
  assert.ok(await page.locator('#ride-stage video').isHidden());
  await start.click();
  await ended();
  assert.ok(await page.locator('#ride-stage video').evaluate(v=>v.currentTime>11 && v.paused));
  assert.ok(await page.locator('#ride-inspected').isVisible());
  await page.locator('#ride-seconds').fill('100');
  await page.locator('#ride-check-time').click();
  assert.equal(await page.locator('#ride-seconds').evaluate(e=>e.validity.rangeOverflow),true);
  await page.locator('#ride-seconds').fill('4.00');
  await page.locator('#ride-check-time').click();
  await page.waitForFunction(()=>/4.00/.test(document.querySelector('#ride-status').textContent));
  const observed = await page.locator('#ride-detections').textContent();
  console.log(JSON.stringify({lang,seek4:observed}));
  assert.match(observed, pick(/自転車/,/Bicycle/));
  assert.ok(await page.locator('#ride-stage video').isHidden());
  assert.ok(await page.locator('#ride-inspected').isHidden());
  await course.selectOption('street');
  await page.locator('#ride-stage video').waitFor();
  await page.locator('[data-mobility=scooter]').click();
  assert.equal(await page.locator('#ride-stage video').count(),0);
  assert.equal(await page.locator('#ride-detections li').count(),0);
  assert.ok(await course.isHidden());
  await page.locator('[data-mobility=wheelchair]').click();
  assert.ok(await course.isHidden());
  await page.locator('[data-mobility=bicycle]').click();
  assert.equal(await course.inputValue(),'city');
  await page.locator('#ride-local-file').setInputFiles({name:'damaged.mp4',mimeType:'video/mp4',buffer:Buffer.from('invalid')});
  await page.waitForFunction(()=>/読み込めません|Could not read/.test(document.querySelector('#ride-status').textContent));
  assert.ok(await start.isEnabled());
  assert.equal(await page.locator('#ride-detections li').count(),0);
  console.log(JSON.stringify({lang,ui:'pass'}));
}
(async () => {
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base = 'http://127.0.0.1:'+server.address().port+'/';
  let browser;
  try {
    browser=await chromium.launch({executablePath:process.env.BRC_CHROMIUM, args:['--disable-gpu']});
    for (const lang of process.env.BRC_FRAMES_ONLY?['ja']:['ja','en']) {
      const page = await browser.newPage({viewport:lang==='ja'?{width:320,height:568}:{width:360,height:640}, serviceWorkers:'block',hasTouch:true});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      if(process.env.BRC_MODEL_DIR) {
        for (const pattern of ['https://cdn.jsdelivr.net/**','https://storage.googleapis.com/**']) {
          await page.route(pattern,async route=>{
            const name=path.basename(new URL(route.request().url()).pathname);
            const body=await fs.readFile(path.join(process.env.BRC_MODEL_DIR,name));
            await route.fulfill({contentType:mime[path.extname(name)]||'application/octet-stream',headers:{'access-control-allow-origin':'*'},body});
          });
        }
      }
      await page.goto(base+(lang==='ja'?'index.html':'en.html'));
      await page.locator('#ride-start').waitFor();
      if(!process.env.BRC_FRAMES_ONLY) await exercise(page,lang);
      if(lang==='ja') await validateFrames(page);
      assert.deepEqual(errors,[]);
      await page.close();
    }
  } finally {await browser?.close(); server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
