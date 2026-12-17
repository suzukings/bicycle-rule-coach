#include <embree4/rtcore.h>
#include <cstdio>
#include <vector>
#include <cmath>
#include <cstdlib>
#include <cstdint>
#include <string>
#include <iostream>
#include <algorithm>
#include <chrono>
using namespace std;
struct V{
 float x=0,y=0,z=0;
 V operator+(V b)const{return{x+b.x,y+b.y,z+b.z};}
 V operator-(V b)const{return{x-b.x,y-b.y,z-b.z};}
 V operator*(V b)const{return{x*b.x,y*b.y,z*b.z};}
 V operator*(float s)const{return{x*s,y*s,z*s};}
 float dot(V b)const{return x*b.x+y*b.y+z*b.z;}
 V unit()const{return (*this)*(1.f/sqrtf(dot(*this)+1.e-16f));}
};
struct T{unsigned a,b,c;};
struct matrix{float a[12];V mv(V in)const{
 return{a[0]*in.x+a[1]*in.y+a[2]*in.z+a[3],a[4]*in.x+a[5]*in.y+a[6]*in.z+a[7],a[8]*in.x+a[9]*in.y+a[10]*in.z+a[11]};
}};
struct Part{vector<V> v;vector<T> f;vector<unsigned> col;vector<matrix> mats;RTCGeometry geo;V *p;};
struct Camera{float x,y,z,pan,tilt;};
struct Mat{unsigned char r,g,b,k;};
vector<Part> parts;vector<Mat> colors;vector<Camera>cam;
RTCScene sc; RTCDevice dev;
template <class D> void readv(FILE *fp,vector<D>&vec,unsigned n){
 vec.resize(n);if(fread(vec.data(),sizeof(D),n,fp)!=n)abort();
}
float sat(float x){return min(1.f,max(0.f,x));}
V mix(V a,V b,float t){return a*(1-t)+b*t;}
float hash2(int x,int y){
 unsigned u=(unsigned)x*24634481u+(unsigned)y*17148291u;
 u^=u>>16; u*=0x7feb352du;u^=u>>15;u*=0x846ca68bu;u^=u>>16;
 return (float)(u&0xffff)/65535.f;
}
float noise(float x,float y){
 int i=floorf(x),j=floorf(y);float u=x-i,v=y-j;u=u*u*(3-2*u);v=v*v*(3-2*v);
 return (hash2(i,j)*(1-u)+hash2(i+1,j)*u)*(1-v)+(hash2(i,j+1)*(1-u)+hash2(i+1,j+1)*u)*v;
}
V sun=V{-.63f,-.54f,.83f}.unit();
V sky(V d){
 float h=sat(d.z*1.58f);
 V col=mix({.891f,.92f,.95f},{.28f,.602f,.858f},sqrtf(h));
 if(d.z>.015f){
  float x=1.9f*d.x/(d.z+.045f),y=1.9f*d.y/(d.z+.045f);
  float n=.54f*noise(x,y)+.26f*noise(x*2+19,y*2)+.14f*noise(4*x,y*4)+.06f*noise(x*8,y*8);
  col=mix(col,{1,.986f,.955f},sat(4.2f*(n-.53f))*.78f);
 }
 return col;
}
V ray(V O,V D,float &depth){
 RTCRayHit hit={};hit.ray={O.x,O.y,O.z,.01f,D.x,D.y,D.z,0,520.f,~0u,0,0};
 hit.hit.geomID=RTC_INVALID_GEOMETRY_ID;
 rtcIntersect1(sc,&hit);
 depth=hit.ray.tfar;
 if(hit.hit.geomID==RTC_INVALID_GEOMETRY_ID)return sky(D);
 const Part &p=parts[hit.hit.geomID];
 const Mat &mat=colors[p.col[hit.hit.primID]];
 V P=O+D*depth;
 V normal=V{hit.hit.Ng_x,hit.hit.Ng_y,hit.hit.Ng_z}.unit();
 if(normal.dot(D)>0)normal=normal*(-1);
 float x=P.x,y=P.y,z=P.z;
 V c=V{float(mat.r),float(mat.g),float(mat.b)}*(1.f/255);
 if(mat.k==7)return c*1.17f;
 float a=sat((19-depth)*.055f);
 float factor=1;
 if(mat.k==1||mat.k==8){
  float n=noise(x*1.8f,y*1.8f);
  float tex=noise(x*29,y*29)-.5f;
  float fine=noise(x*177,y*177)-.5f;
  factor=.937f+n*.107f+(tex*.18f+fine*.28f)*a;
  if(mat.k==1){
   float lanes=fabsf(x-roundf(x));factor+=.052f*noise(10*x,y*.064f)-.026f;
   factor+=.039f*noise(x*.18f,y*.24f);
   if(abs(x)<1.55f)factor-=.10f*sat((abs(x)-1.35f)*5);
  }else if(fine<-.392f)factor-=.16f*a;
 }else if(mat.k==2)factor=.72f+.39f*noise(1.55f*x,y*1.55f)+.17f*noise(x*15,y*15);
 else if(mat.k==6)factor=.75f+.25f*noise(6*(x+z),y*6)+.20f*noise(26*(x+z),y*26);
 else factor=.943f+.072f*noise((x+y)*3,z*5)+.048f*noise((x+y)*49,z*58);
 float lam=normal.dot(sun);
 float s=sat(lam);
 if(mat.k==6)s=.27f+.73f*fabsf(lam);
 if(s>.001f){
  V v=P+normal*.0013f;
  RTCRay r={v.x,v.y,v.z,.001f,sun.x,sun.y,sun.z,0,85.f,~0u,0,0};rtcOccluded1(sc,&r);
  if(r.tfar<0)s=0;
 }
 float up=.72f+.28f*normal.z;
 V light=V{.60f,.681f,.78f}*(up+.04f)+V{.585f,.474f,.315f}*s;
 float nearGround=sat(1.f-abs(z)*4);
 if(mat.k!=1 && mat.k!=2 && mat.k!=8)factor*=1-.15f*nearGround;
 c=c*factor*light;
 V refl=D-normal*(2*D.dot(normal));float spec=max(0.f,refl.dot(sun));
 if(mat.k==3||mat.k==4||mat.k==5){
  V env=mix({.185f,.27f,.242f},{.79f,.884f,.95f},sat(.42f+refl.z*4.7f+.125f*noise(x,y)));
  if(mat.k==3)c=mix(c,env,.24f+.23f*sat(1+normal.dot(D)));
  if(mat.k==4)c=mix(c,env,.42f);
  if(mat.k==5)c=mix(c,sky(refl),.16f+.24f*noise(x*2,y*16));
  c=c+V{1,.93f,.76f}*(s*powf(spec,38)*1.5f);
 }else if(mat.k==1)c=c+V{.044f,.056f,.076f}*(sat(depth/56.f));
 return mix(c,{.805f,.876f,.926f},sat((depth-4)*.00355f));
}
void pose(int n){
 for(auto &p:parts)if(p.mats.size()){
  auto &m=p.mats[n]; for(size_t i=0;i<p.v.size();i++)p.p[i]=m.mv(p.v[i]);
  rtcUpdateGeometryBuffer(p.geo,RTC_BUFFER_TYPE_VERTEX,0);
  rtcCommitGeometry(p.geo);
 }
 rtcCommitScene(sc);
}
int main(int argc,char**argv){
 if(argc<6)return 1;
 FILE *fp=fopen("river.bin","rb");if(!fp)return 2;unsigned header[4];fread(header,4,4,fp);
 readv(fp,colors,header[1]);readv(fp,cam,header[2]);
 dev=rtcNewDevice("threads=6");sc=rtcNewScene(dev);rtcSetSceneFlags(sc,RTC_SCENE_FLAG_DYNAMIC);rtcSetSceneBuildQuality(sc,RTC_BUILD_QUALITY_LOW);
 parts.resize(header[0]);
 for(auto&p:parts){
  char name[64];unsigned nf[3];fread(name,1,64,fp);fread(nf,4,3,fp);
  readv(fp,p.v,nf[0]);readv(fp,p.f,nf[1]);readv(fp,p.col,nf[1]);if(nf[2])readv(fp,p.mats,header[2]);
  p.geo=rtcNewGeometry(dev,RTC_GEOMETRY_TYPE_TRIANGLE);
  p.p=(V*)rtcSetNewGeometryBuffer(p.geo,RTC_BUFFER_TYPE_VERTEX,0,RTC_FORMAT_FLOAT3,12,nf[0]);copy(p.v.begin(),p.v.end(),p.p);
  T*t=(T*)rtcSetNewGeometryBuffer(p.geo,RTC_BUFFER_TYPE_INDEX,0,RTC_FORMAT_UINT3,12,nf[1]);copy(p.f.begin(),p.f.end(),t);
  rtcSetGeometryBuildQuality(p.geo,nf[2]?RTC_BUILD_QUALITY_REFIT:RTC_BUILD_QUALITY_MEDIUM);
  rtcCommitGeometry(p.geo);rtcAttachGeometry(sc,p.geo);
 }
 fclose(fp);
 int W=atoi(argv[1]),H=atoi(argv[2]),first=atoi(argv[3]),last=atoi(argv[4]),step=atoi(argv[5]);
 vector<V> b(W*H);vector<float>d(W*H);vector<unsigned char>out(3*W*H);
 auto st=chrono::steady_clock::now();
 for(int fr=first;fr<last;fr+=step){
  pose(fr);auto c=cam[fr];V O{c.x,c.y,c.z};
  float yaw=c.pan,p=c.tilt;
  V forward{-sinf(yaw)*cosf(p),cosf(yaw)*cosf(p),sinf(p)},right{cosf(yaw),sinf(yaw),0},up{sinf(yaw)*sinf(p),-cosf(yaw)*sinf(p),cosf(p)};
  float f=W*((fr<180||fr>=480)?.539f:.615f);
  #pragma omp parallel for schedule(dynamic,4)
  for(int y=0;y<H;y++)for(int x=0;x<W;x++){
   int idx=y*W+x;
   V D=(forward*f+right*(x+.5f-W*.5f)+up*(H*.5f-y-.5f)).unit();
   b[idx]=ray(O,D,d[idx]);d[idx]*=forward.dot(D);
  }
  #pragma omp parallel for schedule(dynamic,8)
  for(int y=0;y<H;y++)for(int x=0;x<W;x++){
   int idx=y*W+x;V rgb=b[idx];float z=d[idx],ao=0;
   if(z<82 && x>18 && x<W-18 && y>18 && y<H-18){
    const int ax[]={2,3,0,-3,6,9,-6,0,12,-11,1,16};
    const int ay[]={1,-3,4,2,4,-2,7,10,6,9,16,-7};
    for(int i=0;i<12;i++){
     int j=ax[i]+ay[i]*W; float a=z-d[idx-j],b=z-d[idx+j];
     float r=(abs(ax[i])+abs(ay[i]))*z/f;
     ao+=sat((a+b-r*.25f)/(r+1e-6f))*(sat(1-abs(a)*1.08f)+sat(1-abs(b)*1.08f));
    }
   }
   float px=2*(x-W*.5f)/W,py=2*(y-H*.5f)/H;
   float v=(1.f-.052f*(px*px+py*py))*(1-.0142f*ao);
   rgb=rgb*(v*1.044f)-V{.012f,.014f,.017f};
   out[idx*3]=255*sat(rgb.x);out[idx*3+1]=255*sat(rgb.y);out[idx*3+2]=255*sat(rgb.z);
  }
  fwrite(out.data(),1,out.size(),stdout);
  if(fr%20==0||step>1)fprintf(stderr,"%d %.1f s\n",fr,chrono::duration<double>(chrono::steady_clock::now()-st).count());
 }
}
