// SPDX-License-Identifier: MIT
import { canvasRenderer } from './software-map.mjs';
// Mesh coordinates are metres, +Y forward and +Z up. There are no detector
// calls, labels, box coordinates, obstacle events or hint tables in this file.
export const districts = {
  // centre x, y, forward limit, default yaw, tilt, walking/traffic animation length, speed cap
  river:    [-.48,0,10.3,-.035,-.136,9,3.05],
  crossing: [5.49,25.28,12.65,-.078,-.103,15,3.96],
  station:  [-.51,0,6.18,-.041,-.074,9,1.15],
  avenue:   [.74,0,7.39,-.074,-.13,8,1.84],
  park:     [-.64,0,8.55,-.064,-.126,7,2.4],
  lane:     [-.34,0,5.8,-.054,-.136,9,1.36]
};
const rigs = {bicycle:[1.53,3.12,1,.445],scooter:[1.69,3.86,2,.425],wheelchair:[1.16,1.14,3,.468]};
const vertex = `
precision highp float;
attribute vec3 pt; attribute vec4 rgba;
uniform vec3 bias,stepSize,eye,rightV,upV,dir,sunCenter;
uniform float zoom;
uniform bool shadowPass;
uniform mat4 model;
varying vec3 position,shadowUV;
varying vec4 material;
void main(){
  position=(model*vec4(pt*stepSize+bias,1.)).xyz;
  material=vec4(rgba.rgb/255.,rgba.a);
  vec3 delta=position-eye;
  float z=dot(delta,dir);
  shadowUV=vec3((position.xy+vec2(.759,.651)*position.z-sunCenter.xy)/vec2(42.,58.)+.5,.75-position.z/48.);
  if(shadowPass)gl_Position=vec4(shadowUV*2.-1.,1.);
  else gl_Position=vec4(dot(delta,rightV)*zoom,dot(delta,upV)*zoom*1.7777778,z*1.000966-.29,z);
}`;
const frag=`
#extension GL_OES_standard_derivatives : enable
precision highp float;
uniform vec3 eye;
uniform sampler2D depthMap;
uniform bool shadows,rider;
varying vec3 position,shadowUV; varying vec4 material;
float hash21(vec2 p){
 vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
 q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z);
}
float visibility(vec2 q,float depth){return step(depth,texture2D(depthMap,q).r);}
void main(){
 vec3 V=position-eye;
 float dist=length(V);
 vec3 D=V/dist;
 vec3 N=normalize(cross(dFdx(position),dFdy(position)));
 if(dot(N,D)>0.)N=-N;
 vec3 sun=normalize(vec3(-.63,-.54,.83));
 float K=material.a,shade=1.,diffuse=max(dot(N,sun),0.);
 vec3 c=material.rgb;
 if (shadows && !rider && min(shadowUV.x,shadowUV.y)>.002 && max(shadowUV.x,shadowUV.y)<.998) {
   float z=shadowUV.z-.00155-(1.-diffuse)*.002;
   vec2 d=vec2(.0004,.0004);
   shade=.25*(visibility(shadowUV.xy+d,z)+visibility(shadowUV.xy-d,z)+visibility(shadowUV.xy+vec2(d.x,-d.y),z)+visibility(shadowUV.xy+vec2(-d.x,d.y),z));
 }
 float grain=hash21(floor(position.xy*83.));
 if (abs(K-1.)<.2 || K>7.5) c*=.934+.13*grain;
 if(abs(K-2.)<.2 || abs(K-6.)<.2) c*=.86+.28*grain;
 float skydome=.79+.21*N.z;
 c*=vec3(.655,.733,.823)*skydome + vec3(.58,.48,.35)*diffuse*shade;
 if(K>2.5&&K<5.5){
   vec3 r=reflect(D,N);
   vec3 env=mix(vec3(.15,.26,.26),vec3(.73,.875,.97),clamp(.43+r.z*3.5,0.,1.));
   c=mix(c,env,K>4.5?.15+.35*grain:.31);
   c+=vec3(1.,.93,.70)*pow(max(0.,dot(r,sun)),41.)*shade;
 }
 if(abs(K-7.)<.2)c=material.rgb*1.16;
 c=mix(c,vec3(.829,.882,.93),clamp((dist-7.)*.0037,0.,.92));
 gl_FragColor=vec4(c,1.);
}`;
const quadVS='attribute vec2 pt;varying vec2 pixel;void main(){pixel=pt;gl_Position=vec4(pt,.9999,1.);}';
const quadFS=`precision mediump float;varying vec2 pixel;uniform float tilt;
void main(){
 float h=clamp(pixel.y*.65+tilt,0.,1.);
 vec3 sky=mix(vec3(.91,.933,.956),vec3(.27,.61,.91),sqrt(h));
 gl_FragColor=vec4(sky,1.);
}`;
const identity=()=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
function program(g,vs,fs) {
 const p=g.createProgram();
 for(const [type,text] of [[g.VERTEX_SHADER,vs],[g.FRAGMENT_SHADER,fs]]){
   const shader=g.createShader(type);
   g.shaderSource(shader,text); g.compileShader(shader);
   if(!g.getShaderParameter(shader,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(shader));
   g.attachShader(p,shader);g.deleteShader(shader);
 }
 g.bindAttribLocation(p,0,'pt');g.bindAttribLocation(p,1,'rgba');
 g.linkProgram(p);
 if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));
 const u={};
 for(let i=0;i<g.getProgramParameter(p,g.ACTIVE_UNIFORMS);i++){
   const {name}=g.getActiveUniform(p,i);u[name]=g.getUniformLocation(p,name);
 }
 return {p,u};
}
function upload(g,buffer,target=g.ARRAY_BUFFER) {
 const id=g.createBuffer();g.bindBuffer(target,id);
 g.bufferData(target,buffer,g.STATIC_DRAW);return id;
}
async function mesh(g,id,signal) {
 const bytes=globalThis.brcBytes(id+'.bin');
 if(signal.aborted)throw Error('Cancelled');
 const [magic,count]=new Uint32Array(bytes,0,2);
 if(magic!==0x31524342 || count>500)throw Error('Bad map');
 const objects=[]; let pos=16;
 for(let i=0;i<count;i++){
   const [rig,n,indices,frames]=new Uint32Array(bytes,pos,4);
   const basis=new Float32Array(bytes,pos+16,6);
   pos+=40;
   const motion=frames?new Float32Array(bytes,pos,frames*12):null;pos+=frames*48;
   const raw=new Uint8Array(bytes,pos,n*10);pos+=n*10;
   const vertices=g?upload(g,raw):raw;
   const ids=new Uint16Array(bytes,pos,indices);
   const elements=g?upload(g,ids,g.ELEMENT_ARRAY_BUFFER):ids;
   pos=(pos+indices*2+3)&~3;
   objects.push({rig,indices,vertices,elements,basis,motion,frames,model:identity()});
 }
 return objects;
}
function shadows(g,size) {
 if(!g.getExtension('WEBGL_depth_texture'))return {};
 const id=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,id);
 const depth=g.createTexture();
 g.bindTexture(g.TEXTURE_2D,depth);
 g.texImage2D(g.TEXTURE_2D,0,g.DEPTH_COMPONENT,size,size,0,g.DEPTH_COMPONENT,g.UNSIGNED_INT,null);
 for(const dir of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,dir,g.CLAMP_TO_EDGE);
 for(const filter of [g.TEXTURE_MAG_FILTER,g.TEXTURE_MIN_FILTER])g.texParameteri(g.TEXTURE_2D,filter,g.NEAREST);
 g.framebufferTexture2D(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.TEXTURE_2D,depth,0);
 const color=g.createRenderbuffer();
 g.bindRenderbuffer(g.RENDERBUFFER,color);
 g.renderbufferStorage(g.RENDERBUFFER,g.RGBA4,size,size);
 g.framebufferRenderbuffer(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.RENDERBUFFER,color);
 const ok=g.checkFramebufferStatus(g.FRAMEBUFFER)===g.FRAMEBUFFER_COMPLETE;
 g.bindFramebuffer(g.FRAMEBUFFER,null);g.bindTexture(g.TEXTURE_2D,null);
 if(ok)return {id,depth,color};
 g.deleteFramebuffer(id);g.deleteRenderbuffer(color);g.deleteTexture(depth);return {};
}

