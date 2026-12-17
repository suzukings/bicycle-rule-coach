#!/bin/sh
# bash reproduce.sh /path/to/bicycle-rule-coach
# No writes to the source tree. Each invocation creates a new laboratory.
set -eu
src="$(cd "${1:?Pass the application root directory}" && pwd)"
spec="$(cd "$(dirname "$0")" && pwd)"
lab="$(mktemp -d "$spec"/lab.XXXXXXXX)"
echo "Output $lab"
cd "$lab"
mkdir -p base/training runs
cp -R "$src/src" "$src/qa" "$src/icons" base/
cp "$src/index.html" "$src/en.html" "$src/style.css" "$src/evidence.css" "$src/manifest.webmanifest" base/
cp "$src/training/frame.mjs" "$src/training/Bicycle_Rule_Coach_3D.mp4" base/training/
for variant in shoulder torso; do
  cp -R base "$variant"
  (cd "$variant" && patch -p1 < "$spec/$variant.patch")
done
for variant in shoulder torso base; do
  node "$variant"/qa/training-detection.cjs > "runs/$variant-film.json"
  BRC_FRAMES_ONLY=1 node "$variant"/qa/ride-browser.cjs > "runs/$variant-real.json"
done
for variant in base shoulder torso; do
  BRC_FRAMES_ONLY=1 BRC_EXTRA=1 node "$variant"/qa/ride-browser.cjs > "runs/$variant-extra.json"
done
for variant in base torso shoulder; do
  BRC_FRAMES_ONLY=1 node "$variant"/qa/ride-browser.cjs > "runs/$variant-repeat.json"
done
python3 "$spec/metrics.py"
