"""Four looping neighbourhoods in a fictional Japanese town. Called from scene.py."""
from PIL import ImageFont
font=ImageFont.truetype(os.getenv('BRC_FONT','/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'),42)
def lettering(x,y,z,label,width,clr=white):
 mask=font.getmask(label,mode='L');w,h=mask.size
 ink=np.array(mask).reshape(h,w)>105
 scale=width/w
 for j,row in enumerate(ink):
  for a,b in np.where(np.diff(np.r_[0,row,0])!=0)[0].reshape(-1,2):
   X=x+(a-w*.5)*scale;X1=x+(b-w*.5)*scale
   Z=z+(.5*h-j)*scale
   q((X,y,Z),(X1,y,Z),(X1,y,Z-scale),(X,y,Z-scale),clr)
def plate(x,y,z,w,h,caption,bg,fg=white):
 box(x,y,z,w,.105,h,bg)
 lettering(x,y-.054,z,caption,min(.89*w,len(caption)*h*.79),fg)
def sharedSign(x,y,z=2.39):
 # Blue sign. Two figures above the bicycle, in white.
 rod((x,y,0),(x,y,z+.15),.037,'aab0ac',12)
 y-=.064
 rod((x,y,z),(x,y+.05,z),.337,white,64)
 rod((x,y-.01,z),(x,y+.008,z),.321,'2259af',64)
 y-=.022
 def stroke(pts,w=.011):line([(x+a,y,z+b) for a,b in pts],w,white,8)
 for dx,sz in [(-.069,1),(.087,.71)]:
  def st(p,w):stroke([(dx+i*sz,.003+j*sz) for i,j in p],w*sz)
  ball(x+dx,y,z+.003+.231*sz,.037*sz,.014,.037*sz,white,12)
  st([(0,.187),(0,.093)],.036)
  for s in [-1,1]:
   st([(0,.116),(.048*s,.018)],.018)
   st([(0,.176),(.082*s,.107)],.014)
  if sz<1:st([(-.037,.085),(.04,.085)],.023)
 stroke([(-.005,.11),(.04,.08)],.01)
 for dx in [-.112,.112]:
  stroke([(dx+.068*cos(i*pi/14),-.151+.068*sin(i*pi/14)) for i in range(29)],.009)
 stroke([(-.112,-.151),(-.046,-.068),(.075,-.068),(0,-.151),(-.112,-.151)],.009)
 stroke([(.112,-.151),(.062,-.035),(.106,-.035)],.009)
 stroke([(0,-.151),(-.052,-.047),(-.077,-.047)],.009)
 plate(x,y,1.84,.65,.226,'歩行者優先','f9f6ec','203d5a')
def electric(x,dy):
 for j in range(4):
  y=dy+j*16
  rod((x,y,-.1),(x,y,9.65),.145,'84817b',12,.096)
  box(x,y,8.74,2.32,.085,.118,'616263')
  for k in [-1,0,1]:
   rod((x+k,y,8.74),(x+k,y,9.04),.068,white)
  for k in range(6):box(x-.127,y,3.1+.46*k,.22,.029,.023,dark)
  rod((x+.207,y,6.22),(x+.207,y,6.99),.215,'747c7d',12)
  rod((x,y,.66),(x,y,1.49),.151,black,14)
  for k in range(4):rod((x,y,.695+.2*k),(x,y,.8+.2*k),.156,'efbd27',14)
  if j<3:
   for dx,z in [(-1,9),(0,9),(1,9),(.09,7.4),(.096,7.25)]:
    line([(x+dx,y+16*k/12,z-.51*sin(k*pi/12)) for k in range(13)],.012,black,4)
def houses(x,dx,n=7,dy=1):
 for j in range(n):
  y=dy+9*j
  if dx>0:home(x+dx,y,6.1,7.1,U(5.45,6.72))
  else:
   start=len(V);home(0,0,6.1,7.1,U(5.45,6.72))
   V[start:]=[(x+dx-a,y-b,c) for a,b,c in V[start:]]
