// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { canvasRenderer } from '../src/software-map.mjs';

const colors={red:[210,10,1],blue:[10,10,210]};
function triangle(y, color='red', scale=1){
  const raw=new Uint8Array(30), positions=new Int16Array(raw.buffer);
  const xy=[[-600,-350],[600,-350],[0,500]];
  for(let i=0;i<3;i++){
    const distance=Array.isArray(y)?y[i]:y;
    positions.set([xy[i][0]*scale,distance*1000,xy[i][1]*scale],i*5);
    raw.set([...colors[color],7],i*10+6);
  }
  return {vertices:raw,elements:new Uint16Array([0,1,2]),basis:[0,0,0,.001,.001,.001],
    model:new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1])};
}
function surface(shapes){
  const w=96,h=54,pixels=new Uint8ClampedArray(w*h*4);
  const ctx={createImageData:()=>({data:pixels}),putImageData(){}};
  const draw=canvasRenderer({width:w,height:h,getContext:()=>ctx},shapes,1);
  return (pan=0)=>{
    draw([0,0,0],Math.cos(pan),Math.sin(pan),1,0,0);
    return pixels.slice();
  };
}
const center=image=>Array.from(image.slice(4*(27*96+48),4*(27*96+49)));
test('CPU depth test draws the same nearer surface in both submission orders',()=>{
  const a=triangle(1),b=triangle(2,'blue',2);
  const image=surface([a,b])();
  assert.deepEqual(surface([b,a])(),image);
  assert.deepEqual(center(image),[244,12,1,255]);
});
test('CPU near clipping discards geometry behind the viewer and keeps intersecting faces',()=>{
  const sky=surface([triangle(-1)])();
  assert.deepEqual(sky,surface([triangle(.08)])());
  assert.notDeepEqual(sky,surface([triangle([1,1,-.3])])());
});
test('CPU view and object transforms move the rendered pixels and clear stale depth',()=>{
  const front=triangle(1),render=surface([front]);
  const image=render(),turned=render(.55);
  assert.notDeepEqual(turned,image);
  assert.deepEqual(render(),image);
  front.model[12]=15;
  assert.deepEqual(render(),surface([triangle(-2)])());
});
