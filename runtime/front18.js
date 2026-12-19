// r18 camera lifecycle. Only model weights are loaded. No frames leave the device.
(function(root){
'use strict';
function abortError(){return new DOMException('Stopped','AbortError')}
function fault(code){return Object.assign(new Error(code),{mm:code})}
function check(signal){if(signal.aborted||document.hidden)throw abortError()}
function sleep(ms){return new Promise(resolve=>setTimeout(resolve,ms))}
function closeTracks(stream){stream?.getTracks().forEach(t=>t.stop())}
function workerBody(){
 let net,canvasInput;
 self.onmessage=async({data:m})=>{
  try{
   if(m.model){
    ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;ort.env.wasm.simd=m.simd;
    const url=URL.createObjectURL(new Blob([m.wasm],{type:'application/wasm'}));
    self.fetch=async input=>{
     if(input!==url)throw Error('Local model only');
     return new Response(m.wasm,{headers:{'Content-Type':'application/wasm'}});
    };
    ort.env.wasm.wasmPaths={'ort-wasm-simd.wasm':url,'ort-wasm.wasm':url};
    net=await ort.InferenceSession.create(m.model,{executionProviders:['wasm']});
    URL.revokeObjectURL(url);
    self.fetch=async()=>{throw Error('No network')};
    canvasInput=new ort.Tensor('float32',new Float32Array(3*16384),[1,3,128,128]);
    self.postMessage({ready:true});return;
   }
   const x=canvasInput.data,a=m.rgba;
   for(let i=0;i<16384;i++){
    x[i]=a[4*i]/127.5-1;x[16384+i]=a[4*i+1]/127.5-1;x[32768+i]=a[4*i+2]/127.5-1;
   }
   a.fill(0);
   const output=await net.run({x0:canvasInput});
   x.fill(0);
   const scores=output.x174.data,boxes=output.x175.data;
   let best=0;
   for(let j=1;j<scores.length;j++)if(scores[j]>scores[best])best=j;
   const score=1/(1+Math.exp(-scores[best]));
   const b=Array.from(boxes.subarray(16*best,16*best+8));
   output.x174.dispose?.();output.x175.dispose?.();
   self.postMessage({score,b,best});
  }catch(e){self.postMessage({error:true})}
 };
}
// Positions are model estimates. They do not indicate open eyes, gaze or who is driving.
function classifyFace({score,b,best},padX=0,padY=0){
 if(!Number.isFinite(score)||!b||b.length!==8||!b.every(Number.isFinite)||!Number.isInteger(best)||best<0||best>=896)return 'unknown';
 if(score<.43)return 'absent';
 const [cx,cy,w,h,ax,ay,bx,by]=b, n=best<512?16:8;
 const k=best<512?Math.floor(best/2):Math.floor((best-512)/6);
 const x=(k%n+.5)*128/n,y=(Math.floor(k/n)+.5)*128/n;
 const inside=(u,v)=>x+u>=padX&&x+u<=128-padX&&y+v>=padY&&y+v<=128-padY&&Math.abs(u-cx)<w*.6&&Math.abs(v-cy)<h*.52;
 const d=Math.hypot(bx-ax,by-ay);
 return score>=.66&&w>=12&&h>=12&&d>w*.14&&d<w*.78&&Math.abs(by-ay)<h*.34&&inside(ax,ay)&&inside(bx,by)?'eyes':'partial';
}
class FaceGate{
 constructor(){this.reset()}
 reset(){this.last=-Infinity;this.first=0;this.clean=0;this.eyes=0;this.warned=false;this.open=false}
 next(kind,t){
  if(t<=this.last||t-this.last>1200){this.clean=0;this.eyes=0;this.open=false}
  this.last=t;
  if(kind==='absent'){
   this.eyes=0;
   if(!this.clean++)this.first=t;
   if(this.clean>=4&&t-this.first>=900){this.open=true;this.warned=false}
  }else{
   this.open=false;this.clean=0;this.eyes=kind==='eyes'?this.eyes+1:0;
   if(this.eyes>=2&&!this.warned){this.warned=true;return 'warn'}
  }
  return this.open?'open':'hold';
 }
}
function loadFront(){
 if(root.mmFront18)return Promise.resolve();
 if(!root.mmFrontLoad18)root.mmFrontLoad18=new Promise((ok,fail)=>{
  const s=document.createElement('script');s.src='./runtime/front-model18.js';
  s.onload=()=>root.mmFront18?ok():fail(fault('model'));s.onerror=()=>fail(fault('model'));document.head.append(s);
 }).catch(e=>{root.mmFrontLoad18=null;throw e});
 return root.mmFrontLoad18;
}
async function faceReader(signal){
 await loadFront();check(signal);
 const bytes=root.brcBytes;
 const simd=WebAssembly.validate(Uint8Array.of(0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11));
 const wasm=bytes(simd?'ort-wasm-simd.wasm':'ort-wasm.wasm');
 const model=Uint8Array.from(atob(root.mmFront18),c=>c.charCodeAt(0));
 const url=URL.createObjectURL(new Blob([bytes('ort.wasm.min.js'),'\n;(',workerBody.toString(),')();'],{type:'text/javascript'}));
 const worker=new Worker(url);
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
 const g=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
 let pending,closed=false;
 function complete(value,err){
  if(!pending)return;
  const p=pending;pending=null;clearTimeout(p.timer);
  if(err)p.reject(err);else p.resolve(value);
 }
 function run(msg,transfer,deadline){
  if(closed||pending)return Promise.reject(fault('model'));
  return new Promise((resolve,reject)=>{
   pending={resolve,reject,timer:setTimeout(()=>complete(null,fault('model')),deadline)};
   worker.postMessage(msg,transfer);
  });
 }
 function close(){
  if(closed)return;closed=true;complete(null,abortError());worker.terminate();
  URL.revokeObjectURL(url);canvas.width=canvas.height=1;signal.removeEventListener('abort',close);
 }
 worker.onmessage=e=>complete(e.data,e.data.error?fault('model'):null);
 worker.onerror=()=>complete(null,fault('model'));
 signal.addEventListener('abort',close,{once:true});
 try{await run({model,simd,wasm},[model.buffer,wasm],26000)}catch(e){close();throw e}
 return {close,async read(v){
  check(signal);
  const w=v.videoWidth||v.naturalWidth||v.width,h=v.videoHeight||v.naturalHeight||v.height;
  if(!w||!h||!g)return 'unknown';
  const s=128/Math.max(w,h),x=(128-w*s)/2,y=(128-h*s)/2;
  g.fillStyle='#000';g.fillRect(0,0,128,128);g.drawImage(v,x,y,w*s,h*s);
  const rgba=g.getImageData(0,0,128,128).data;g.clearRect(0,0,128,128);
  let total=0,count=0,sq=0;
  for(let j=Math.ceil(y);j<128-y;j+=3)for(let i=Math.ceil(x);i<128-x;i+=3){
   const ix=(j*128+i)*4,l=(rgba[ix]+2*rgba[ix+1]+rgba[ix+2])/4;
   total+=l;count++;sq+=l*l;
  }
  const mean=total/count;
  if(!count||mean<19||mean>246||sq/count-mean*mean<36){rgba.fill(0);return 'unknown'}
  return classifyFace(await run({rgba},[rgba.buffer],2500),x,y);
 }};
}
function constraint(facing,loose){
 return {audio:false,video:{...(!loose&&{facingMode:{exact:facing}}),width:{ideal:facing==='user'?320:640},height:{ideal:facing==='user'?240:360},frameRate:{ideal:facing==='user'?8:15}}};
}
async function capture(video,facing,signal,loose=false){
 check(signal);
 const stream=await navigator.mediaDevices.getUserMedia(constraint(facing,loose));
 const track=stream.getVideoTracks()[0];
 let closed=false;
 function close(){
  if(closed)return;closed=true;closeTracks(stream);
  if(video.srcObject===stream){video.pause();video.srcObject=null}
  signal.removeEventListener('abort',close);
 }
 try{
  check(signal);
  const actual=track?.getSettings?.().facingMode;
  if((loose&&actual!=='environment')||!track||track.readyState==='ended'||actual&&actual!==facing)throw fault('direction');
  if(facing==='environment'&&!actual&&!navigator.mediaDevices.getSupportedConstraints?.().facingMode)throw fault('direction');
  signal.addEventListener('abort',close,{once:true});
  video.muted=true;video.playsInline=true;video.srcObject=stream;
  await Promise.race([video.play(),sleep(6500).then(()=>{throw fault('video')})]);
  check(signal);
  return {stream,track,close,video};
 }catch(e){close();throw e}
}
function noFront(e){
 return e.name==='NotFoundError'||(e.name==='OverconstrainedError'&&(!e.constraint||e.constraint==='facingMode'));
}
function errorType(e){
 if(['NotAllowedError','SecurityError','PermissionDeniedError'].includes(e?.name))return 'denied';
 return e?.mm|| (e?.name==='NotReadableError'?'busy':noFront(e)?'direction':'video');
}
async function session(opt){
 const {signal,rear,consent,report,protect,failed}=opt;
 const devices=navigator.mediaDevices;
 if(!devices?.getUserMedia)throw fault('unavailable');
 let front,back,reader,monitor=false,ended=false,kind='unknown';
 const v=document.createElement('video');v.setAttribute('webkit-playsinline','');v.setAttribute('disablepictureinpicture','');
 const gate=new FaceGate();
 function drop(){monitor=false;front?.close();front=null;reader?.close();reader=null}
 function close(){ended=true;drop();back?.close();signal.removeEventListener('abort',close)}
 signal.addEventListener('abort',close,{once:true});
 const loose=!devices.getSupportedConstraints?.().facingMode;
 let timestamp=-1,updated=performance.now(),unusable=0;
 async function inspect(){
  check(signal);
  if(!front||!reader)throw fault('video');
  const now=performance.now();
  if(v.readyState<2||v.paused||front.track.readyState==='ended'||front.track.muted||v.currentTime===timestamp){
   if(now-updated>1550)throw fault('lost');
   if(now-updated>700){gate.next('unknown',now);protect(true,'unknown')}
   return false;
  }
  timestamp=v.currentTime;updated=now;const source=reader;
  kind=await source.read(v);
  check(signal);if(ended||reader!==source)throw abortError();
  if(performance.now()-now>1150)throw fault('lost');
  const out=gate.next(kind,performance.now());
  opt.observation?.(kind);
  if(kind==='unknown'){if(++unusable>=14)throw fault('obscured')}else unusable=0;
  if(out==='warn'){report('phone')}
  if(out!=='open'||opt.warningActive?.()){
   protect(true,gate.warned?'phone':kind);return false;
  }
  return true;
 }
 async function watch(){
  try{
   while(monitor&&!ended&&!signal.aborted){
    await sleep(325);if(ended||!monitor||signal.aborted)return;
    if(opt.disabled?.()){gate.reset();updated=performance.now();continue}
    if(await inspect()){protect(false,'dual');if(!ended&&monitor&&!signal.aborted)opt.cleanFrame?.(v,updated)}
   }
  }catch(e){if(!ended&&!signal.aborted)failed(e)}
 }
 try{
  report('checking');
  if(!loose&&opt.selfie!==false){
   try{front=await capture(v,'user',signal)}
   catch(e){check(signal);if(!noFront(e))throw e}
  }
  check(signal);
  if(!front){
   if(!await consent(loose,opt.selfie===false))throw fault('cancel');
   check(signal);report('rearOnly');
   back=await capture(rear,'environment',signal,loose);
   check(signal);
   return {...back,close,mode:'rearOnly'};
  }
  report('preparing');
  reader=await faceReader(signal);updated=performance.now();
  report('checking');
  while(!await inspect()){await sleep(315);check(signal)}
  report('switching');
  const before=v.currentTime;
  try{
   back=await capture(rear,'environment',signal);
   check(signal);
   const uid=front.track.getSettings?.().deviceId,bid=back.track.getSettings?.().deviceId;
   if(uid&&uid===bid)throw fault('direction');
   await sleep(450);check(signal);
   if(front.track.muted||front.track.readyState==='ended'||v.paused||v.currentTime===before){
    drop();
    const stamp=rear.currentTime;
    await sleep(420);check(signal);
    if(back.track.readyState==='ended'||back.track.muted||rear.paused||rear.readyState<2||rear.currentTime===stamp){
     back.close();await sleep(230);check(signal);
     back=await capture(rear,'environment',signal);
    }
   }
  }catch(e){
   check(signal);
   if(!['NotReadableError','TrackStartError','AbortError'].includes(e.name)&&e.mm!=='video')throw e;
   back?.close();drop();await sleep(230);check(signal);
   back=await capture(rear,'environment',signal);
  }
  check(signal);
  if(front){
   updated=performance.now();gate.reset();
   while(!await inspect()){await sleep(315);check(signal)}
   monitor=true;watch();report('dual');
  }else report('single');
  return {...back,close,mode:front?'dual':'single'};
 }catch(e){close();throw e}
}
root.MMFront18={session,FaceGate,classifyFace,faceReader,noFront,errorType,constraint};
})(globalThis);
