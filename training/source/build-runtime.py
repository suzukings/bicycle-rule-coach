"""Pack the pinned browser models, audio, maps and video. No network or telemetry.
Usage: python training/source/build-runtime.py /path/to/checked/inputs /path/to/esbuild
Requires pako@1.0.11 (inflate only), Node, esbuild, Python 3.
"""
from pathlib import Path
import sys, base64, hashlib, json, zlib, subprocess, re
repo=Path(__file__).resolve().parents[2]
source=Path(sys.argv[1])
out=repo/'runtime'
out.mkdir(exist_ok=True)
pako=Path(subprocess.check_output(['node','-p','require.resolve("pako")'],text=True).strip()).parent
assert json.loads((pako/'package.json').read_text())['version']=='1.0.11'
def b64(data):return base64.b64encode(data).decode()
def wrap(files):
 values={p.name:b64(zlib.compress(p.read_bytes(),5) if p.suffix in ('.bin','.wasm') else p.read_bytes()) for p in files}
 return 'Object.assign(globalThis.brcData||(globalThis.brcData={}),'+json.dumps(values)+');\n'
def pack(name,text):
 f=out/(name+'-051.js')
 f.write_text(text)
 assert f.stat().st_size<25_000_000
 print(f.name,f.stat().st_size)

# The ORT JS and WASM files are official 1.17.3 builds. YOLOX release 0.1.1rc0.
files=sorted(source.glob('ort*.wasm'))+[source/'ort.wasm.min.js',source/'yolox_nano.onnx',source/'yolox_tiny.onnx']
if (out/'inputs.sha256').exists():
 digests={line.split()[1]:line.split()[0] for line in (out/'inputs.sha256').read_text().splitlines()}
 assert all(hashlib.sha256(f.read_bytes()).hexdigest()==digests[f.name] for f in files)
engine='globalThis.brcData={};\n'
engine+=subprocess.check_output([sys.argv[2],pako/'lib/inflate.js','--bundle','--format=iife','--target=safari14,chrome85','--global-name=brcInflate','--minify'],text=True)
engine+=wrap(files[:-1])
engine+="""
globalThis.brcBytes=function(name){
 const text=globalThis.brcData[name];
 if(typeof text!=='string')throw Error('Missing package asset '+name);
 const raw=atob(text),bytes=new Uint8Array(raw.length);
 for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
 return (/\\.(bin|wasm)$/.test(name)?brcInflate.inflate(bytes):bytes).buffer;
};
"""
pack('engine',engine)
data=files[-1].read_bytes()
# Split before Base64 encoding so each upload stays below the web limit.
for num,part in enumerate([data[:10000000],data[10000000:]]):
 pack('weights'+str(num),'globalThis.brcData["tiny'+str(num)+'"]="'+b64(part)+'";\n')
train=repo/'training'
pack('maps',wrap(sorted((train/'maps').glob('*.bin'))+sorted((train/'maps').glob('*.jpg'))))
pack('voice',wrap(sorted((train/'audio').glob('*-v051.mp3'))))
pack('media',wrap([train/'clip-clean-v041.mp4',train/'Bicycle_Rule_Coach_3D_Mobile.mp4']))
(out/'PAKO-LICENSE.txt').write_bytes((pako/'LICENSE').read_bytes())
(out/'inputs.sha256').write_text(''.join(hashlib.sha256(f.read_bytes()).hexdigest()+'  '+f.name+'\n' for f in files))
