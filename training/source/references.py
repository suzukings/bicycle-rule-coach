"""Offline QA only. Regenerate visible-object boxes for the fixed mesh order."""
import json,os,subprocess
from pathlib import Path
base=Path(__file__).resolve().parent
os.chdir(base)
frames=json.loads(Path('../detections.json').read_text())['frames']
times=[float(r['seconds']) for r in frames if r['seconds']<57]
Path('build').mkdir(exist_ok=True)
Path('build/refs.json').write_text(json.dumps({'frames':[{'seconds':s} for s in times]}))
with open('build/refs.raw','wb') as out:
    subprocess.run(['./ids','1280','720','0','1','1'],check=True,env=dict(os.environ,OMP_NUM_THREADS='4'),input=' '.join(str(round(s*20)) for s in times).encode(),stdout=out)
subprocess.run(['python3','targets.py','build/refs'],check=True)
print('Review build/refs.txt before updating the benchmark. Re-map the IDs if the scene layout changed.')
