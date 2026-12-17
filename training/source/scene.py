"""Riverside / School route. Meters. X east, Y north, Z up. Original geometry."""
import sys,os,math,random,struct,json
import numpy as np
from math import sin,cos,sqrt,pi,atan2,exp
from pathlib import Path
R=random.Random(721); U=R.uniform; pick=R.choice
FPS=20
N=57*FPS
P=pi*2
def vec(*xyz):return np.array(xyz,dtype=float)
def unit(v):return v / max(1e-9,np.linalg.norm(v))
def tr(x=0,y=0,z=0,a=0):
 return np.array([[cos(a),-sin(a),0,x],[sin(a),cos(a),0,y],[0,0,1,z],[0,0,0,1.]])
def tilt(a):
 return np.array([[1.,0,0,0],[0,cos(a),-sin(a),0],[0,sin(a),cos(a),0],[0,0,0,1]])
def seg(a,b):
 z=unit(b-a); x=unit(np.cross([0,1.,0] if abs(z[0])>.95 else [1.,0,0],z)); y=np.cross(z,x)
 return np.array([[*k,v] for k,v in zip(np.array([x,y,b-a]).T,a)]+[[0,0,0,1.]])
objects=[]; mlist=[]; mids={}
def color(c):
 if isinstance(c,int):return c
 if c not in mids:
  h,_,kind=c.partition(':')
  mids[c]=len(mlist); mlist.append([*bytes.fromhex(h),int(kind or 0)])
 return mids[c]
def group(name,anim=None):
 global V,F,M
 V=[];F=[];M=[];objects.append((name,V,F,M,anim))
def poly(points,ids,c):
 n=len(V);V.extend(points)
 for face in ids:
  for k in range(1,len(face)-1):F.append((n+face[0],n+face[k],n+face[k+1])); M.append(color(c))
def q(a,b,c,d,m):poly([a,b,c,d],[(0,1,2,3)],m)
rects=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
def box(x,y,z,w,d,h,c,a=0):
 X=x; Y=y; ca=cos(a);sa=sin(a)
 poly([(X+i*ca-j*sa,Y+j*ca+i*sa,z+k*h/2) for k in (-1,1) for i,j in ((-w/2,-d/2),(w/2,-d/2),(w/2,d/2),(-w/2,d/2))],rects,c)
def rod(a,b,r,c,n=8,r2=None):
 x,y,z=a;u,v,w=b;u-=x;v-=y;w-=z
 l=sqrt(u*u+v*v+w*w)
 if l<1.e-7:return
 u/=l;v/=l;w/=l
 j=sqrt(u*u+v*v)
 A=(1,0,0) if j<1e-7 else (v/j,-u/j,0)
 B=(v*A[2]-w*A[1],w*A[0]-u*A[2],u*A[1]-v*A[0])
 vs=[]
 for p,s in [(a,r),(b,r if r2 is None else r2)]:
  for k in range(n):
   a0=s*cos(P*k/n);b0=s*sin(P*k/n);vs.append(tuple(p[j]+A[j]*a0+B[j]*b0 for j in range(3)))
 poly(vs,[tuple(reversed(range(n))),tuple(range(n,n*2))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],c)
def line(points,r,c,n=6):
 for a,b in zip(points,points[1:]):rod(a,b,r,c,n)
def ball(x,y,z,w,d,h,c,n=10,k=6):
 vs=[(x,y,z-h)]+[(x+w*cos(i*P/n)*sin(pi*j/k),y+d*sin(i*P/n)*sin(pi*j/k),z-h*cos(pi*j/k)) for j in range(1,k) for i in range(n)]+[(x,y,z+h)]
 faces=[]
 for i in range(n):
  a=i+1;b=(i+1)%n+1;faces.extend([(0,b,a),(-1+len(vs),a+(k-2)*n,b+(k-2)*n)])
  for j in range(k-2):faces.append((a+n*j,b+n*j,b+n*j+n,a+n*j+n))
 poly(vs,faces,c)
def hoop(x,y,z,r,t,c,n=42,k=7):
 vs=[(x+t*sin(j*P/k),y+(r+t*cos(j*P/k))*sin(i*P/n),z+(r+t*cos(j*P/k))*cos(i*P/n)) for i in range(n) for j in range(k)]
 poly(vs,[(i*k+j,i*k+(j+1)%k,((i+1)%n)*k+(j+1)%k,((i+1)%n)*k+j) for i in range(n) for j in range(k)],c)
def ease(t):t=min(1,max(0,t));return t*t*(3-2*t)
def slow(t,v,straight,brake):
 t=max(0,t); r=min(brake,max(0,t-straight))
 return v*(min(t,straight)+r-r*r/(2*brake))
