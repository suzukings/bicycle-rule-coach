"""Build a self-contained 3D + camera HTML. Usage: python build-offline.py /path/to/esbuild /output/file.html"""
from pathlib import Path
import sys,base64,subprocess,re,html
repo=Path(__file__).resolve().parents[2]
src=(repo/'live.html').read_text()
src=re.sub(r'  <link rel="(?:manifest|apple-touch-icon)".*?>','',src)
src=src.replace('<link rel="stylesheet" href="./live.css?v=051">','<style>'+(repo/'live.css').read_text()+'</style>')
src=src.replace('./icons/app-icon.svg','data:image/svg+xml;base64,'+base64.b64encode((repo/'icons/app-icon.svg').read_bytes()).decode())
src=src.replace("script-src 'self'",'script-src').replace("img-src 'self'","img-src").replace("worker-src 'self'","worker-src")
src=src.replace('href="./training/Bicycle_Rule_Coach_3D_Mobile.mp4"','href="#help"')
src=src.replace('href="./live.html?lang=en"','href="#setup"').replace('href="./index.html"','href="#setup"')
bundle=subprocess.check_output([sys.argv[1],str(repo/'src/live.mjs'),'--bundle','--format=iife','--target=safari14,chrome85']).decode()
def tag(code):return '<script>'+code.replace('</script','<\\/script')+'\n</script>'
notices='\n\n'.join((repo/p).read_text() for p in ['LICENSE','training/audio/README.md','runtime/ORT-LICENSE.txt','runtime/ORT-NOTICES.txt','runtime/YOLOX-LICENSE.txt','runtime/PAKO-LICENSE.txt'])
src=src.replace('</main>','<details><summary>ライセンス / Licenses</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere">'+html.escape(notices)+'</pre></details></main>')
src=src.replace('<!-- offline-packs -->',''.join('<script src="./runtime/'+x+'-051.js" defer></script>' for x in ['weights0','weights1','media']))
src=re.sub(r'<script src="./(runtime/[^"]+)" defer></script>',lambda m:tag((repo/m[1]).read_text()),src)
src=src.replace('<script type="module" src="./src/live.mjs?v=051"></script>',tag(bundle))
p=Path(sys.argv[2])
p.write_text(src)
print(p.name,p.stat().st_size)
