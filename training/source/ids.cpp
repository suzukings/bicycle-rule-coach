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

 if(hit.hit.geomID==RTC_INVALID_GEOMETRY_ID)return{0,0,0};
 return{float(hit.hit.geomID+1),float(parts[hit.hit.geomID].col[hit.hit.primID]),0.f};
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
 int fr;while(cin>>fr){
  if(fr<0 || fr>=int(header[2]))return 3;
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

 for(auto &px:b){
   uint16_t q[2]={(uint16_t)px.x,(uint16_t)px.y};
   fwrite(q,sizeof(q),1,stdout);
 }
}
}