silver='bcc2c2:4'; dark='27353c'; white='f0eee4'; glass='597080:3'; black='1e2429'; rubber='202226'; soil='93a555:2'; foot='767877:1'; asphalt='67696b:1'
group('River basin - embankments')
box(0,25,-2.5,850,800,1,'7f9758:2')
for a,b,z,c in [(-74,-29,.03,'a4b563:2'),(-29,-22,.1,soil),(-14.5,-8.2,-1.42,'557f81:5'),(-2.6,4.6,-.03,soil),(12.3,83,-.11,'acada1:1')]:
 box((a+b)/2,38,z-.2,b-a,240,.4,c)
for a,z,b,h in [(-22,.10,-14.5,-1.44),(-8.2,-1.44,-2.6,-.03)]:
 q((a,-82,z),(b,-82,h),(b,158,h),(a,158,z),soil)
for i in range(66):
 x=U(-200,200); y=U(171,265)
 ball(x,y,-6,U(24,60),U(30,60),U(12,39),pick(['4a6b62','527768','50766a']),11,6)
group('Path - riverside shared section')
box(0,40,-.08,3.1,204,.16,foot)
for i in range(-10,85,3):
 for s in [-1,1]:
  box(s*1.582,i,.003,.064,2.988,.026,'a8a59b')
for y in [42.25,54.7]:
 box(3.08,y,-.058,3.15,2.85,.116,foot)
group('Local street and crosswalks')
box(8.4,31,-.12,7.6,225,.24,asphalt)
box(29,48.5,-.118,112,9.6,.24,asphalt)
for start,end in [(-75,43.65),(53.35,142)]:box(13.24,(start+end)/2,-.04,2.1,end-start,.19,'aaa99f:1')

box(0,48.5,-.038,51,9.6,.092,asphalt)
for yy in (43.53,53.48):
 box(-11.9,yy,-.032,19,.4,.24,"aaaaa0")
 for z in [.48,.94]:box(-11.9,yy,z,19,.089,.095,"818e91")
 for j in range(20):box(-21.46+j,yy,.50,.085,.09,.92,"7c898b")
for x in (4.5,12.29):
 for j in range(-20,105):
  if 39<j<58:continue
  box(x,j,.059,.20,.992,.14,'bdbbb0:1')
for y in [42.3,54.8]:
 for i in range(9): box(4.88+i*.88,y,.011,.435,2.38,.016,'e9e6db:8')
box(6.53,40.45,.009,3.62,.42,.014,'edeade:8')
box(10.28,56.6,.009,3.60,.42,.014,'edeade:8')
for x in [4.98,11.82]:
 for a,b in [(-37,40.2),(57,135)]:
  box(x,(a+b)/2,.007,.105,b-a,.01,'f0ebdb:8')
for y in range(-26,145,6):
 if 40<=y<=56:continue
 box(8.40,y,.007,.13,2.92,.012,'ece9df:8')
for s in [-1,1]:
 for i in range(9): box(8.4+s*(7.8+i*6),48.5,.019,3,.12,.01,white)
for y in range(-8,100,11):
 if 37<y<60:continue
 for x in [4.745,12.055]:
  box(x,y,.008,.225,.62,.018,'434849')
  for j in range(12): box(x,y-.26+.047*j,.021,.19,.024,.014,'232728')
for y in [17,35,64]:
 rod((7,y,.001),(7,y,.01),.32,'464b4d:1',30)
 rod((7,y,.01),(7,y,.012),.283,'59615d:1',30)
 for i in range(5): box(7,y+(i-2)*.078,.013,.37,.018,.002,'3e4443')
# Steel beams along the shared path, leaving the intersection clear.
group('White crash barrier')
for a,b in [(4,19),(24,38),(59,99)]:
 for i in range(a,b+1,2):
  rod((3.91,i,-.02),(3.91,i,.72),.062,'c8c8bc',10)
  rod((3.91,i,.714),(3.91,i,.73),.069,white,10)
 for z in [.45,.598]:
  box(4.044,(a+b)/2,z,.108,b-a,.125,'dadbd3')
  box(4.044,(a+b)/2,z+.065,.076,b-a,.016,'a5aaa6')
 for i in range(a,b+1,4):
  rod((3.91,i,.7),(3.91,i,.9),.019,silver)
  rod((3.91,i-.025,.9),(3.91,i+.025,.9),.061,white,14)
  rod((3.91,i-.03,.9),(3.91,i-.026,.9),.045,'ffae2c',14)
