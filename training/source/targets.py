from reader import read
import json,os,sys,re,numpy as np
source=sys.argv[1]
ground='.'
cam,parts,col=read('river.bin')
times=json.load(open(source+'.json'))
ts=[f['seconds'] for f in times['frames'] if f['seconds']<57]
raw=np.memmap(source+'.raw',np.uint16,'r',shape=(len(ts),720,1280,2))
def labels(idx,sec):
 f=raw[idx].copy()
 # Respect the same masking as the browser player.
 f[:85,:300]=0; f[:87,1000:]=0; f[600:,:]=0
 ids,colors=f[:,:,0].astype('i2')-1,f[:,:,1]
 labels=[]
 def box(key,mask,minimum=160,dim=10):
  y,x=np.where(mask)
  if len(x)<minimum:return
  x1,y1,x2,y2=x.min()//2,y.min()//2,x.max()//2,y.max()//2
  if min(x2-x1+1,y2-y1+1)<dim:return
  labels.append([key,*map(int,(x1,y1,x2-x1+1,y2-y1+1))])
 def obj(key,lo,hi=None,minimum=160,dim=10):
  box(key,(ids>=lo)&(ids<=(hi or lo)),minimum,dim)
 if sec<9:
  obj('walker',63,76)
  box('rider',((ids>=45)&(ids<=52))|((ids>=55)&(ids<=60)))
  box('bike',((ids>=42)&(ids<=44))|((ids>=53)&(ids<=54))|((ids>=61)&(ids<=62)))
 elif sec<24:
  obj('walker',77,90)
  obj('crosscar',38)
  obj('van',39)
  obj('red',25,None,10,2)
  obj('green',23,None,10,2)
 elif sec<33:
  for i in range(5):obj('shopper'+str(i),96+14*i,109+14*i)
 elif sec<41:
  obj('walker',168,181)
  obj('far',182,195)
  for i in range(5):obj('car'+str(i),196+i)
 elif sec<48:
  box('bike',((ids>=203)&(ids<=205))|((ids>=214)&(ids<=215))|((ids>=222)&(ids<=223)))
  box('rider',((ids>=206)&(ids<=213))|((ids>=216)&(ids<=221)))
  obj('jogger',224,237)
 else:
  obj('neighbourA',240,253)
  obj('neighbourB',254,267)
 if sec>=33:
  k=next(i for i,c in enumerate(col) if bytes(c[:3]).hex()=='2259af')
  mask=colors==k
  if sec<41:
   # Limit the reference to the near sign via its projected centre.
   fr=round(20*sec)
   x,y,z,a,b=cam[fr]
   from math import sin,cos
   o=np.array([361.933-x,6.686-y,2.39-z])
   forward=np.array([-sin(a)*cos(b),cos(a)*cos(b),sin(b)])
   right=np.array([cos(a),sin(a),0.])
   up=np.array([sin(a)*sin(b),-cos(a)*sin(b),cos(b)])
   if o @ forward > 0:
    m=1280*.539/(o @ forward)
    x0=640+m*(o@right);y0=360-m*(o@up)
    r,c=np.ogrid[:720,:1280]
    mask &= ((c-x0)**2 + (r-y0)**2) < (.38*m)**2
    box('blue',mask,160,10)
  else:box('blue',mask,160,10)
 return labels
out=[]
for i,s in enumerate(ts):
 t=labels(i,s)
 out.append(t)
 print(s,' '.join(l[0]+','.join(str(z) for z in l[1:]) for l in t))
open(source+'.txt','w').write('\n'.join('  ['+str(s)+','+json.dumps(t,separators=(',',':'))+'],' for s,t in zip(ts,out)))
