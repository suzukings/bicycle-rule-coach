"""Offline sanity checks for both handovers, the lesson, and stored measurements."""
from pathlib import Path
import re, json, hashlib, zipfile, subprocess
from urllib.parse import urlsplit,unquote
root=Path(__file__).resolve().parent.parent
assets=root/'training'
def digest(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def read(path):return json.loads(path.read_text())
for language in ('ja','en'):
    folder=root/'docs'/language
    assert len(list(folder.glob('*.xlsx')))==1
    assert len(list(folder.glob('*.pdf')))==1
    with zipfile.ZipFile(next(folder.glob('*.xlsx'))) as book:
        assert book.testzip() is None
        assert len([p for p in book.namelist() if re.fullmatch(r'xl/worksheets/sheet\d+\.xml',p)])==8
        assert not any('externalLinks/' in p for p in book.namelist())
assert set(p.stem for p in (root/'docs/ja').glob('*.md')) == set(p.stem for p in (root/'docs/en').glob('*.md'))
paths=[root/'README.md',assets/'README.md',assets/'DETECTION.md',*(root/'docs').rglob('*.md'),*(root/'experiments').glob('*/README.md')]
local=0
for p in paths:
    for link in re.findall(r'\]\(([^)]+)\)',p.read_text()):
        u=urlsplit(link)
        if u.scheme or u.netloc:continue
        path=(p.parent/unquote(u.path)).resolve()
        assert path.is_relative_to(root) and path.exists(),(str(p),link)
        local+=1
cues=read(assets/'cues.json')
assert len(cues)==14 and cues[0][0]==0 and cues[-1][1]==60
assert all(a[1]==b[0] for a,b in zip(cues,cues[1:]))
assert all(a<b and ja and en for a,b,ja,en in cues)
for file,entry in read(assets/'mediaqa.json').items():
    src=assets/file
    assert digest(src)==entry['sha256']
    result=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_format','-show_streams','-of','json',str(src)]))
    v,a=result['streams']
    assert [v['width'],v['height']]==[entry['width'],entry['height']]
    assert v['codec_name']=='h264' and v['pix_fmt']=='yuv420p' and a['codec_name']=='aac'
    assert v['nb_frames']=='1200' and v['r_frame_rate']=='20/1'
    assert float(v['duration'])==float(a['duration'])==60
    assert all(result['format']['tags'].get(k)=='suzukingdom' for k in ['artist','author','creator'])
    data=src.read_bytes()
    assert data.index(b'moov')<data.index(b'mdat')
    subprocess.run(['ffmpeg','-nostdin','-loglevel','error','-xerror','-i',str(src),'-map','0','-f','null','-'],check=True)
report=read(assets/'detections.json')
assert report['videoSha256']==digest(assets/'Bicycle_Rule_Coach_3D.mp4')
for name,key in report['codeSha256'].items():assert key==digest(root/name), name
assert len(set(f['seconds'] for f in report['frames']))==60
assert sum(f['scene']!='credits' for f in report['frames'])==58
assert all(not f['detections'] for f in report['frames'] if f['scene']=='credits')
for line in (assets/'SHA256SUMS.txt').read_text().splitlines():
    key,name=line.split('  ',1)
    assert digest(assets/name)==key,name
print('OK:',len(paths),'Markdown files,',local,'local links, both workbooks, 14 cues, two 1200-frame full decodes, creator tags, 60 benchmark samples and checksums.')