# Timber/slate Japanese houses, two-storey balconies, sliding windows, cladding.
def home(x,y,w,d,sz):
 wall=pick(['ddd6c3','e8e2d6','bbb9ad','e7ddd1','d8c6ae','cbcec6'])
 roof=pick(['535660','5e6870','704c3b','414950','575354'])
 b=x-w/2;f=y-d/2
 box(x,y,sz/2-.08,w,d,sz+.16,wall)
 box(x,y,.18,w+.06,d+.05,.45,'999d99')
 box(x,y,sz-.02,w+.12,d+.13,.16,roof)
 for s in [-1,1]:
  q((x+s*(w*.5+.5),f-.48,sz),(x+s*(w*.5+.5),y+d/2+.48,sz),(x,y+d/2+.48,sz+1.72),(x,f-.48,sz+1.72),roof)
  box(x+s*(w*.5+.48),y,sz-.04,.08,d+1,.15,roof)
  for j in range(1,10):box(x+s*j*(w/2+.48)/10,y,sz+1.72*(1-j*.1)+.019,.06,d+.97,.033,roof)
 for k in (f,y+d/2):poly([(b,k,sz-.1),(x+w/2,k,sz-.1),(x,k,sz+1.72)],[(0,1,2)],wall)
 box(x,y,sz+1.75,.24,d+1.04,.14,roof)
 for k in range(2):
  z=1.56+k*(sz-.25)*.5
  for j in [-1,1]:
   yy=y+j*d*.255; xx=x+j*w*.23
   box(b-.055,yy,z,.12,2.08,1.62,dark)
   box(b-.128,yy,z,.048,1.96,1.47,glass)
   box(b-.163,yy,z,.034,.057,1.53,'c7c8bf')
   box(b-.202,yy,z+.85,.46,2.33,.08,roof)
   box(xx,f-.06,z,1.82,.12,1.39,dark)
   box(xx,f-.13,z,1.7,.035,1.27,glass)
   box(xx,f-.16,z,.05,.04,1.34,'c6c8c6')
   box(xx,f-.22,z+.76,2.1,.51,.07,roof)
   if R.random()<.36: box(b-.17,yy+.76,z,.04,.4,1.37,'ceceb9')
  if k:
   box(b-.58,y,z-.77,1.16,d*.68,.16,wall)
   for h in [z-.61,z+.18]:box(b-1.14,y,h,.06,d*.68,.052,dark)
   for i in range(18):box(b-1.14,y+d*.68*(i/17-.5),z-.24,.023,.026,.85,dark)
 box(b-.08,y,1.18,.16,1.13,2.30,'604a3b')
 box(b-.17,y-.37,1.09,.05,.042,.43,silver)
 box(b-.39,y,2.48,.85,1.83,.12,roof)
 box(b-.33,f+.82,.52,.58,.91,.85,'deded3')
 rod((b-.65,f+.82,.53),(b-.61,f+.82,.53),.33,'797f7c',16)
 for yy in [f+.1,f+d-.1]:
  rod((b-.14,yy,0),(b-.14,yy,sz),.056,'8c8983')
 if R.random()>.45:
  rod((x,y,sz+1.7),(x,y,sz+3.66),.019,dark)
  box(x,y,sz+3.44,1.44,.03,.025,dark)
  for j in range(6):box(x-.54+j*.21,y,sz+3.44,.026,.67,.032,dark)
for i,x in enumerate((20.4,33.6,-29,-43)):
 group('Homes %d'%i)
 for y in range(-10,113,11):
  if abs(y-48.5)<11:continue
  home(x+U(-1,1),y+U(-.8,.8),U(6.5,8.65),U(7.,9.85),U(5.7,6.7))
for i,x in enumerate((48,-35,26,-20,62,7)):
 group('Apartment %d'%i)
 y=[66,74,102,98,18,137][i];levels=[5,6,8,4,5,5][i];w=23
 box(x,y,levels*1.54,w,11,levels*3.08,'d3c4af')
 for k in range(levels):
  for j in range(6):
   xx=x-9.65+3.85*j
   box(xx,y-5.6,1.45+k*3.08,3.04,.22,2.14,glass)
   box(xx,y-5.75,1.45+k*3.08,.085,.1,2.14,'b1bec1')
   box(xx-1.85,y-6.21,1.5+k*3.08,.13,1.57,3.04,'dfdbd2')
  box(x,y-6.2,.11+k*3.08,w+1,1.84,.20,'d8d7c8')
  box(x,y-7,.56+k*3.08,w+.5,.17,1.04,'aaa79d')
  box(x,y-7,1.13+k*3.08,w+.6,.12,.05,dark)
 box(x,y,levels*3.08,w+.64,11.4,.32,white)
 box(x+6,y,levels*3.08+1.13,5,4,2.29,'babcb7')
group('Utilities and distribution cables')
for x,ys in [(13.48,[-12,7,25,40,57,76,95,115]),(-21,[6,28,41,60,78,94])]:
 for n,y in enumerate(ys):
  rod((x,y,-.3),(x,y,11.78),.215,'999b94',12,.139)
  for z in [7.1,9.4,11]:
   box(x,y,z,2.28,.095,.11,'777e7f')
   for a in [-1,0,1]:
    rod((x+a,y,z),(x+a,y,z+.28),.043,white,7)
    if n:
     yl=ys[n-1];line([(x+a,yl+(y-yl)*j/12,z+.28-(.22+abs(a)*.17)*sin(pi*j/12)) for j in range(13)],.021 if z<8 else .012,'383a3b',4)
  if n%2:
   for s in [-1,1]:
    rod((x+s*.48,y,8.1),(x+s*.48,y,9),.29,'85898b',12)
    rod((x+s*.48,y,8.91),(x+s*.48,y,9.04),.314,'51575b',12)
  rod((x,y,1.02),(x,y,1.96),.218,'f6d236',10)
  for i in range(5):rod((x,y,1.05+.19*i),(x,y,1.138+.19*i),.222,black,10)
  rod((x,y,6.9),(x-1.9,y,7.32),.051,silver)
  box(x-1.9,y,7.35,.63,.31,.139,'8e999c')
