# Bundled inference and media

These static script packs are generated locally by training/source/build-runtime.py. They contain binary data and a bundled copy of the inflate portion of pako 1.0.11. Exact runtime input hashes are listed in inputs.sha256. Run the hash check inside the downloaded inputs directory before rebuilding. The source of this project is under the root MIT license. The following resources retain their respective terms.

* YOLOX Nano and Tiny, official ONNX releases 0.1.1rc0 from Megvii BaseDetection. Apache-2.0, see YOLOX-LICENSE.txt. https://github.com/Megvii-BaseDetection/YOLOX/releases/tag/0.1.1rc0
* ONNX Runtime Web 1.17.3 from Microsoft and contributors. MIT, see ORT-LICENSE.txt and ORT-NOTICES.txt. Unmodified ort.wasm.min.js and single-threaded ort-wasm.wasm and ort-wasm-simd.wasm are encoded inside the engine pack. https://www.npmjs.com/package/onnxruntime-web/v/1.17.3
* pako 1.0.11 by Vitaly Puzrin and Andrei Tuputcyn. MIT, see PAKO-LICENSE.txt. https://github.com/nodeca/pako
* Original scenes and audio have separate credits in training/ and training/audio/README.md. COCO evaluation images and labels are not distributed here.

Rebuild with Python 3, Node, pako 1.0.11 and esbuild. Provide a folder containing all five pinned input files. Use the same package filename version in live.html, sw.js, src/live.mjs and src/objects.mjs when changing any packs. Increment the cache version on each release.

```sh
python3 training/source/build-runtime.py /path/to/inputs /path/to/esbuild
python3 training/source/build-offline.py /path/to/esbuild /tmp/Traffic_Support_3D_v0.5.1.html
```
