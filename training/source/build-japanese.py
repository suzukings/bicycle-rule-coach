"""Generate the offline Japanese prompts with the same Mei voice as the film.
Run from a temporary directory with Python, pyopenjtalk-plus 0.4.1.post11, numpy,
scipy, ffmpeg and node. Voice and attribution in training/audio/README.md.
"""
import json,subprocess,sys
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy import signal
sys.path.insert(0,str(Path(__file__).resolve().parent))
from voice import speech,tts,SR
root=Path(__file__).resolve().parents[2]
textset="""import {messages} from './src/action-guide.mjs';
console.log(JSON.stringify([...new Set(['試作版です。周囲を直接確認してください。',...['bicycle','wheelchair','scooter'].flatMap(mode=>Object.values(messages(mode,false)).map(x=>x.voice))].filter(Boolean))]))"""
texts=json.loads(subprocess.check_output(['node','--input-type=module','-e',textset],cwd=root))
cues={}; samples=[];cursor=0
for i,t in enumerate(texts):
 # Normalize the few compounds where a synthesizer can select a different reading.
 read=t.replace('人の間','ひとのあいだ').replace('人影','ひとかげ').replace('道幅','みちはば').replace('手前','てまえ').replace('車の陰','くるまのかげ').replace('減速','げんそく').replace('止まり','とまり').replace('止まれる','とまれる').replace('道が空く','みちがあく')
 y,rate=speech(0,read,9*SR)
 assert rate==1
 # Trim silence only. Never time-compress a safety prompt.
 a=signal.resample_poly(y,1,2)
 a*=.117/(np.mean(a*a)**.5)
 a=np.tanh(a*1.16)*.885
 clip=np.r_[np.zeros(1920),a,np.zeros(3840)]
 samples.append(clip);cues[t]=[round(cursor/24000,5),round(len(clip)/24000,5)]
 print(i,cues[t][1],t,tts.g2p(read,kana=True))
 cursor+=len(clip)
wavfile.write('ja.wav',24000,np.round(np.concatenate(samples)*32767).astype('int16'))
r=root/'training/audio/guide-ja-v051.mp3'
subprocess.run(['ffmpeg','-v','error','-y','-i','ja.wav','-c:a','libmp3lame','-b:a','80k','-ar','24000','-ac','1','-map_metadata','-1','-metadata','artist=suzukingdom','-metadata','title=Traffic Support | Japanese guidance','-metadata','comment=HTS Voice Mei, MMDAgent Project Team, © 2009–2013 Nagoya Institute of Technology, Department of Computer Science. CC BY 3.0 https://creativecommons.org/licenses/by/3.0/ . Synthesized, normalized and encoded.',str(r)],check=True)
(root/'src/clip-voice-ja.mjs').write_text('// Voice offsets only. No route timings. See training/audio/README.md.\nexport const lines = new Map('+json.dumps(list(cues.items()),ensure_ascii=False,indent=None).replace('], ["','],\n ["')+');\n')