for z in [6.5,7.2,8.75]:
 line([(13.48-34.48*j/21,40, z-.71*sin(pi*j/21)) for j in range(22)],.017,black,5)
# Vegetation. Forked branches and individual leaf clusters.
fol=['3e642f:6','46703c:6','597d39:6','426035:6','5a843f:6','739744:6','658b3b:6','87a64c:6']
def bush(x,y,z,w,d,h,count):
 ball(x,y,z,w*.87,d*.87,h*.85,pick(fol[:4]),7,5)
 for j in range(count):
  a=U(0,P);t=U(-.93,1);s=sqrt(1-t*t)
  ax=x+w*s*cos(a);ay=y+d*s*sin(a);az=z+t*h
  rad=U(.094,.224)*max(.60,min(w,1.55))
  c=pick(fol[1:8] if t>.12 else fol[:5])
  for i in range(3):
   r=a+i*1.97
   q((ax,ay,az+rad),(ax+rad*cos(r),ay+rad*sin(r),az),(ax+.05,ay,az-rad*.9),(ax-rad*cos(r),ay-rad*sin(r),az+.03),c)
def tree(x,y,h,detail):
 rod((x,y,-.1),(x,y,h*.66),.036*h,'5d5145',9,.015*h)
 for j in range(8):
  a=j*2.395;r=U(.095,.246)*h; X=x+r*cos(a);Y=y+r*sin(a);Z=U(.58,.86)*h
  rod((x,y,h*U(.31,.53)),(X,Y,Z),h*.016,'675649',6,h*.007)
  bush(X,Y,Z,h*.145,h*.155,h*.158,detail)
 bush(x,y,h*.93,h*.22,h*.20,h*.19,detail+7)
for n,x in enumerate([-2.28,3.29,14.08,-20.8]):
 group('Trees %d'%n)
 for y in [[-3,16,28,38,61,74,85,98],[22,35,61,76,101],[2,18,33,60,73,96],[0,17,26,39,59,81,98]][n]:
  tree(x+U(-.25,.23),y,U(4.2,8.1),54 if y<63 and x>-10 else 12)
group('Hedgerows')
for x in [14.66,-2.27]:
 for j in range(0,79,2):
  if abs(j-48)<10 or R.random()<.37:continue
  bush(x,j,.45,.66,1.29,U(.4,.8),29)
group('River grass')
for i in range(19400):
 y=U(-3,68);x=U(1.63,4.34) if i%2 else U(-5.2,-1.63)
 if 40.5 < y < 56.5:continue
 h=U(.068,.295); z=-.042+min(0,x+2.6)*.254; w=U(.009,.025);c=pick(['71933a:6','96ae4d:6','648033:6','abbb54:6','708730:6','548039:6','b8b657:6'])
 poly([(x-w,y,z),(x+w,y,z),(x+U(-.135,.14),y+U(-.095,.12),z+h)],[(0,1,2)],c)
 if i%45==0:ball(x,y,z+h,.032,.028,.028,'f6d863',5,3)
group('Local street - tactical paving')
for y in [42.35,54.8]:
 for x in [4.21,12.63]:
  for j in range(6):
   box(x,y+(j-2.5)*.30,.059,.30,.295,.019,'e3b741')
   for a in range(5):
    for b in range(5):box(x+(a-2)*.054,y+(j-2.5)*.30+(b-2)*.054,.073,.022,.022,.01,'efca62')
def signal(x,y,z):
 group('Signal mast')
 rod((x,y,0),(x,y,z+.86),.125,'687678',12,.082)
 rod((x,y,z+.61),(x+4.20,y,z+.61),.084,'717f80',10)
 for j in [2.0,3.1]:
  rod((x+j,y,z+.61),(x+j,y,z),.046,dark)
 x+=2.55
 box(x,y,z,1.68,.316,.57,'626d6b')
 box(x,y-.176,z,1.64,.05,.529,'3a4745')
 for i in range(3):
  px=x+(i-1)*.535
  rod((px,y-.26,z),(px,y-.20,z),.232,'172323',25)
  rod((px,y-.288,z),(px,y-.255,z),.181,'293731',27)
  for j in range(13):
   a=(j-6.5)*pi/13;b=a+pi/13
   q((px+.226*sin(a),y-.225,z+.226*cos(a)),(px+.226*sin(b),y-.225,z+.226*cos(b)),(px+.226*sin(b),y-.52,z+.226*cos(b)),(px+.226*sin(a),y-.52,z+.226*cos(a)),dark)
  if i==1:continue
  def lit(t,x=px,y=y,z=z,i=i):return tr(x,y-(.305 if (t<19.75)==(i==2) else .057),z)
  group('Red' if i==2 else 'Green',lit)
  rod((0,-.006,0),(0,.008,0),.172,'ff2019:7' if i==2 else '00f59d:7',32)
  group('Visors')
