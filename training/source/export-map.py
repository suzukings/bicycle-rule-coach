"""Create compact WebGL meshes from the original lesson's scene.py output.
python export-map.py [path to directory containing river.bin and chapters.json]
No camera tracks, bounding boxes, labels or detector output are exported.
"""
from pathlib import Path
import sys,struct,json,numpy as np
from reader import read
source_dir=Path(__file__).resolve().parent
data_dir=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else source_dir
out=source_dir.parent/'maps'
out.mkdir(exist_ok=True)
_,parts,palette=read(data_dir/'river.bin')
chap=json.loads((data_dir/'chapters.json').read_text())
# Use the same procedural mesh primitives as the editable Blender project.
exec((source_dir/'scene.py').read_text().split("group('River basin")[0])
group('Scooter')
rod((0,.773,-.48),(0,.723,.04),.032,'172c36',18)
rod((-.378,.718,.05),(.378,.718,.05),.022,'344554:4',18)
for s in (-1,1):
 rod((.187*s,.718,.05),(.38*s,.718,.05),.031,'162028',14)
 for i in range(4):rod((s*(.187+i*.009),.718,.05),(s*(.192+i*.009),.718,.05),.033,'425965',14)
 rod((s*.162,.718,.05),(s*.187,.718,.05),.037,'03bb98',14)
 rod((s*.191,.718,.045),(s*.328,.8,.061),.009,'45545c',10)
 line([(s*.175,.718,.04),(s*.111,.803,-.055),(s*.013,.815,-.117)],.005,'14222b')
box(0,.718,.064,.159,.09,.084,'223843')
box(0,.709,.108,.131,.067,.008,'102626')
for i in range(4):box(-.047+.021*i,.709,.114,.013,.029,.006,'39f6be:7')
ball(.128,.709,.086,.022,.019,.014,'fcb54a')
group('Powered chair')
for s in (-1,1):
 box(.307*s,.455,-.013,.109,.479,.146,'233644')
 box(.307*s,.466,.058,.121,.434,.039,'213039')
 rod((.307*s,.42,-.35),(.307*s,.566,0),.024,silver)
 box(.277*s,.627,-.074,.029,.189,.052,'3eb39c')
 ball(.164*s,.472,-.04,.107,.187,.108,'32444f',16,10)
# Joystick with rubber gaiter, blue battery indicators and a right hand.
box(.269,.692,.076,.163,.23,.081,'203942')
box(.269,.793,.116,.133,.07,.016,'16252b')
for i in range(4):box(.226+.023*i,.793,.129,.014,.023,.006,'36e4c6:7')
for i in range(5):
 rod((.265,.663,.12+i*.007),(.265,.663,.128+i*.007),.043-i*.005,'151e27',16)
rod((.265,.663,.145),(.265,.675,.216),.013,silver)
ball(.265,.675,.205,.034,.031,.042,'1a2128')
for s in (-1,1):
 rod((s*.326,.265,.078),(s*.331,.54,.102),.068,'2c4251',14,.048)
 rod((s*.329,.51,.101),(s*.323,.565,.104),.051,'273642',14,.044)
 z=.161 if s==1 else .103
 ball(.318*s,.602,z,.057,.084,.045,'bb8665',14,8)
 for j in range(4):
  x=s*(.288+.018*j)
  rod((x,.623,z+.024),(x,.687-j*.009,z+.01),.011,'c89470',10)
 ball(.272*s,.618,z+.018,.024,.049,.021,'c99575')
def pack(key,groups,t0,t1,x0):
 with (out/(key+'.bin')).open('wb') as f:
  f.write(struct.pack('<4I',0x31524342,0,0,0))
  count=0
  def put(v,tri,rgba,tr=None,mode=0):
   nonlocal count
   # Keep 16-bit indices for older WebGL 1 drivers.
   v=np.asarray(v);tri=np.asarray(tri)
   for first in range(0,len(tri),21000):
    geom=v[tri[first:first+21000].reshape(-1)]
    offset=(geom.max(axis=0)+geom.min(axis=0))/2
    extent=np.maximum((geom.max(axis=0)-geom.min(axis=0))/65530,1e-7)
    xyz=np.round((geom-offset)/extent).astype('<i2').view('u1').reshape(-1,6)
    pixels=np.repeat(rgba[first:first+21000],3,axis=0)
    records=np.column_stack((xyz,pixels)).astype('u1')
    _,ids,index=np.unique(records.view('V10').ravel(),return_index=True,return_inverse=True)
    # Index in input order to retain vertex-cache locality.
    order=np.argsort(ids)
    index=np.argsort(order)[index]
    verts=records[ids[order]].tobytes()
    k=0 if tr is None else len(tr)
    f.write(struct.pack('<4I6f',mode,len(ids),index.size,k,*offset,*extent))
    if k: f.write(tr.astype('<f4').tobytes())
    b=verts+index.astype('<u2').tobytes()
    f.write(b+bytes((-len(b))%4));count+=1
  for i,(name,v,faces,mats,motion) in enumerate(parts):
   if chap[i][:2] not in groups:continue
   if key=='river' and name.startswith('Crossing walker'):continue
   if key=='crossing' and name.startswith(('River walker','Cyclist','Oncoming','Spoked','Pedal','Crank')):continue
   if key=='cockpits': motion=None
   if motion is not None:
    motion=motion[t0*20:t1*20].copy()
    motion[:,0,3]-=x0
    if np.allclose(motion[0],motion[-1]) and np.allclose(motion,motion[0]):
     v=v@motion[0,:,:3].T+motion[0,:,3]; motion=None
   else: v=v.copy();v[:,0]-=x0
   put(v,faces,palette[mats],motion,1 if chap[i].startswith('00') and name.startswith('First') else (4 if chap[i].startswith('00') else 0))
  if key=='cockpits':
   for idx,(_,v,tri,mats,_) in enumerate(objects):
    put(v,tri,np.array(mlist,dtype='u1')[mats],None,idx+2)
  size=f.tell();f.seek(4);f.write(struct.pack('<I',count))
  print(key,count,size)
for args in [('river',['01'],0,9,0),('crossing',['01'],9,24,0),('station',['03'],24,33,180),('avenue',['04'],33,41,360),('park',['05'],41,48,540),('lane',['06'],48,57,720),('cockpits',['00'],0,1,0)]:
 pack(*args)
