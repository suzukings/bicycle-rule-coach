// SPDX-License-Identifier: MIT
// COCO128 is a tiny training sample, not a validation set. No images redistributed.
// BRC_CHROMIUM=... node qa/measure.cjs /path/to/coco128 > report.json
'use strict';
const {chromium}=require('playwright');
const path=require('node:path'), fs=require('node:fs'), assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'), input=path.resolve(process.argv[2]);
const names=fs.readdirSync(path.join(input,'images','train2017')).filter(f=>f.endsWith('.jpg')).sort();
const classes={0:'person',1:'bicycle',2:'vehicle',3:'vehicle',5:'vehicle',7:'vehicle'};
function overlap([x,y,w,h],[l,t,a,b]){
 const i=Math.max(0,Math.min(x+w,l+a)-Math.max(x,l))*Math.max(0,Math.min(y+h,t+b)-Math.max(y,t));
 return i/(w*h+a*b-i);
}
function score(records,kind) {
 let tp=0,fp=0,fn=0;
 for(const {name,detected} of records) {
   const label=path.join(input,'labels/train2017',name.replace('.jpg','.txt'));
   const boxes=(fs.existsSync(label)?fs.readFileSync(label,'utf8'):'').trim().split('\n').filter(Boolean)
    .map(line=>line.trim().split(/\s+/).map(Number)).filter(([k])=>classes[k]===kind).map(([,x,y,w,h])=>[x-w/2,y-h/2,w,h]);
   for(const p of detected.filter(o=>o.kind===kind).sort((a,b)=>b.score-a.score)){
     const iou=boxes.map(b=>overlap(b,p.bbox)), best=Math.max(...iou);
     if(best>=.5){tp++;boxes.splice(iou.indexOf(best),1);}else fp++;
   }
   fn+=boxes.length;
 }
 return {tp,fp,fn,precision:tp/(tp+fp),recall:tp/(tp+fn)};
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.BRC_CHROMIUM,args:['--disable-webgl']});
 try {
  const page=await browser.newPage();const host='http://localhost/bicycle-rule-coach/';
  await page.route('**/*',async r=>{
   const url=r.request().url();
   assert(url.startsWith(host));
   const part=url.slice(host.length);
   if(!part)return r.fulfill({contentType:'text/html',body:'<!doctype html><title>Offline QA</title>'});
   if(part==='old.mjs'&&process.env.REFERENCE)return r.fulfill({path:process.env.REFERENCE,contentType:'text/javascript'});
   assert(/^(src|runtime|photos)\/[\w.-]+$/.test(part));
   return r.fulfill({path:part.startsWith('photos/')?path.join(input,'images/train2017',part.slice(7)):path.join(root,part),contentType:part.endsWith('.jpg')?'image/jpeg':'text/javascript'});
  });
  page.on('pageerror',e=>console.error(e.message.slice(0,250)));
  page.on('console',m=>{if(['info','error','warning'].includes(m.type()))console.error(m.text().slice(0,150));});
  await page.goto(host);
  const {records,backend,leak}=await page.evaluate(async({names,ref,eco})=>{
    const {createDetector}=await import(ref?'./old.mjs':'./src/vision.mjs');
    const detector=await createDetector({eco}), records=[];console.info('Backend',detector.backend);
    const c=document.createElement('canvas'),ctx=c.getContext('2d',{willReadFrequently:true});
    const count=globalThis.tf?.memory().numTensors??0;
    for(const name of names) {
      if(records.length%16===0)console.info(records.length);const img=new Image();img.src='./photos/'+name;await img.decode();
      c.width=img.width;c.height=img.height;ctx.drawImage(img,0,0);
      const t=performance.now();const results=await detector.detect(c);
      records.push({name,ms:performance.now()-t,detected:results.filter(r=>['person','bicycle','vehicle'].includes(r.kind)).map(o=>({...o,bbox:o.bbox.map((n,i)=>n/(i%2?c.height:c.width))}))});
    }
    const leak=globalThis.tf?tf.memory().numTensors-count:null;
    detector.dispose();return {records,backend:detector.backend||tf.getBackend(),leak};
  },{names,ref:!!process.env.REFERENCE,eco:!!process.env.ECO});
  const times=records.map(r=>r.ms).sort((a,b)=>a-b);
  const report={n:records.length,backend,leak,median:times[Math.floor(times.length/2)],p90:times[Math.floor(times.length*.9)],slow:times.filter(t=>t>1000).length};
  for(const kind of ['person','bicycle','vehicle'])report[kind]=score(records,kind);
  console.log(JSON.stringify(report,null,2));if(process.env.DETAIL)fs.writeFileSync(process.env.DETAIL,JSON.stringify(records));
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