signal(4.14,55.98,5.11)
group('Intersection detail')
for x in (4.28,12.45):
 for y in (40,56.86):
  for i in (0,1):
   yy=y+(i*1.05)*(-1 if y<50 else 1)
   rod((x,yy,.03),(x,yy,.86),.042,'e68437',10)
   for j in [.55,.71]:rod((x,yy,j),(x,yy,j+.092),.044,white,10)
for x,y in [(13.32,32.23),(13.04,63.3)]:
 rod((x,y,0),(x,y,3.68),.046,silver)
 rod((x,y-.034,3.25),(x,y+.034,3.25),.378,'c44029',26)
 rod((x,y-.042,3.25),(x,y-.035,3.25),.319,'215c99',26)
 # No parking.
 rod((x-.24,y-.053,3.49),(x+.24,y-.053,3.01),.042,'cd4434',7)
# Crescent-profile car bodies with glass, running gear and lamps.
def car(name,coat,pose,van=False):
 group(name,pose)
 w=.856; L=1.96
 def outline(y,ww,z,h):
  return [(X*ww,y,z+H*(h-z)) for X,H in [(-.93,0),(-1,.16),(-1,.79),(-.94,.94),(-.68,1),(.68,1),(.94,.94),(1,.79),(1,.16),(.93,0)]]
 def bridge(a,b,c):
  for j in range(len(a)):q(a[j-1],a[j],b[j],b[j-1],c)
 low=[(-1.98,.89,.29,.81),(-1.84,.993,.23,.96),(-1.41,1,.21,1.03),(.88,1,.21,.98),(1.76,.975,.235,.84),(1.98,.91,.26,.72)]
 rings=[outline(y,w*f,z,h) for y,f,z,h in low]
 for a,b in zip(rings,rings[1:]):bridge(a,b,coat)
 for a in [rings[0],rings[-1]]:poly(a,[tuple(range(10))],coat)
 h=1.81 if van else 1.49
 cback=-1.76 if van else -1.27;cfront=.74 if van else .46
 a=[(-.819,-1.82,.949),(-.817,1.22,.90),(.817,1.22,.90),(.819,-1.82,.949)]
 b=[(-.711,cback,h-.077),(-.702,cfront,h-.077),(.702,cfront,h-.077),(.711,cback,h-.077)]
 bridge(a,b,'304958:3')
 box(0,(cfront+cback)*.5,h-.046,1.44,cfront-cback+.06,.094,coat)
 for aa,bb in zip(a,b):rod(aa,bb,.057,coat,7)
 for s in (-1,1):
  rod((s*.814,-.27,.918),(s*.711,-.27,h-.07),.058,black)
  box(s*.855,-.21,.547,.025,.026,.606,'4b5456')
  for y in [-.99,-.065]:box(s*.86,y,.82,.033,.17,.035,silver)
  ball(s*.932,.917,1.023,.116,.11,.067,coat)
  box(.596*s,1.909,.684,.395,.155,.124,'ecf0dc')
  box(.743*s,-1.929,.698,.236,.117,.239,'a02622')
  for y in (-1.21,1.23):
   rod((s*.682,y,.321),(s*.877,y,.321),.317,rubber,22)
   rod((s*.877,y,.321),(s*.88,y,.321),.211,'8b9191',22)
   rod((s*.881,y,.321),(s*.891,y,.321),.145,black,18)
   for j in range(6):
    a=j*pi/3
    rod((s*.89,y,.321),(s*.89,y+.19*sin(a),.321+.19*cos(a)),.023,silver,5)
 box(0,1.986,.53,1.13,.023,.26,'26303a')
 for i in range(3):box(0,2,.425+i*.09,1.07,.018,.011,silver)
 for s in [-1,1]:box(0,s*2.008,.46,.363,.041,.185,'efeace')
for i,y in enumerate([10,16,24,30,36,60,65,71,77,82]):
 car('Parked %d'%i,pick([white,'354153','cbcdd1','88483c','9bb4bb']),lambda t,y=y:tr(16.9,y,0,pi/2),i%2)
