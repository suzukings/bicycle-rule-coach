// SPDX-License-Identifier: MIT
// node qa/training-detection.cjs > new-report.json
// Optional BRC_MODEL_DIR (pinned model files), BRC_CHROMIUM (executable).
// Measurements use the player code. The browser receives no scene metadata,
// class labels or expected boxes. Only Node scores the returned predictions.
'use strict';
const {chromium} = require('playwright');
const fs = require('node:fs/promises');
const crypto = require('node:crypto');
const http = require('node:http');
const {execFileSync} = require('node:child_process');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname,'..');
const film = path.join(root,'training','Bicycle_Rule_Coach_3D.mp4');
const picks = [
  ['river', [0.5,1.5,2.5,3.5,4,4.5,4.9,5.25,6.5,8.5]],
  ['junction', [9.5,10.5,11.5,12.5,13.5,14.5,15.5,16.5,18.5,19.7,19.75,20.5,21.5,22.8,23.5]],
  ['station', [24.5,25.5,26.5,27.5,28.5,29.5,30.5,31.5,32.5]],
  ['avenue', [33.5,34.5,35.5,36.5,37.5,38.5,39.5,40.5]],
  ['greenway', [41.5,42.5,43.5,44.5,45.5,46.5,47.5]],
  ['alley', [48.5,49.5,50.5,51.5,52.5,53.5,54.5,55.5,56.5]],
  ['credits', [57.5,59.5]],
];
const sha256 = data=>crypto.createHash('sha256').update(data).digest('hex');
const mime={'.js':'text/javascript','.mjs':'text/javascript','.wasm':'application/wasm','.json':'application/json'};
async function measure(videoBytes, times) {
  const browser = await chromium.launch({executablePath:process.env.BRC_CHROMIUM,args:['--disable-gpu']});
  const server=http.createServer(async (req,res)=>{
    try {
      const p=new URL(req.url,'http://localhost').pathname;
      if (p==='/') return res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><title>Video test</title>');
      if (p==='/local.mp4') return res.writeHead(200,{'Content-Type':'video/mp4'}).end(videoBytes);
      if (!/^\/(src\/[\w-]+|training\/frame)\.mjs$/.test(p)) return res.writeHead(403).end();
      const data=await fs.readFile(path.join(root,p));
      res.writeHead(200,{'Content-Type':'text/javascript'}).end(data);
    } catch { res.writeHead(404).end(); }
  });
  try {
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const origin='http://127.0.0.1:'+server.address().port;
    const page = await browser.newPage({serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    if (process.env.BRC_TRACE) page.on('console',msg=>console.error(msg.text().slice(0,240)));
    if (process.env.BRC_MODEL_DIR) for (const prefix of ['https://cdn.jsdelivr.net/**','https://storage.googleapis.com/**']) {
      await page.route(prefix, async route=>{
        const name=path.basename(new URL(route.request().url()).pathname);
        return route.fulfill({contentType:mime[path.extname(name)]||'application/octet-stream',
          path:path.join(process.env.BRC_MODEL_DIR,name),headers:{'access-control-allow-origin':'*'}});
      });
    }
    await page.goto(origin+'/');
    const result=await page.evaluate(async times=>{
      const {openRideVideo}=await import('./src/ride-video.mjs');
      const {createRideDetection}=await import('./src/ride-detection.mjs');
      const {analyzeFrame}=await import('./training/frame.mjs');
      const clip=await openRideVideo(await (await fetch('/local.mp4')).blob());
      const detector=createRideDetection();
      try {
        const frames=[];
        const t0=performance.now();
        if (!await detector.prepare()) throw new Error('Detector unavailable');
        const setupMs=performance.now()-t0;
        const canvas=document.createElement('canvas');
        canvas.width=1280;
        canvas.height=720;
        for (const seconds of times) {
          console.debug('Analyzing frame',seconds);
          // Seek to the middle of the selected 20-fps frame.
          const t=seconds+.025;
          await clip.draw(canvas,{progress:t/clip.drawableDuration});
          if (Math.abs(clip.video.currentTime-t)>.01) throw new Error('Inaccurate seek at '+seconds);
          const r=await analyzeFrame(detector,clip.video);
          if (r.status!=='done') throw new Error('Analysis failed at '+seconds);
          frames.push({seconds,elapsedMs:r.elapsedMs,detections:r.detections});
        }
        return {backend:globalThis.tf.getBackend(),setupMs,width:clip.video.videoWidth,height:clip.video.videoHeight,
          duration:clip.duration,frames};
      } finally {
        detector.dispose();
        clip.dispose();
      }
    },times);
    assert.deepEqual(errors,[]);
    return {chromium:browser.version(),...result};
  } finally {
    server.close();
    await browser.close();
  }
}
function timings(frames) {
  const a=frames.map(f=>f.elapsedMs).sort((a,b)=>a-b), n=a.length;
  return {n,within1000ms:a.filter(t=>t<=1000).length,min:a[0],median:(a[Math.floor(n/2)]+a[Math.floor((n-1)/2)])/2,p95:a[Math.ceil(.95*n)-1],max:a[n-1]};
}
// Independent reference boxes from visible mesh IDs (1280x720 primary rays,
// masked like frame.mjs, then mapped to 640x360). These scene annotations
// apply only to the bundled 20-fps film. They never enter the browser.
const reference=new Map([
  [0.5,[["walker",309,125,24,73],["rider",339,132,10,25]]],
  [1.5,[["walker",306,124,32,92],["rider",342,130,14,35],["bike",342,145,14,24]]],
  [2.5,[["walker",291,116,45,135],["rider",346,127,22,51],["bike",347,150,22,39]]],
  [3.5,[["walker",276,110,54,166],["rider",362,119,41,98],["bike",364,162,40,71]]],
  [4.0,[["walker",269,110,53,159],["rider",381,109,64,145],["bike",381,174,68,107]]],
  [4.5,[["walker",261,109,50,145],["rider",459,89,123,211],["bike",431,208,182,92]]],
  [4.9,[["walker",280,108,46,137]]],
  [5.25,[["walker",292,112,42,127]]],
  [6.5,[["walker",308,121,33,102]]],
  [8.5,[["walker",312,125,25,74]]],
  [9.5,[["walker",213,117,17,44],["van",328,120,28,24],["red",304,70,6,5]]],
  [10.5,[["walker",186,114,24,68],["van",334,120,34,27],["red",308,60,7,7]]],
  [11.5,[["walker",140,108,38,98],["van",341,117,39,31],["red",313,48,7,7]]],
  [12.5,[["walker",132,83,85,138],["crosscar",0,104,79,51],["van",346,98,43,34],["red",316,18,8,8]]],
  [13.5,[["walker",239,72,61,156],["crosscar",129,93,119,53],["van",348,86,46,36],["red",318,1,8,9]]],
  [14.5,[["walker",341,97,65,153],["crosscar",346,118,135,49],["van",346,112,28,27],["red",315,29,8,9]]],
  [15.5,[["walker",416,102,88,146],["crosscar",496,125,135,45],["van",321,118,45,35],["red",290,36,8,9]]],
  [16.5,[["walker",458,108,50,125],["crosscar",556,125,84,37],["van",260,119,45,35],["red",225,35,9,9]]],
  [18.5,[["van",319,135,45,35],["red",288,55,9,8]]],
  [19.7,[["van",346,160,46,35],["red",316,81,8,9]]],
  [19.75,[["van",347,160,45,35],["green",293,81,8,8]]],
  [20.5,[["van",360,148,46,35],["green",306,69,8,8]]],
  [21.5,[["van",462,125,53,38],["green",407,42,8,9]]],
  [22.8,[["crosscar",525,125,93,35],["van",228,119,47,35],["green",164,31,9,9]]],
  [23.5,[["van",305,118,45,36],["green",248,35,9,9]]],
  [24.5,[["shopper0",267,164,44,136],["shopper1",368,168,21,71],["shopper2",407,177,21,65],["shopper3",260,174,16,48],["shopper4",358,175,12,45]]],
  [25.5,[["shopper0",273,152,42,122],["shopper1",386,150,29,89],["shopper2",439,163,28,81],["shopper3",249,158,20,55],["shopper4",368,159,17,51]]],
  [26.5,[["shopper0",247,132,39,114],["shopper1",388,123,49,142],["shopper2",462,143,46,125],["shopper3",196,137,25,75],["shopper4",350,139,23,65]]],
  [27.5,[["shopper0",238,135,38,124],["shopper1",481,95,146,205],["shopper2",611,192,29,101],["shopper3",140,137,39,117],["shopper4",360,140,33,95]]],
  [28.5,[["shopper0",266,138,36,112],["shopper3",63,133,71,167],["shopper4",432,138,54,142]]],
  [29.5,[["shopper0",286,131,34,98],["shopper4",582,120,58,176]]],
  [30.5,[["shopper0",270,138,30,91]]],
  [31.5,[["shopper0",254,142,26,74]]],
  [32.5,[["shopper0",276,135,21,62]]],
  [33.5,[["walker",294,138,11,32],["far",249,135,14,45],["car2",341,141,17,13],["car4",366,134,91,64],["blue",347,70,39,40]]],
  [34.5,[["walker",305,137,13,38],["far",258,136,15,45],["car0",494,117,146,183],["car1",423,144,67,33],["car4",354,137,52,41],["blue",385,36,57,59]]],
  [35.5,[["walker",341,136,16,47],["far",292,136,16,45],["car0",431,131,144,88],["car1",566,146,74,59],["car2",417,139,25,22],["car4",380,138,39,31],["blue",493,0,80,50]]],
  [36.5,[["walker",358,128,20,63],["far",309,129,16,49],["car0",416,131,68,49],["car2",479,133,28,32],["car4",395,134,25,25]]],
  [37.5,[["walker",317,114,25,76],["far",271,117,16,47],["car0",359,120,39,32],["car2",457,119,89,47],["car4",345,122,19,20]]],
  [38.5,[["walker",294,111,31,97],["far",252,117,15,43],["car0",335,121,20,23],["car2",530,113,110,72],["car3",526,163,114,137]]],
  [39.5,[["walker",291,118,40,131],["far",253,130,13,40],["car0",320,134,19,18],["car3",376,140,112,61]]],
  [40.5,[["walker",291,120,54,171],["far",256,136,12,37],["car3",342,144,52,32]]],
  [41.5,[["rider",319,131,10,24],["jogger",263,131,16,47],["blue",158,63,45,43]]],
  [42.5,[["bike",324,144,13,24],["rider",324,130,13,34],["jogger",259,130,18,55],["blue",30,42,87,38]]],
  [43.5,[["bike",336,149,19,34],["rider",335,128,20,46],["jogger",258,130,20,60]]],
  [44.5,[["bike",356,157,31,56],["rider",354,124,33,77],["jogger",246,130,21,61]]],
  [45.5,[["bike",388,181,89,119],["rider",399,113,68,150],["jogger",214,129,21,63]]],
  [46.5,[["jogger",236,130,18,55]]],
  [47.5,[["jogger",269,131,16,47]]],
  [48.5,[["neighbourA",315,127,10,33],["neighbourB",301,129,10,32],["blue",393,63,38,40]]],
  [49.5,[["neighbourA",317,127,13,37],["neighbourB",301,129,12,37],["blue",438,32,55,58]]],
  [50.5,[["neighbourA",322,127,15,46],["neighbourB",302,130,15,45],["blue",551,43,71,19]]],
  [51.5,[["neighbourA",326,124,19,58],["neighbourB",301,128,19,58]]],
  [52.5,[["neighbourA",328,123,23,67],["neighbourB",300,127,22,67]]],
  [53.5,[["neighbourA",326,123,25,77],["neighbourB",292,128,25,76]]],
  [54.5,[["neighbourA",318,119,29,97],["neighbourB",277,125,31,97]]],
  [55.5,[["neighbourA",325,117,36,119],["neighbourB",274,124,38,120]]],
  [56.5,[["neighbourA",349,115,49,151],["neighbourB",283,124,49,152]]],
  [57.5,[]],[59.5,[]],
]);
function iou([x,y,w,h],[a,b,c,d]) {
  const area=Math.max(0,Math.min(x+w,a+c)-Math.max(x,a))*Math.max(0,Math.min(y+h,b+d)-Math.max(y,b));
  return area/(w*h+c*d-area);
}
function category(label) {
  if (label==='rider') return 'rider';
  if (label==='bike') return 'bicycle';
  if (/^(van|crosscar|car\d)$/.test(label)) return 'vehicle';
  if (label==='blue') return 'sign';
  if (label==='green' || label==='red') return label;
  return 'pedestrian';
}
function overlap(target,detection) {
  const [label,...box]=target;
  const kind=category(label);
  if (kind==='red'||kind==='green') {
    if (detection.kind!=='signal'||detection.color!==kind) return 0;
    // For a signal, score the colour and inclusion of the lit lens centre.
    const [x,y,w,h]=detection.bbox;
    const [a,b,c,d]=box;
    return (a+c/2>=x && a+c/2<x+w && b+d/2>=y && b+d/2<y+h) ? 1 : 0;
  }
  if ((kind==='rider'||kind==='pedestrian'?'person':kind)!==detection.kind) return 0;
  return iou(box,detection.bbox);
}
function score(frames) {
  const byScene={},overall={};
  for (const f of frames) {
    const targets=reference.get(f.seconds);
    assert.ok(targets,'Reference missing at '+f.seconds);
    const pairs=targets.flatMap((target,i)=>f.detections.map((d,j)=>({i,j,value:overlap(target,d)})))
      .filter(({value})=>value>=.5).sort((a,b)=>b.value-a.value);
    const used=new Set(),matches=new Map();
    for (const p of pairs) if (!used.has(p.j) && !matches.has(p.i)) {
      used.add(p.j); matches.set(p.i,p);
    }
    const scene=byScene[f.scene]??={frames:0,matched:{},framesWithAny:{},framesWithAll:{}};
    scene.frames++;
    const classes={};
    f.reference=targets.map(([label,...bbox],i)=>{
      const group=category(label);
      const hit=matches.get(i);
      for (const counter of [overall,scene.matched,classes]) {
        const count=counter[group]??={hits:0,total:0};
        count.total++;
        if (hit) count.hits++;
      }
      return {label,bbox,matchedIndex:hit?.j??null,...(hit && group!=='red' && group!=='green'?{iou:hit.value}:{})};
    });
    for (const [key,{hits,total}] of Object.entries(classes)) {
      if (hits) scene.framesWithAny[key]=(scene.framesWithAny[key]||0)+1;
      if (hits===total) scene.framesWithAll[key]=(scene.framesWithAll[key]||0)+1;
    }
    // Some vehicles or cues in the background are deliberately unlabelled.
    // Unmatched detections cannot automatically be called false positives.
    f.unmatchedIndices=f.detections.map((_,i)=>i).filter(i=>!used.has(i));
  }
  return {overall,byScene};
}

async function main() {
  const {streams:[stream]}=JSON.parse(execFileSync('ffprobe',['-v','error','-select_streams','v:0',
    '-show_entries','stream=nb_frames,r_frame_rate,duration','-of','json',film],{encoding:'utf8'}));
  assert.equal(stream.nb_frames,'1200');
  assert.equal(stream.r_frame_rate,'20/1');
  assert.equal(+stream.duration,60);
  const clip=await fs.readFile(film);
  const chapters=picks;
  const times=chapters.flatMap(([,ts])=>ts);
  const result=await measure(clip,times);
  assert.equal(result.width,1280);
  assert.equal(result.height,720);
  assert.ok(Math.abs(result.duration-60)<.06);
  assert.equal(result.frames.length,times.length);
  for (const f of result.frames) {
    f.scene=chapters.find(([,ts])=>ts.includes(f.seconds))[0];
    assert.ok(Number.isFinite(f.elapsedMs) && f.elapsedMs>=0);
    for (const d of f.detections) {
      assert.ok(d.bbox.length===4 && d.bbox.every(Number.isFinite) && d.bbox[2]>0 && d.bbox[3]>0);
      assert.ok(['signal','person','bicycle','vehicle','sign'].includes(d.kind));
    }
  }
  result.videoStream=stream;
  result.analysisSize=[640,360];
  result.timingMs=timings(result.frames.filter(f=>f.scene!=='credits'));
  result.videoSha256=sha256(clip);
  result.codeSha256={};
  for (const file of ['training/frame.mjs','src/ride-detection.mjs','src/vision.mjs','src/road-evidence.mjs',
      'src/signal-review-adapter.mjs','src/ride-video.mjs']) {
    result.codeSha256[file]=sha256(await fs.readFile(path.join(root,file)));
  }
  result.summary=score(result.frames);
  console.log(JSON.stringify(result,(_key,value)=>typeof value==='number'?+value.toFixed(4):value,2));
}
main().catch(e=>{console.error(e); process.exitCode=1;});
