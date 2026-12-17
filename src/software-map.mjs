// SPDX-License-Identifier: MIT
// Low-power software path for browsers without a usable WebGL context.
// Rasterizes the same indexed meshes, transforms and camera as the GPU.
// It has no knowledge of object labels, detections or scheduled events.
const near = .145;
const clamp8 = x => Math.max(0, Math.min(255, x + .5)) | 0;
const little = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;
const rgb = (r,g,b) => little ? (255<<24)|(b<<16)|(g<<8)|r : (r<<24)|(g<<16)|(b<<8)|255;

function decode(o) {
  const raw=o.vertices, count=raw.length/10;
  const src=new Int16Array(raw.buffer,raw.byteOffset,raw.length/2);
  const local=new Float32Array(count*3);
  const [ox,oy,oz,sx,sy,sz]=o.basis;
  for(let i=0,j=0;i<src.length;i+=5){
    local[j++]=ox+sx*src[i];
    local[j++]=oy+sy*src[i+1];
    local[j++]=oz+sz*src[i+2];
  }
  return {local, raw, elements:o.elements, transform:o.model};
}

export function canvasRenderer(canvas,shapes,zoom) {
  const ctx=canvas.getContext('2d',{alpha:false});
  if(!ctx)throw Error('Canvas unavailable');
  const w=canvas.width,h=canvas.height,midX=(w-1)/2,midY=(h-1)/2,f=.5*w*zoom;
  const image=ctx.createImageData(w,h);
  const pixels=new Uint32Array(image.data.buffer),depth=new Float32Array(w*h);
  const models=shapes.map(decode);
  const capacity=Math.max(...models.map(o=>o.local.length/3));
  const X=new Float32Array(capacity),Y=new Float32Array(capacity),Z=new Float32Array(capacity);
  const px=new Float32Array(capacity),py=new Float32Array(capacity),iz=new Float32Array(capacity);
  // At most four vertices remain after clipping a triangle to the near plane.
  const cx=new Float32Array(4),cy=new Float32Array(4),cz=new Float32Array(4);
  const sky=new Uint32Array(h);
  function raster(x0,y0,z0,x1,y1,z1,x2,y2,z2,color){
    const left=Math.max(0,Math.ceil(Math.min(x0,x1,x2)));
    const right=Math.min(w-1,Math.floor(Math.max(x0,x1,x2)));
    if(left>right)return;
    const top=Math.max(0,Math.ceil(Math.min(y0,y1,y2)));
    const bottom=Math.min(h-1,Math.floor(Math.max(y0,y1,y2)));
    if(top>bottom)return;
    const ax=x1-x0,ay=y1-y0,bx=x2-x0,by=y2-y0;
    const area=ax*by-ay*bx;
    if(Math.abs(area)<.0001)return;
    const du=by/area,dv=-ay/area,eu=-bx/area,ev=ax/area;
    const dz1=z1-z0,dz2=z2-z0;
    for(let y=top;y<=bottom;y++){
      let u=(left-x0)*du+(y-y0)*eu,v=(left-x0)*dv+(y-y0)*ev;
      for(let j=y*w+left,end=y*w+right;j<=end;j++,u+=du,v+=dv){
        if(u<-.00001||v<-.00001||u+v>1.00001)continue;
        const z=z0+u*dz1+v*dz2;
        if(z>depth[j]){depth[j]=z;pixels[j]=color;}
      }
    }
  }
  function clip(i,j,k,color){
    let n=0,prev=k;
    for(let t=0;t<3;t++){
      const cur=t===0?i:t===1?j:k;
      if((Z[prev]<near)!==(Z[cur]<near)){
        const q=(near-Z[prev])/(Z[cur]-Z[prev]);
        cx[n]=midX+(X[prev]+q*(X[cur]-X[prev]))*f/near;
        cy[n]=midY-(Y[prev]+q*(Y[cur]-Y[prev]))*f/near;
        cz[n++]=1/near;
      }
      if(Z[cur]>=near){cx[n]=px[cur];cy[n]=py[cur];cz[n++]=iz[cur];}
      prev=cur;
    }
    for(let a=2;a<n;a++)raster(cx[0],cy[0],cz[0],cx[a-1],cy[a-1],cz[a-1],cx[a],cy[a],cz[a],color);
  }
  let lastAngle;
  return function draw(eye,a,b,c,d,angle){
    if(lastAngle!==angle){
      for(let y=0;y<h;y++){
        const t=Math.sqrt(Math.max(0,Math.min(1,(1-2*y/h)*.65+angle)));
        sky[y]=rgb(clamp8(232-163*t),clamp8(238-82*t),clamp8(244-12*t));
      }
      lastAngle=angle;
    }
    for(let y=0;y<h;y++)pixels.fill(sky[y],y*w,(y+1)*w);
    depth.fill(0);
    for(const m of models){
      const v=m.local,M=m.transform,tri=m.elements,col=m.raw;
      const tx=M[12]-eye[0],ty=M[13]-eye[1],tz=M[14]-eye[2];
      for(let i=0,j=0;i<v.length;i+=3,j++){
        const xx=v[i],yy=v[i+1],zz=v[i+2];
        const x=M[0]*xx+M[4]*yy+M[8]*zz+tx;
        const y=M[1]*xx+M[5]*yy+M[9]*zz+ty;
        const z=M[2]*xx+M[6]*yy+M[10]*zz+tz;
        const forward=a*y-b*x;
        X[j]=a*x+b*y;Y[j]=c*z-d*forward;Z[j]=c*forward+d*z;
        if(Z[j]>=near){iz[j]=1/Z[j];px[j]=midX+f*X[j]*iz[j];py[j]=midY-f*Y[j]*iz[j];}
      }
      for(let t=0;t<tri.length;t+=3){
        const i=tri[t],j=tri[t+1],k=tri[t+2];
        const clipped=Math.min(Z[i],Z[j],Z[k])<near;
        if(clipped){
          if(Math.max(Z[i],Z[j],Z[k])<near)continue;
        }else if(Math.max(px[i],px[j],px[k])<0||Math.min(px[i],px[j],px[k])>=w||
                 Math.max(py[i],py[j],py[k])<0||Math.min(py[i],py[j],py[k])>=h)continue;
        // Triangle normal in camera space, rotated back to world space for lighting.
        const ux=X[j]-X[i],uy=Y[j]-Y[i],uz=Z[j]-Z[i];
        const vx=X[k]-X[i],vy=Y[k]-Y[i],vz=Z[k]-Z[i];
        const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
        const norm2=nx*nx+ny*ny+nz*nz;
        if(norm2<1e-20)continue;
        const inv=(nx*X[i]+ny*Y[i]+nz*Z[i]>0?-1:1)/Math.sqrt(norm2);
        const up=(c*ny+d*nz)*inv,forward=(c*nz-d*ny)*inv;
        const sun=Math.max(0,(-.63*(a*nx*inv-b*forward)-.54*(b*nx*inv+a*forward)+.83*up)*.855);
        const o=10*i+6,mat=col[o+3];
        const fog=Math.max(0,Math.min(.8,(Math.min(Z[i],Z[j],Z[k])-7)*.0037));
        const ambient=.79+.21*up;
        const red=mat===7?1.16:.655*ambient+.58*sun;
        const green=mat===7?1.16:.733*ambient+.48*sun;
        const blue=mat===7?1.16:.823*ambient+.35*sun;
        const color=rgb(clamp8(col[o]*red*(1-fog)+211*fog),clamp8(col[o+1]*green*(1-fog)+225*fog),clamp8(col[o+2]*blue*(1-fog)+237*fog));
        if(clipped)clip(i,j,k,color);
        else raster(px[i],py[i],iz[i],px[j],py[j],iz[j],px[k],py[k],iz[k],color);
      }
    }
    ctx.putImageData(image,0,0);
  };
}