car('Local van','e8e8de',lambda t:tr(10.46,31-6*min(t,8),0,pi),True)
car('Cross traffic','becacc',lambda t:tr(-30+6.6*max(0,min(8.1,t-8.48)),50.56,.01,-pi/2))
car('East curb','c9c7c3',lambda t:tr(10.27,59.58,.01,pi),True)
# A swaying headset and a bell stay within the lower edge of the rider's field of view.
def camera(t):
 if t>=24:return districtCamera(t)
 if t<9:
  v=max(0,min(1,(4.65-t)/2.85))
  y=slow(t,3.13,1.8,2.85)
  x=-.43-.17*ease((t-1)/3)+.025*sin(t*3)*v
  z=1.53+.011*v*sin(t*7)
  yaw=-.11*exp(-((t-4.25)/1.0)**2)+.018*sin(t*1.8)*v
  pitch=-.129-.025*exp(-((t-4.7)/1.05)**2)
 else:
  u=t-9;v=max(0,min(1,(4.7-u)/3.4))
  y=25.28+slow(u,4.23,1.3,3.4)
  x=5.49+.022*sin(u*4)*v; z=1.535+.008*v*sin(u*9)
  yaw=-.093-.26*exp(-((t-17.02)/1.31)**2)+.285*exp(-((t-21.4)/.6)**2)-.305*exp(-((t-22.88)/.61)**2)
  pitch=-.141-.085*exp(-((t-13.21)/1.)**2)+.104*exp(-((t-19.75)/1.3)**2)
 return (x,y,z,yaw,pitch)
def bars(t):
 x,y,z,a,b=camera(t);return tr(x+(.49 if 24<=t<33 else 0),y,z-.445,.023*sin(t*2.9)*(1-ease((t-3)/1.5)) if t<9 else 0)
group('First-person handlebars',bars)
line([(-.39,.684,.045),(-.21,.717,.045),(-.096,.813,.004),(.096,.813,.004),(.21,.717,.045),(.39,.684,.045)],.015,silver,10)
rod((0,.55,-.06),(0,.812,0),.026,'29333b',14)
rod((-.056,.811,.004),(.056,.811,.004),.026,'343e44',14)
for s in (-1,1):
 rod((.235*s,.71,.046),(.385*s,.685,.046),.026,'293338',12)
 for j in range(11):rod(((.253+.011*j)*s,.708-.0018*j,.046),((.257+.011*j)*s,.707-.0018*j,.046),.027,'343e42',10)
 rod((s*.208,.723,.05),(s*.236,.716,.049),.029,black,12)
 line([(s*.21,.74,.051),(s*.24,.814,.037),(s*.36,.79,.027)],.009,dark)
 line([(s*.21,.74,.038),(s*.178,.843,.01),(s*.1,.96,-.091),(-s*.05,1,-.23)],.0045,black)
ball(.171,.769,.09,.036,.036,.028,'b7bec3:4',16,8)
rod((.17,.77,.008),(.17,.77,.084),.009,dark)
# Utility bicycle. Local +Y is forward. Frame and wheels are separate animated meshes.
def oncoming(t):return tr(.762+.028*sin(2.8*t),25.1-2.88*t,0,pi+.014*sin(3.11*t))
group('Rider - gloves and sleeves',bars)
for s in [-1,1]:
 rod((.435*s,.297,-.117),(.314*s,.618,.047),.079,'34444e',14,.056)
 rod((.337*s,.572,.028),(.31*s,.633,.05),.063,'243340',14,.054)
 ball(.299*s,.672,.065,.071,.092,.052,'273744',16,8)
 ball(.298*s,.662,.097,.056,.063,.022,'465760',12,6)
 for j in range(4):
  x=s*(.254+.027*j)
  rod((x,.697,.099),(x,.739,.063),.014,'18242f',9)
  rod((x,.739,.063),(x,.738,.027),.014,'17222c',9)
 rod((s*.255,.632,.069),(s*.244,.694,.039),.022,'202e3a',10)
group('Oncoming city bicycle',oncoming)
tube='136674:4'
for s in [-1,1]:
 line([(s*.069,-.53,.341),(s*.062,-.09,.789),(0,.338,.704),(0,.395,.852)],.021,tube,10)
 line([(s*.069,-.53,.341),(s*.067,-.018,.304),(0,.338,.704),(s*.058,.518,.341)],.019,tube,10)
 rod((s*.061,-.55,.64),(s*.061,-.53,.341),.009,silver)
rod((0,-.02,.30),(0,-.111,.91),.022,tube)
rod((0,.34,.73),(0,.405,1.043),.017,silver)
ball(0,-.121,.918,.113,.14,.044,'352d2d',12)
line([(-.31,.287,1.054),(-.2,.323,1.053),(-.11,.401,1.042),(.11,.401,1.042),(.2,.323,1.053),(.31,.287,1.054)],.014,silver)
for s in (-1,1):rod((s*.202,.325,1.055),(s*.309,.286,1.055),.019,black)
for j in range(10):box(0,.59,.775+.022*j,.352+.009*j,.013,.008,dark)
for s in [-1,1]:
 for i in range(11):
  x=s*(i*.017+.012)
  rod((x,.59,.77),(x*1.2,.59,.98),.0036,black,4)
 for i in range(7):box(s*(.176+.006*i),.50,.78+i*.032,.009,.20,.009,dark)
