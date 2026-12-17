// SPDX-License-Identifier: MIT
// Offline YOLOX at 416 x 416. Run a single WASM thread outside the UI.
// Serialized as the body of a dedicated Worker. Keep all dependencies local.
function workerMain(){
  let session,tensor;
  const side=416,plane=side*side;
  const thresholds={person:.4,bicycle:.19,vehicle:.39,signal:.47};
  const kinds={0:'person',1:'bicycle',2:'vehicle',3:'vehicle',5:'vehicle',7:'vehicle',9:'signal'};
  function overlap(a,b){
    const [x,y,w,h]=a,[l,t,m,n]=b;
    const area=Math.max(0,Math.min(x+w,l+m)-Math.max(x,l))*Math.max(0,Math.min(y+h,t+n)-Math.max(y,t));
    return area/(w*h+m*n-area);
  }
  function decode(values,w,h,sx,sy){
    if(values.length!==3549*85)throw Error('Unexpected model dimensions');
    const found=[];
    let k=0;
    for(const d of [8,16,32]){
      const n=side/d;
      for(let y=0;y<n;y++)for(let x=0;x<n;x++,k+=85){
        const obj=values[k+4];
        if(obj<.19)continue;
        let cls=0;
        for(let c=1;c<80;c++)if(values[k+5+c]>values[k+5+cls])cls=c;
        const kind=kinds[cls],score=obj*values[k+5+cls];
        if(!kind || !(score>=thresholds[kind]))continue;
        const cx=(x+values[k])*d,cy=(y+values[k+1])*d;
        const dx=Math.exp(values[k+2])*d*.5,dy=Math.exp(values[k+3])*d*.5;
        const l=Math.max(0,cx-dx),t=Math.max(0,cy-dy);
        const a=Math.min(w,cx+dx)-l,b=Math.min(h,cy+dy)-t;
        if(!(a>=2&&b>=2))continue;
        found.push({kind,score,bbox:[l*sx,t*sy,a*sx,b*sy]});
      }
    }
    const kept=[];
    for(const det of found.sort((a,b)=>b.score-a.score)){
      if(!kept.some(p=>p.kind===det.kind&&overlap(p.bbox,det.bbox)>.5))kept.push(det);
      if(kept.length===60)break;
    }
    return kept;
  }
  self.onmessage=async({data:m})=>{
    try {
      if(m.model){
        ort.env.wasm.numThreads=1;
        ort.env.wasm.proxy=false;
        ort.env.wasm.simd=m.simd;
        // file:// workers have their own opaque origin. Transfer the WASM
        // bytes once and serve only this binary to the loader in this worker.
        // Neither the worker nor the parent has to request a network URL.
        const local=URL.createObjectURL(new Blob([m.wasm],{type:'application/wasm'}));
        self.fetch=async input=>{
          if(input!==local)throw Error('Unexpected runtime request');
          return new Response(m.wasm,{headers:{'Content-Type':'application/wasm'}});
        };
        ort.env.wasm.wasmPaths={'ort-wasm-simd.wasm':local,'ort-wasm.wasm':local};
        session=await ort.InferenceSession.create(new Uint8Array(m.model),{executionProviders:['wasm'],graphOptimizationLevel:'all'});
        URL.revokeObjectURL(local);
        self.fetch=async()=>{throw Error('Networking disabled');};
        tensor=new ort.Tensor('float32',new Float32Array(plane*3),[1,3,side,side]);
        self.postMessage(true);
        return;
      }
      const {pixels,w,h,sx,sy}=m;
      const grid=tensor.data;
      grid.fill(114);
      for(let y=0,i=0;y<h;y++){
        let k=y*side;
        for(let x=0;x<w;x++,k++,i+=4){
          grid[k]=pixels[i+2];grid[k+plane]=pixels[i+1];grid[k+2*plane]=pixels[i];
        }
      }
      const out=await session.run({images:tensor});
      const objects=decode(out.output.data,w,h,sx,sy);
      out.output.dispose?.();
      self.postMessage(objects);
    } catch(error){self.postMessage({error:String(error.message||error)});}
  };
}

