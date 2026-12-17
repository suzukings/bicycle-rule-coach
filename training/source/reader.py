import numpy as np,sys,struct
from math import sin,cos
def read(f):
 with open(f,'rb') as fp:
  nobj,ncol,nf,fps =struct.unpack('<4I',fp.read(16))
  col=np.fromfile(fp,'u1',4*ncol).reshape(-1,4)
  cam=np.fromfile(fp,'<f4',nf*5).reshape(nf,5)
  parts=[]
  for i in range(nobj):
   key=fp.read(64).split(b'\x00')[0].decode()
   nv,ntri,dyn=struct.unpack('<3I',fp.read(12))
   v=np.fromfile(fp,'<f4',nv*3).reshape(-1,3)
   tri=np.fromfile(fp,'<u4',ntri*3).reshape(-1,3)
   mats=np.fromfile(fp,'<u4',ntri)
   tr=np.fromfile(fp,'<f4',nf*12).reshape(nf,3,4) if dyn else None
   parts.append((key,v,tri,mats,tr))
  return cam,parts,col
if __name__=='__main__':
 cam,parts,col=read(sys.argv[1])
 for i,(key,v,tri,mats,tr) in enumerate(parts):
  print(('%03d'%i), key, len(v), '*' if tr is None else '')