box(0,.508,.778,.35,.236,.023,dark)
rod((0,.515,.731),(0,.655,.731),.037,black,14);rod((0,.652,.731),(0,.669,.731),.03,'fff3cb:7',12)
rod((-.088,-.019,.302),(.093,-.019,.302),.055,black,14)
for y in [-.53,.518]:
 group('Spoked wheel',lambda t,y=y:oncoming(t)@tr(0,y,.343)@tilt(-2.88*t/.343))
 hoop(0,0,0,.32,.023,'242426',48,8);hoop(0,0,0,.296,.009,silver,42,6)
 rod((-.061,0,0),(.061,0,0),.034,dark)
 for i in range(24):
  a=P*i/24
  rod((.024*(1 if i%2 else -1),0,0),(0,.298*cos(a),.298*sin(a)),.0017,'979e9d',4)
 box(0,.23,0,.019,.033,.076,'ffb53e')
# A compact rig with separate bones for gait, the cranks, limbs and shoes.
def walk(t):return tr(-.532+.034*sin(t*5.25),9.60+1.018*t,.0)
def cross(t):return tr(3.17+1.326*max(0,t-11.93),42.41,.009,-pi/2)
def human(name,base,coat,pants,cap,ride=False):
 skin='c98e6d';hair='312827';bag='28434f'
 def phase(t):return t*4.5 if ride else (t if base==walk else max(0,t-11.93))*5.25
 def hip(t):return vec(0,-.101,.959) if ride else vec(.022*sin(phase(t)),0,.928+.024*cos(2*phase(t)))
 def trunk(t):return base(t)@tr(*hip(t),a=.022*sin(phase(t)) if ride else .085*sin(phase(t)))@tilt(-.31 if ride else -.039)
 group(name+' / jacket',trunk)
 # Torso loft.
 rings=[]
 for z,x,y in [(-.025,.163,.113),(.13,.149,.108),(.33,.178,.122),(.465,.191,.098),(.52,.102,.079)]:
  rings.append([(x*cos(P*i/16),y*sin(P*i/16),z) for i in range(16)])
 for a,b in zip(rings,rings[1:]):
  for i in range(16):q(a[i-1],a[i],b[i],b[i-1],coat)
 ball(0,0,-.035,.166,.117,.104,pants,12)
 rod((0,0,.475),(0,.02,.597),.065,skin,12)
 rod((0,0,.46),(0,0,.528),.098,coat,14,.082)
 box(0,.117,.29,.012,.012,.32,'e5dfcf')
 for s in (-1,1):
  ball(s*.174,0,.424,.084,.082,.087,coat,12)
  if not ride:
   line([(s*.105,-.145,.235),(s*.107,-.065,.495),(s*.108,.035,.499),(s*.11,.109,.367)],.022,bag)
 if not ride:
  ball(0,-.133,.244,.143,.091,.211,bag,14,8)
  box(0,-.153,.263,.259,.097,.32,bag)
  box(0,-.223,.205,.229,.036,.139,'335261')
  box(0,-.245,.248,.183,.008,.012,'d9dace')
  box(.062,-.245,.174,.041,.009,.033,'cfab7b')
 def head(t):return trunk(t)@tr(0,.038,.659)@tilt(.27 if ride else .009)
 group(name+' / head',head)
 ball(0,0,0,.097,.106,.126,skin,18,11)
 ball(0,.033,-.046,.082,.085,.093,skin,14,9)
 ball(0,-.035,.028,.104,.091,.121,hair,16,9)
 ball(0,.112,-.009,.018,.016,.024,skin)
 for s in (-1,1):
  ball(s*.092,.004,-.013,.018,.021,.033,skin)
  ball(s*.039,.099,.011,.019,.007,.006,'533b32')
  line([(s*.017,.108,.029),(s*.05,.099,.033),(s*.063,.086,.03)],.003,hair,5)
  if ride:
   line([(s*.092,.031,.061),(s*.078,.063,-.084),(s*.04,.084,-.113)],.006,black)
   ball(.047*s,.109,.011,.048,.014,.026,'273941:3',12)
 box(0,.113,-.055,.043,.004,.005,'75483b')
 ball(0,-.004,.096,.111,.135,.073,cap,16,8)
 ball(0,.117,.06,.099,.081,.01,cap,14,6)
 if ride:
  for i in [-1,0,1]:ball(.052*i,.008,.162-.009*abs(i),.014,.074,.008,dark,10)
 else:
  ball(0,-.131,.063,.054,.014,.017,hair)
 def foot(t,s):
  p=phase(t)+(0 if s==1 else pi)
  if ride:return vec(s*.119,-.023+.166*sin(p),.393+.166*cos(p))
  q=p%P/P;stride=(1.018 if base==walk else 1.326)*P/5.25
  if base==cross and t<=11.93:return vec(s*.09,.022*s,.086)
  return vec(s*.092,stride*(.25-q if q<.5 else .25-q+ease((q-.5)*2)),.086+(.142*sin(P*(q-.5))**1.4 if q>.5 else 0))
 def knee(t,s):
  a=hip(t)+vec(s*.091,0,0);c=foot(t,s);d=c-a;f=unit(vec(0,-d[2],d[1]))
  return .5*(a+c)+f*sqrt(max(.0003,.447**2-np.dot(d,d)*.25))
 def shoulder(t,s):return (np.linalg.inv(base(t))@trunk(t)@vec(s*.187,.001,.422,1))[:3]
 def hand(t,s):
  if ride:return vec(s*.26,.303,1.077)
  return hip(t)+vec(s*.222,-s*.215*cos(phase(t))+.055,-.16+.02*cos(2*phase(t)))
 def elbow(t,s):
  a=shoulder(t,s);b=hand(t,s)
  return (a+b)*.5+vec(s*.028,-.07,-.078 if ride else -.012)
 for s in [-1,1]:
  def thigh(t,s=s):return base(t)@seg(hip(t)+vec(s*.092,0,-.028),knee(t,s))
  def shin(t,s=s):return base(t)@seg(knee(t,s),foot(t,s))
  def upper(t,s=s):return base(t)@seg(shoulder(t,s),elbow(t,s))
  def lower(t,s=s):return base(t)@seg(elbow(t,s),hand(t,s))
  for part,fun,col,r1,r2 in [('thigh',thigh,pants,.089,.069),('shin',shin,pants,.071,.045),('sleeve',upper,coat,.078,.055),('cuff',lower,coat,.058,.036)]:
   group(name+' / '+part+str(s),fun)
   rod((0,0,-.048),(0,0,1.04),r1,col,11,r2)
   if part in ['thigh','sleeve']:ball(0,0,1,r2,r2,.17,col,11)
   if part=='cuff':rod((0,0,.86),(0,0,.97),.044,white,11)
  group(name+' / shoe'+str(s),lambda t,s=s:base(t)@tr(*foot(t,s)))
  ball(0,.055,-.021,.057,.137,.057,'394047',12)
  ball(0,.066,-.067,.058,.142,.019,white,14)
  box(0,.05,-.003,.104,.032,.012,'c4c9c3')
  group(name+' / hand'+str(s),lambda t,s=s:base(t)@tr(*hand(t,s)))
  ball(0,0,-.017,.042,.048,.058,skin,10)
  if ride:
   group('Pedal'+str(s),lambda t,s=s:base(t)@tr(*foot(t,s)))
   box(0,0,-.091,.108,.073,.023,dark)
   group('Crank'+str(s),lambda t,s=s:base(t)@seg(vec(.095*s,-.02,.302),foot(t,s)-vec(0,0,.09)))
   rod((0,0,0),(0,0,1),.013,silver)