export async function openMap(canvas,options) {
 try { return await buildMap(canvas,options,false); }
 catch(error){
   if(options.signal.aborted)throw error;
   // A canvas cannot change context type. Replace the failed surface only.
   const backup=canvas.cloneNode(false);
   backup.width=options.eco?512:640;
   backup.height=backup.width*9/16;
   backup.dataset.renderer='cpu';
   canvas.replaceWith(backup);
   return buildMap(backup,options,true);
 }
}
async function buildMap(canvas,{district,mode,eco,signal,onChange,onError,auto=true},software) {
 const [baseX,y,limit,yaw,pitch,span,cap]=districts[district];
 const x=district==='crossing'&&mode==='wheelchair'?3.15:baseX;
 const [height,vmax,kind,handDrop]=rigs[mode];
 const g=software?null:canvas.getContext('webgl',{alpha:false,antialias:!eco,preserveDrawingBuffer:true,powerPreference:eco?'low-power':'default'});
 if(!software && (!g || !g.getExtension('OES_standard_derivatives')))throw Error('WebGL unavailable');
 let release=()=>{};
 let alive=true, raf, moving=auto, xLook=0, aim=0, travel=0, elapsed=0;
 let started=auto, speed=0, last=0, shadowAt=-1, onHold=false, frame=0, lastReport='';
 function dispose(){
   if(!alive)return;
   signal.removeEventListener('abort',dispose);
   alive=false;cancelAnimationFrame(raf);
   canvas.removeEventListener('webglcontextlost',lost);
   release();
 }
 function lost(){if(alive)onError();}
 const [street,rigs3d]=await Promise.all([mesh(g,district,signal),mesh(g,'cockpits',signal)]);
 const shapes=street.concat(rigs3d.filter(m=>m.rig===kind || (m.rig===4&&kind<3)));
 function makeGpuRenderer(){
   const scene=program(g,vertex,frag),sky=program(g,quadVS,quadFS);
   const shadow=program(g,vertex,'precision mediump float;void main(){gl_FragColor=vec4(1.);}');
   const quad=upload(g,new Float32Array([-1,-1,3,-1,-1,3]));
   const size=eco?640:1536, sun=shadows(g,size);
   release=()=>{
     g.useProgram(null);
     for(const part of street.concat(rigs3d)){
       g.deleteBuffer(part.vertices);g.deleteBuffer(part.elements);
     }
     for(const m of [scene,sky,shadow])g.deleteProgram(m.p);
     g.deleteBuffer(quad);
     if(sun.id){g.deleteFramebuffer(sun.id);g.deleteRenderbuffer(sun.color);g.deleteTexture(sun.depth);}
     g.flush();
   };
   if(!alive||signal.aborted){release();throw Error('Cancelled');}
   const center=[x,y+17,0];
   g.enableVertexAttribArray(0);g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL);
   function pass({p,u},shade){
     g.useProgram(p);g.enableVertexAttribArray(1);
     g.uniform1i(u.shadowPass,shade);g.uniform3fv(u.sunCenter,center);
     for (const o of shapes){
       if(shade && o.rig)continue;
       if(!shade)g.uniform1i(u.rider,!!o.rig);
       g.bindBuffer(g.ARRAY_BUFFER,o.vertices);
       g.vertexAttribPointer(0,3,g.SHORT,false,10,0);
       g.vertexAttribPointer(1,4,g.UNSIGNED_BYTE,false,10,6);
       g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,o.elements);
       g.uniform3fv(u.bias,o.basis.subarray(0,3));g.uniform3fv(u.stepSize,o.basis.subarray(3));
       g.uniformMatrix4fv(u.model,false,o.model);
       g.drawElements(g.TRIANGLES,o.indices,g.UNSIGNED_SHORT,0);
     }
   }
   return function drawGPU(eye,a,b,c,d,angle){
     if(sun.id && (elapsed-shadowAt>(eco ? .23 : .13) || shadowAt<0)){
       g.bindTexture(g.TEXTURE_2D,null);
       g.bindFramebuffer(g.FRAMEBUFFER,sun.id);
       g.viewport(0,0,size,size);g.clear(g.DEPTH_BUFFER_BIT);
       pass(shadow,true);g.bindFramebuffer(g.FRAMEBUFFER,null);shadowAt=elapsed;
     }
     g.viewport(0,0,canvas.width,canvas.height);g.clear(g.DEPTH_BUFFER_BIT);
     g.useProgram(sky.p);g.disableVertexAttribArray(1);
     g.bindBuffer(g.ARRAY_BUFFER,quad);g.vertexAttribPointer(0,2,g.FLOAT,false,8,0);
     g.uniform1f(sky.u.tilt,angle);g.drawArrays(g.TRIANGLES,0,3);
     g.useProgram(scene.p);const u=scene.u;
     g.uniform3fv(u.eye,eye);g.uniform3f(u.rightV,a,b,0);
     g.uniform3f(u.upV,b*d,-a*d,c);g.uniform3f(u.dir,-b*c,a*c,d);
     g.uniform1f(u.zoom,district==='crossing'?1.23:1.078);
     g.uniform1i(u.shadows,!!sun.id);g.uniform1i(u.depthMap,0);
     if(sun.id)g.bindTexture(g.TEXTURE_2D,sun.depth);
     pass(scene,false);
   }
 }
 if(signal.aborted)throw Error('Cancelled');
 const render=software?canvasRenderer(canvas,shapes,district==='crossing'?1.23:1.078):makeGpuRenderer();
 canvas.dataset.renderer=software?'cpu':'webgl';
 signal.addEventListener('abort',dispose,{once:true});
 if(!software)canvas.addEventListener('webglcontextlost',lost);
 function draw(){
   const walk=travel*2.37;
   const h=height+Math.min(1,speed)*Math.sin(walk)*.008;
   const eye=[x+.014*Math.sin(walk*.51),y+travel,h];
   const pan=yaw+xLook;
   const angle=pitch+(kind===3 ? .027 : kind===2 ? -.012 : 0);
   const a=Math.cos(pan),b=Math.sin(pan),c=Math.cos(angle),d=Math.sin(angle);
   for (const o of shapes){
     if(o.rig) {o.model[12]=eye[0];o.model[13]=eye[1];o.model[14]=h-handDrop;continue;}
     if(!o.motion)continue;
     const tick=Math.min(o.frames-1,Math.floor(elapsed*20));
     for(let k=0;k<12;k++)o.model[(k%4)*4+Math.floor(k/4)]=o.motion[tick*12+k];
   }
   render(eye,a,b,c,d,angle);
   frame++;
 }
 function notify(){
   const ended=travel>=limit, key=[ended,moving,aim,Math.floor(travel*5)].join('/');
   if(key===lastReport)return;
   lastReport=key;onChange({moving,ended,look:aim,distance:travel,limit});
 }
 function advance(now){
   if(!alive||onHold)return;
   if(!last || now-last>=(software?(eco?125:90):eco?80:39)){
     const dt=last?Math.min(.18,(now-last)*.001):0;last=now;
     const target=moving?Math.min(cap,vmax,Math.sqrt(4*Math.max(0,limit-travel))):0;
     const before=speed;
     speed+=Math.max(-dt*3.6,Math.min(dt*2.2,target-speed));
     travel=Math.min(limit,travel+(before+speed)*.5*dt);
     if(travel>=limit-.001){travel=limit;moving=false;speed=0;}
     const old=elapsed;
     elapsed=Math.min(span-.05,elapsed+(started?dt:0));
     const panBefore=xLook;
     xLook+=(aim*.53-xLook)*(1-Math.exp(-dt*12));
     if(!frame||speed>0||before>0||old!==elapsed||Math.abs(xLook-panBefore)>.0001)draw();
     notify();
   }
   raf=requestAnimationFrame(advance);
 }
 return {
   software,
   start(){advance(performance.now());},
   steer(sign){aim=sign;notify();},
   toggle(){
     if(travel<limit){moving=!moving;started=true;if(!moving)speed=0;}
     notify();
   },
   restart(){travel=elapsed=speed=aim=xLook=last=frame=0;started=moving=true;shadowAt=-1;notify();},
   hold(value){onHold=value;cancelAnimationFrame(raf);if(!value){last=0;advance(performance.now());}},
   get time(){return elapsed;},get frame(){return frame;},get distance(){return travel;},dispose
 };
}