def pot(x,y,s=1):
 rod((x,y,0),(x,y,.3*s),.125*s,'a86545',9,.176*s)
 rod((x,y,.255*s),(x,y,.31*s),.192*s,'c57e5a',9)
 bush(x,y,.43*s,.21*s,.21*s,.25*s,15)
 for j in range(4):ball(x+U(-.15,.15)*s,y+U(-.15,.15)*s,.63*s,.038,.038,.05,pick(['db4546','fed999','f7f1ec']),6,4)
def pave(x,w,c):
 box(x,26,-.088,w,80,.174,c)
 for j in range(-3,74):
  box(x,j*.5,-.001,w,.009,.002,'88867e')
 for j in range(int(w*2)+1):
  box(x-w/2+j*.5+.002,18,-.001,.009,44,.002,'908f87')
def lamp(x,y):
 rod((x,y,0),(x,y,3.98),.073,'474847',9,.043)
 rod((x,y,3.3),(x,y,3.91),.127,'fff7d1',10,.18)
 rod((x,y,3.89),(x,y,4.01),.25,dark,10,.055)
def section(name,lo,hi):bounds.append((len(objects),name,lo,hi))
bounds=[(0,'01 + 02   Riverside and junction',0,24)]
def districtCamera(t):
 if t<33:
  u=t-24; d=slow(u,1.14,4.44,2.01)
  v=min(1,max(0,(6.45-u)*.50))
  return (179.49+.027*v*sin(5.5*u),d,1.558+.016*v*sin(10*u),-.038+.064*sin(1.45*u),-.099+.014*sin(2*u)+.093*(1-ease(u/3)))
 if t<41:
  u=t-33;d=slow(u,1.82,2.67,2.8)
  return (360.74+.022*sin(u*3)*(1-ease((u-3)/2)),d,1.532+.008*sin(8*u)*(1-ease((u-3)/2)),-.07+.193*exp(-((u-3.24)/1.28)**2),-.108-.061*exp(-((u-5.04)/1.33)**2))
 if t<48:
  u=t-41;d=slow(u,2.42,2.09,2.89)
  return (539.46-.417*ease((u-1.54)/2.3),d,1.528+.006*sin(u*10)*(1-ease((u-3)/2)),-.054-.158*exp(-((u-4.69)/1.24)**2),-.13)
 u=t-48;d=slow(u,1.84,1.86,2.67)
 return (719.69-.193*ease(u/3.1),d,1.537+.009*sin(8*u)*(1-ease((u-2)/2)),-.038-.069*exp(-((u-7)/1.5)**2),-.139)
section('03   Midori station',24,33)
group('Arcade / stone walk & tactile guide')
X=180
pave(X,10,'c2b9aa:1')
for s in [-1,1]:
 box(X+s*2.9,17,-.027,.21,48,.067,'a47f6c:1')
 for j in range(6):box(X+s*2.9+.034*j-.085,17,.009,.013,48,.006,'876959')
for j in range(-7,70):
 box(X-1.78,j*.37,.006,.356,.352,.01,'dba52d')
 for k in range(4):box(X-1.9+.078*k,j*.37,.017,.036,.29,.011,'f4c441')
group('Station / turnstiles and platform')
box(X,32,4,64,11,8,'b4b8b5')
box(X,26.42,2.3,32,.24,4.6,'3c5159:3')
box(X,25.13,4.33,35,4.4,.37,'e8ebe2')
box(X,22.93,4.29,35,.075,.23,'2a846f')
box(X,26.42,6,64,.24,1.68,'5a7179:3')
for i in range(-11,12):
 box(X+i*1.52,26.1,5.97,.077,.47,1.93,white)
 if not i%3:box(X+i*1.52,24.8,2.07,.36,.54,4.14,'bfc3be')
 if abs(i)<5:
  box(X+i*1.52,25.95,.45,.33,1.55,.95,black)
  box(X+i*1.52,25.17,.65,.35,.06,.22,'49b480:7')
