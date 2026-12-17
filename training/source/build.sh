#!/usr/bin/env bash
# On Debian with libembree-dev, ffmpeg, fonts-noto-cjk, fonts-dejavu-core.
# Use an isolated working copy. The released files in ../ are not overwritten.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p original build
export OPENBLAS_NUM_THREADS=1
export OMP_NUM_THREADS="${OMP_NUM_THREADS:-6}"
python3 scene.py
blender -b --factory-startup --python-exit-code 1 -P pack.py -- --out build/Bicycle_Rule_Coach_3D.blend
blender -b build/Bicycle_Rule_Coach_3D.blend --python-exit-code 1 -P check_blend.py -- river.bin
g++ -std=c++17 -O3 -ffast-math -march=native -fopenmp render.cpp -lembree4 -o render
render_range() {
  ./render 1920 1080 "$1" "$2" 1 | ffmpeg -y -loglevel error -filter_threads 2 -f rawvideo -pix_fmt rgb24 -video_size 1920x1080 -framerate 20 -i - -vf scale=1280:720:flags=lanczos -c:v libx264 -threads 3 -preset veryfast -crf 13 -pix_fmt yuv420p "$3"
}
render_range 0 480 original/first.mp4
render_range 480 1140 second.mp4
python3 voice.py
python3 finish.py build/Bicycle_Rule_Coach_3D.mp4
python3 - <<'PY'
from finish import *
src=Path('build/Bicycle_Rule_Coach_3D.mp4')
sp.check_call(['ffmpeg','-y','-loglevel','error','-i',str(src),'-vf','scale=768:432:flags=lanczos','-c:v','libx264','-profile:v','main','-level','3.0','-crf','25','-g','40','-preset','fast','-threads','5','-maxrate','1200k','-bufsize','2M','-pix_fmt','yuv420p','-c:a','aac','-b:a','80k','-t','60','-metadata:s:a:0','language=jpn',*meta('自転車ルールコーチ  |  Bicycle Rule Coach — 6 scenes in 3D (Mobile)'),str(src.with_name('Bicycle_Rule_Coach_3D_Mobile.mp4'))])
PY