function script(key,name){
  if(globalThis.brcData?.[key])return Promise.resolve();
  if(location.protocol==='file:')return Promise.reject(Error('Missing offline asset'));
  return new Promise((resolve,reject)=>{
    const e=document.createElement('script');
    e.src=(location.pathname.includes('/training/')?'../':'./')+'runtime/'+name+'-051.js';
    e.onload=()=>globalThis.brcData?.[key]?resolve():reject(Error('Missing model'));
    e.onerror=()=>reject(Error('Offline engine unavailable'));
    document.head.append(e);
  });
}
export async function openObjects(eco=true){
  await script('yolox_nano.onnx','engine');
  const simd=WebAssembly.validate(Uint8Array.of(0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11));
  const small=eco||!simd;
  if(!small)await Promise.all([script('tiny0','weights0'),script('tiny1','weights1')]);
  const bytes=globalThis.brcBytes;
  const wasm=bytes(simd?'ort-wasm-simd.wasm':'ort-wasm.wasm');
  const source=URL.createObjectURL(new Blob([bytes('ort.wasm.min.js'),'\n;(',workerMain.toString(),')();'],{type:'text/javascript'}));
  let worker,pending,timer;
  function finish(error,data){
    if(!pending)return;
    const {ok,fail}=pending;pending=null;clearTimeout(timer);
    if(error)fail(error);else ok(data);
  }
  function dispose(){
    finish(Error('Analysis stopped'));
    worker?.terminate();
    URL.revokeObjectURL(source);
  }
  function run(m,buffer){
    if(pending)throw Error('Busy');
    return new Promise((ok,fail)=>{
      pending={ok,fail};
      timer=setTimeout(()=>finish(Error('Detector timeout')),m.model?35000:8000);
      worker.postMessage(m,m.model?[buffer,m.wasm]:[buffer]);
    });
  }
  try{
    worker=new Worker(source);
    worker.onerror=e=>finish(Error(e.message||'Worker failed'));
    worker.onmessage=({data})=>finish(data?.error?Error(data.error):null,data);
    let model;
    if(small)model=bytes('yolox_nano.onnx');
    else{
      const a=new Uint8Array(bytes('tiny0')),b=new Uint8Array(bytes('tiny1'));
      const full=new Uint8Array(a.length+b.length);full.set(a);full.set(b,a.length);model=full.buffer;
    }
    await run({model,simd,wasm},model);
  }catch(error){dispose();throw error;}
  const tile=document.createElement('canvas');
  tile.width=tile.height=416;
  const ctx=tile.getContext('2d',{willReadFrequently:true,alpha:false});
  return {
    backend:(small?'YOLOX Nano':'YOLOX Tiny')+(simd?' · WASM SIMD':' · WASM'),
    dispose,
    async detect(frame){
      // Analyse the whole view first. Recheck one small person's lower
      // surroundings at higher magnification only if time remains. The
      // crop never uses map labels, distances or previous-frame coordinates.
      const infer=(x,y,width,height)=>{
        const ratio=416/Math.max(width,height);
        const w=Math.max(1,Math.round(width*ratio)),h=Math.max(1,Math.round(height*ratio));
        ctx.drawImage(frame,x,y,width,height,0,0,w,h);
        const pixels=ctx.getImageData(0,0,w,h).data;
        return run({pixels,w,h,sx:width/w,sy:height/h},pixels.buffer);
      };
      const t=performance.now();
      const objects=await infer(0,0,frame.width,frame.height);
      const elapsed=performance.now()-t;
      if(elapsed>(eco?150:340)||objects.some(p=>p.kind==='bicycle'))return objects;
      const anchors=objects.filter(({kind,bbox:[x,y,w,h]})=>kind==='person' &&
        h>=22 && h<frame.height*.46 && y+h>frame.height*.28);
      if(!anchors.length)return objects;
      const [x,y,w,h]=anchors.sort((a,b)=>b.bbox[3]-a.bbox[3])[0].bbox;
      const r=Math.round(Math.max(w,h)*1.14);
      const left=Math.max(0,Math.round(x+.5*w)-r),top=Math.max(0,Math.round(y+.62*h)-r);
      const width=Math.min(frame.width-left,2*r),height=Math.min(frame.height-top,2*r);
      const extra=await infer(left,top,width,height);
      for(const item of extra){
        const [u,v,a,b]=item.bbox;
        if(item.kind!=='bicycle'||item.score<.40||a*b<50||b<.18*h)continue;
        const mid=top+v+b/2;
        const rider=anchors.some(({bbox:[l,t,c,d]})=>left+u<l+c&&left+u+a>l&&mid>=t+.38*d&&mid<=t+1.4*d);
        if(rider)objects.push({...item,bbox:[left+u,top+v,a,b]});
      }
      return objects;
    }
  };
}