plate(X,22.81,5.31,7.05,1.83,'みどり駅','f6f7f1','213e43')
plate(X,22.81,4.13,7.05,.61,'MIDORI STATION','246a5f')
for i in range(-6,6):
 box(X+i*2.4,28,8.55,.112,.195,1.91,silver)
 box(X+i*2.4,28,9.44,2.45,.12,.085,dark)
group('Shopping district / gateway')
for s in (-1,1):
 rod((X+s*3.43,10,0),(X+s*3.43,10,5.72),.105,'294441',12)
 lamp(X+s*3.43,5.89)
 for yy in (3.6,14.2,18.9):
  for k in range(3):pot(X+s*3.55,yy+.45*k,.91+.12*k)
 box(X+s*3.42,10,3.85,.57,.31,1.42,'27675b')
 for k in range(3):lettering(X+s*3.42,9.837,4.3-.44*k,'駅前通'[k],.376)
for z in (4.68,5.71):box(X,10,z,7.37,.32,.117,'254640')
plate(X,10,5.21,6.68,.92,'みどり駅前商店街','f4f0df','26634f')
for s in (-1,1):
 group('Store fronts / '+str(s))
 for j,(text,clr) in enumerate([('本','445572'),('パン','a74d41'),('青果','498357'),('薬','18797c'),('茶','877241'),('靴','3c555e')][::s]):
  y=4.72*j+1.88;H=pick([7.14,8.22,10.91])
  box(X+s*7.85,y,H/2,6.78,4.71,H,pick(['d1c2a5','ddd3c2','9ba7a8','dddcd1','c49981']))
  for z in [4.79,6.18]+([8.86] if H>9 else []):
   for k in (-1,1):
    box(X+s*4.421,y+k*1.05,z,.125,1.84,1.18,glass)
    box(X+s*4.347,y+k*1.05,z,.068,.044,1.19,white)
    box(X+s*4.317,y+k*1.05,z-.617,.31,1.94,.071,'a9aba2')
  box(X+s*4.4,y,1.38,.21,4.34,2.62,'455a63:3')
  for k in range(6):box(X+s*4.263,y-2.15+.86*k,1.45,.092,.074,2.92,silver)
  for h in [.08,.82,2.55]:box(X+s*4.26,y,h,.059,4.41,.059,'675443')
  for k in range(14):
   Y=y-2.31+k*.33;C=white if (j%2 and k%2) else clr
   q((X+s*4.49,Y,3.38),(X+s*4.49,Y+.33,3.38),(X+s*3.27,Y+.33,2.74),(X+s*3.27,Y,2.74),C)
   box(X+s*3.27,Y+.165,2.62,.045,.33,.27,C)
  box(X+s*3.975,y+1,4,.95,.095,.076,dark)
  plate(X+s*3.539,y+1,3.89,1.12,.87,text,clr)
  if j%2:
   box(X+s*3.955,y,.37,.58,1.95,.75,'6f4d3d')
   for a in range(3):
    box(X+s*3.953,y+.62*a-.62,.825,.61,.6,.155,'b18c63')
    for k in range(9):ball(X+s*3.96+(.17*(k%3-1)),y+.62*a-.62+.17*(k//3-1),.947,.078,.074,.082,['da5032','e4b03d','8caa52'][a],8,4)
  else:pot(X+s*3.68,y-.28,1.31)
def person(name,x,y,a,t0,color,pants,cap,scale=1,phase=0):
 def pose(t):
  d=(t-t0)*1.326*scale
  m=tr(x-d*sin(a),y+d*cos(a),.009,a);m[:3,:3]*=scale
  return m
 human(name,pose,color,pants,cap)
for i,(x,y,a,co,pa,ca,sz) in enumerate([(-.94,4.67,0,'af6447','30354a','e4e5d1',.98),(1.07,10.77,pi,'387e82','414345','d7ad83',1.04),(1.97,10.09,pi,'d8aa44','394f6b','8e4041',.89),(-2.51,14.21,pi,'c4a495','704136','48382d',.97),(1.23,14.93,pi,'55627d','d2c9aa','fcf6f0',.956)]):
 person('Shopper '+str(i),180+x,y,a,24,co,pa,ca,sz)
section('04   Avenue',33,41)
X=360
group('Avenue / kerb & crossings')
box(X+3,23,-.17,75,186,.15,'929089:1')
box(X,24,-.102,4.3,83,.204,'a2988a:1')
for i in range(-5,65):
 for x in (-2.05,2.05):
  box(X+x,i,.014,.18,.98,.034,'bbb5a8')
 if i%7==0:
  box(X+2.3,i,-.073,.235,.55,.013,dark)
  for k in range(10):box(X+2.3,i+.05*k-.23,-.064,.22,.019,.01,silver)
box(X+6.26,23,-.129,8.22,104,.11,'63676a:1')
for x in (2.56,9.79):box(X+x,25,-.069,.112,88,.009,'eeede0:8')
box(X+6.11,25,-.069,.142,89,.008,'e7a448:8')
for y in (2.94,20.2,28,36.9,45.4):
 box(X+1.941,y,.156,.346,3.27,.309,'989791')
 for k in range(7):bush(X+1.941,y+.413*k-1.22,.523,.312,.35,.30,22)
 tree(X+1.94,y,5.7,23)
for sy in [6.77,31.52]:sharedSign(X+1.933,sy)
for yy in [8.6,18.4,27.6,36.23]:lamp(X-2,yy)
group('Avenue / apartments & gardens')
houses(X,16.16,8)
houses(X,-7.41,7)
electric(X+10.81,3.8)
for i in range(-7,54):
 box(X+10.68,i,.29,.096,.98,.075,white)
 if i%3==0:rod((X+10.7,i,-.068),(X+10.7,i,.69),.063,white)
box(X+10.68,23,.608,.085,62,.085,white)
for x in [-2.65,11.36]:
 for y in range(0,59,5):
  if x<0 and y in [10,15]:continue
  box(X+x,y,.34,.91,4.91,.701,'a59b8f')
  for j in range(6):bush(X+x,y+.775*j-1.92,.97,.47,.56,.49,18)
for y in [1,6,17,21.4,29]:pot(X-1.99,y,1.27)
# A pedestrian already walking towards us. A car passes on the parallel road.
person('Avenue walker',X+.96,21.07,pi,33,'c05442','263244','f2e2ce',1.00)
person('Far walker',X-.91,14.66,0,33,'d7a953','414758','446d81',1.02)
for i,(x,y,v,c) in enumerate([(4.23,-6,7.71,'bcbbb5'),(8.19,30,-6.68,'fff8e8'),(8.17,53,-6.94,'406a77'),(4.26,-33,7.69,'444f56'),(4.22,8.22,7.41,'9e4335')]):
 car('Avenue car '+str(i),c,lambda t,x=x,y=y,v=v:tr(360+x,y+(t-33)*v,-.074,0 if v>0 else pi),i in (0,2,4))
section('05   Greenway',41,48)
X=540
group('Park / parkway')
box(X,22,-.13,146,180,.21,'82994a:2')
box(X,23,-.074,4.58,81,.148,'9f8976:1')
for s in [-1,1]:
 box(X+s*2.23,20,.005,.135,70,.036,'cab99c')
 for i in range(-2,54):
  box(X+s*2.11,i,.005,.073,.975,.017,'b89d77')
 for j in range(12):
  yy=5*j+1.89*s
  tree(X+s*U(3.48,4.26),yy,U(6.3,9.97),37)
  tree(X+s*U(9.2,16.36),yy+1.8,U(5.41,8.81),11)
  for k in range(3):
   if s<0 and 5.1<yy+k<10.8:continue
   bush(X+s*2.93,yy+k*.918,.39,.51,.62,.62,27)
 for y in (14.53,25.12,37.9):
  rod((X+s*2.10,y,0),(X+s*2.10,y,.78),.086,'855b38')
  rod((X+s*2.10,y,.6),(X+s*2.10,y,.712),.087,'e5af37')
group('Park / bench and wayfinding')
sharedSign(X-2.31,6.61,2.24)
for y in (9.34,26.6):
 for j in range(5):
  box(X-3.5+j*.122,y,.46,.11,1.95,.08,'926541')
  box(X-3.5-.02*j,y,.55+.12*j,.081,1.95,.10,'875938')
 for yy in (-.69,.69):box(X-3.215,y+yy,.21,.426,.138,.486,dark)
for k in range(2):
 x=X+3.68+k*1.72
 rod((x,8.27,0),(x,8.27,2.32),.061,'453827')
plate(X+4.54,8.22,1.89,1.97,.78,'さくら緑道','37584b')
for x in (-16,17):
 for j in range(5):
  y=6+j*8;z=U(11,21)
  box(X+x,y,z/2,7.45,6.33,z,'bdbcb4')
  for h in range(2,int(z)-1,3):
   box(X+x,y-3.2,h,7.13,.08,1.26,glass)
   box(X+x,y-3.35,h-.73,7.5,.57,.131,white)
def greenbike(t):return tr(540.86+.04*sin(t*2),24.74-2.88*(t-41),0,pi+.013*sin(t*3))
for nm,v,f,m,a in objects.copy():
 if nm not in ('Oncoming city bicycle','Spoked wheel'):continue
 objects.append(('Greenway '+nm,v,f,m,lambda t,a=a:greenbike(t)@np.linalg.inv(oncoming(t))@a(t)))
human('Greenway cyclist',greenbike,'3d7aad','473c3a','d6dbdd',True)
person('Jogger',X-1.57,12.65,0,41,'ab4457','323b47','e9dcc6',.945)
section('06   Neighbourhood path',48,57)
X=720
group('Alley / concrete gutters and drain covers')
box(X,29,-.122,42,93,.185,'b8b7ad:1')
box(X,27,-.076,2.64,86,.152,'818284:1')
for s in (-1,1):
 for j in range(-3,64):
  box(X+s*1.237,j,.005,.15,.99,.015,'afaaa2')
  if j%5==0:
   for k in range(10):box(X+s*1.237,j+.036*k-.16,.014,.101,.022,.003,dark)
  else:box(X+s*1.237,j,.014,.066,.019,.003,'505558')
 for j in range(7):
  y=j*9+.47
  for k in range(5):
   for i in range(7):
    box(X+s*1.51,y+1.04*i+(.05 if k%2 else 0),.061+.181*k,.212,1.02,.174,'aca99f')
  box(X+s*1.51,y+3.14,.886,.269,7.34,.109,'969793')
  for k in range(4):bush(X+s*1.98,y+k*1.77+.3,1.02,.478,.953,U(.42,.84),33)
  if j%2==1:tree(X+s*2.49,y+1.8,4.41,18)
  box(X+s*1.71,y+6.44,.72,.52,.34,1.459,'9f9285')
  box(X+s*1.697,y+6.417,1.19,.557,.28,.156,dark)
  box(X+s*1.70,y+7.15,.534,.077,1.09,1.09,'574839')
  for k in range(10):box(X+s*1.65,y+6.714+.096*k,.593,.025,.021,1.041,'906d50')
  pot(X+s*1.51,y+7.94,.98)
group('Alley / tiled roofs and garden gates')
houses(X,6.52,7,3.4)
houses(X,-6.31,7,4.93)
electric(X+2.514,3.51)
for i in range(5):lamp(X-1.729,4.36+i*11.05)
sharedSign(X+1.464,6.964,2.35)
for y in [2.96,12.65,25.91]:
 for k in range(3):pot(X-1.84,y+.44*k,1.2)
for y in [12.8,24.55]:
 rod((X-.324,y,.001),(X-.324,y,.014),.27,'444947',32)
 rod((X-.324,y,.012),(X-.324,y,.017),.237,'666967',32)
 for i in range(7):box(X-.324,y-.176+i*.057,.018,.24,.019,.003,dark)
person('Neighbour A',X+.40,20.95,pi,48,'ad664b','394253','e8d796',.99)
person('Neighbour B',X-.38,20.02,pi,48,'356c79','424457','efe6d9',.927)
