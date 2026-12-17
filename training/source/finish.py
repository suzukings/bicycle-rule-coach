"""Master the 3D safety lesson, append bilingual graphics & creator tags."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import subprocess as sp, json,os,sys
chapters=[
(0,'川の土手','Riverside path'),(9,'信号のある交差点','Signalized crossing'),
(24,'駅前の商店街','Station shopping street'),(33,'街道沿いの歩道','自転車通行可  /  Bikes allowed'),
(41,'自転車可の緑道','Shared greenway'),(48,'住宅街の細い道','歩行者・自転車  /  Shared path')]
cues=json.loads(Path('cues.json').read_text())
navy='#0c2834';mint='#83eed0';paper='#fafbf8'
B=os.getenv('BRC_FONT','/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc')
R=B.replace('-Bold','-Regular')
en='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
def frame(start,end,ja,english):
 S=2; im=Image.new('RGBA',(1280*S,720*S));d=ImageDraw.Draw(im)
 def rect(x,y,x1,y1,r,c):d.rounded_rectangle((x*S,y*S,x1*S,y1*S),r*S,fill=c)
 def label(x,y,s,size,c=paper,file=B,anchor='mm',maxw=1190):
  f=ImageFont.truetype(file,size*S)
  while d.textlength(s,font=f)>maxw*S:
   size-=1;f=ImageFont.truetype(file,size*S)
  a,b,u,v=d.textbbox((0,0),s,font=f)
  px=x*S-(a+u)*.5 if anchor=='mm' else x*S-a
  d.text((px,y*S-(b+v)*.5),s,font=f,fill=c)
 if start>=57:
  rect(0,0,1280,720,0,'#062533ee')
  label(640,182,'B I C Y C L E    R U L E    C O A C H',24,mint,en)
  rect(602,232,678,237,2,mint)
  label(640,322,ja,53)
  label(640,406,english,34,paper,en)
  label(640,527,'自転車の安全講習    /    3Dシミュレーション',22,'#c3d7dc',R)
  label(640,620,'Voice  ·  HTS Voice “Mei”   /   MMDAgent Project Team   /   Nagoya Institute of Technology   /   CC BY 3.0',17,'#b8cdd1',en)
  label(640,658,'© 2026 suzukingdom',17,'#b8cdd1',en)
 else:
  i=max(k for k,a in enumerate(chapters) if a[0]<=start)
  t,j,e=chapters[i]
  rect(21,17,294,81,13,'#082631ec');rect(32,27,76,71,9,mint)
  label(54,49,f'{i+1:02}',22,navy,en)
  label(88,38,j,23,paper,B,'lm',196)
  label(88,65,e,15,'#c3e1df',R if i in (3,5) else en,'lm',196)
  rect(1033,19,1259,65,12,'#082631e6')
  label(1146,42,'3D講習   /   架空の街',21,paper)
  rect(0,600,1280,720,0,'#071c28ee')
  rect(0,600,1280,603,0,'#426475')
  rect(0,600,round(1280*(i+1)/6),603,0,mint)
  label(640,638,ja,37,paper)
  label(640,690,english,26,'#c9eae8',en)
 return im.resize((1280,720),Image.Resampling.LANCZOS)
def meta(title):
 a=['-map_metadata','-1','-movflags','+faststart+use_metadata_tags']
 for k,v in [('title',title),('artist','suzukingdom'),('author','suzukingdom'),('creator','suzukingdom'),('copyright','© 2026 suzukingdom'),('date','2026'),('comment','Bicycle Rule Coach · Original 3D animation · Fictional locations in Japan · Educational simulation')]:
  a+=['-metadata',k+'='+v]
 return a
def build(out):
 Path('clips.txt').write_text("file 'original/first.mp4'\nfile 'second.mp4'\n")
 p=sp.Popen(['ffmpeg','-nostdin','-loglevel','error','-y','-f','concat','-safe','0','-i','clips.txt','-f','rawvideo','-pixel_format','rgba','-video_size','1280x720','-framerate','20','-i','pipe:0','-i','voice.wav','-filter_complex','[0:v]fps=20,tpad=stop_mode=clone:stop=60,setpts=N/(20*TB)[bg];[bg][1:v]overlay=0:0:shortest=1:format=yuv420[v]','-map','[v]','-map','2:a','-c:v','libx264','-threads','6','-preset','fast','-profile:v','main','-level:v','3.1','-pix_fmt','yuv420p','-crf','20','-maxrate','3M','-bufsize','4M','-g','40','-force_key_frames','0,4,9,13.7,19.75,24,28,33,36.8,41,43.7,48,52,57','-r','20','-c:a','aac','-b:a','112k','-metadata:s:a:0','language=jpn',*meta('自転車ルールコーチ  |  Bicycle Rule Coach — 6 scenes in 3D'),str(out)],stdin=sp.PIPE)
 n=0
 for row in cues:
  assert round(row[0]*20)==n
  data=frame(*row).tobytes()
  for j in range(n,round(row[1]*20)):p.stdin.write(data);n+=1
 p.stdin.close()
 assert p.wait()==0 and n==1200
if __name__=='__main__':build(sys.argv[1])
