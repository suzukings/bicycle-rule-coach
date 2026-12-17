"""Generate the English action prompts with hibari-tts==0.2.1, NumPy, SciPy, Node and FFmpeg. Run in a temporary directory."""
from pathlib import Path
import subprocess, json,re
import numpy as np
from scipy.io import wavfile
from scipy import signal
from hibari import Hibari
root=Path(__file__).resolve().parents[2]
M=(root/'src/action-guide.mjs').read_text().split('function messages')[1].split('function visible')[0]
js='function toSpeechText(t){return t;} function messages'+M+'''
console.log(JSON.stringify([...new Set(['Demo only. Look around you.',...['bicycle','wheelchair','scooter'].flatMap(mode=>Object.values(messages(mode,true)).map(x=>x.voice))].filter(Boolean))]))
'''
texts=json.loads(subprocess.check_output(['node','-e',js]))
h=Hibari();sr=h.sample_rate; assert sr==24000
def synth(text):
 parts=[]
 for a in h.stream(text,speed=.975,seed=251):
  ix=np.flatnonzero(abs(a)>.003)
  a=a[max(0,ix[0]-1300):ix[-1]+2200]
  a=signal.sosfilt(signal.butter(2,77,btype='highpass',fs=sr,output='sos'),a)
  a[:96]*=np.linspace(0,1,96);a[-192:]*=np.linspace(1,0,192)
  if parts:parts.append(np.zeros(round(sr*.13)))
  parts.append(a)
 a=np.concatenate(parts)
 a*=.122/(np.mean(a*a)**.5)
 return np.tanh(a*1.16)*.885
cues={};samples=[];x0=0
for i,t in enumerate(texts):
 a=synth(t)
 samples.append(np.r_[np.zeros(2400),a,np.zeros(3600)])
 dt=len(samples[-1]);cues[t]=[round(x0/sr,5),round(dt/sr,5)]
 print(i,round(dt/sr,2),t)
 x0+=dt
wavfile.write('clean.wav',sr,np.round(np.concatenate(samples)*32767).astype('int16'))
source=root/'training/audio'
def encode(src,out):
 subprocess.run(['ffmpeg','-v','error','-y','-i',src,'-c:a','libmp3lame','-b:a','72k','-ar','24000','-ac','1','-map_metadata','-1','-metadata','artist=suzukingdom','-metadata','title=Bicycle Rule Coach | English 3D clip guidance','-metadata','comment=Synthesized with Hibari TTS 0.2.1 (af_heart). Prototype. Check directly.',str(out)],check=True)
encode('clean.wav',source/'guide-en-v051.mp3')
Path('cue-table.json').write_text(json.dumps(cues,indent=2))
(root/'src/clip-voice-en.mjs').write_text('// Pre-rendered locally with Hibari TTS 0.2.1, af_heart. Offsets refer only to the voice file.\nexport const lines = new Map('+json.dumps(list(cues.items()),ensure_ascii=False,indent=None).replace('], ["','],\n ["')+');\n')
preview=[0,texts.index('Slow down. Stop if you would block someone on a sidewalk.'),texts.index('Slow down. Wait back if there is not enough room to pass.'),texts.index('If steady red applies to you, stop before the line.')]
wavfile.write('preview.wav',sr,np.round(np.concatenate([samples[i] for i in preview])*32767).astype('int16'))
encode('preview.wav',Path('Bicycle_Rule_Coach_v0.5.1_English_Preview.mp3'))