human('Cyclist',oncoming,'db693d','334056','f0e7db',True)
human('River walker',walk,'347d9d','454954','f4edde')
human('Crossing walker',cross,'e3a63d','293643','9f483d')
exec(Path('districts.py').read_text())
def write():
 animfile=open('river.bin','wb');cameras=np.array([camera(i/FPS) for i in range(N)],dtype='<f4')
 keep=[o for o in objects if o[1]]
 animfile.write(struct.pack('<4I',len(keep),len(mlist),N,FPS));animfile.write(bytes(sum(mlist,[])))
 animfile.write(cameras.tobytes())
 chapters=[]
 by_id={id(o):i for i,o in enumerate(objects)}
 for obj in keep:
  name,v,f,m,a=obj
  _,chapter,lo,hi=next(b for b in reversed(bounds) if by_id[id(obj)]>=b[0])
  if a==bars:chapter='00   Rider';lo,hi=0,57
  if lo==0 and (name in ('Oncoming city bicycle','Spoked wheel') or name.startswith(('River walker','Cyclist','Pedal','Crank'))):hi=9
  chapters.append(chapter)
  ident=name.encode()[:63].ljust(64,b'\0')
  mats=np.empty(0)
  if a:
   frames=np.arange(lo*FPS,hi*FPS)
   mats=np.array([a(i/FPS)[:3] for i in frames],dtype='<f4')[np.clip(np.arange(N)-lo*FPS,0,len(frames)-1)]
  animfile.write(ident+struct.pack('<3I',len(v),len(f),int(a is not None)))
  for arr,d in [(v,'<f4'),(f,'<u4'),(m,'<u4'),(mats,'<f4')]:animfile.write(np.asarray(arr,dtype=d).tobytes())
 Path('chapters.json').write_text(json.dumps(chapters))
 animfile.close();print(len(keep),'parts',sum(len(f) for _,_,f,_,_ in keep),'triangles')
if __name__=='__main__':write()
