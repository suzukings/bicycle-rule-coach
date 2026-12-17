# Interactive traffic support demo · v0.5.1-r2

[Open the simulator](../../live.html?lang=en) · [日本語](../ja/SIMULATOR.md)

1. Select Bicycle, Riverbank, then Start 3D simulation. The first street starts moving automatically without using a camera.
2. Space toggles motion. Left and right arrows turn the view. Repeat the same arrow to look ahead. Touch controls work on phones.
3. Compare freezes the latest matched frame. Toggle the boxes and look for misses. Resume returns to the simulation.
4. The street selector remains available. A new street, whether chosen or reached automatically, starts stopped. Use Move or Space to continue. Reset replays the current street.

Compare pedestrians and bikes on the riverbank and greenway, signals and crossing traffic at the intersection, crowds near the station and in the narrow lane, and vehicles or sign candidates along the avenue.

## What the detector sees

WebGL renders an original virtual town. If WebGL cannot start, Lite 3D draws the same geometry on the CPU with a lower frame rate and simplified lighting. The same controls and detector apply. Rendering differences can affect the predictions. The prerecorded sample in Help is a separate option. The camera moves along a short path and stops at the end. You control motion and viewing direction. Characters and vehicles have their own finite motion tracks. These locations do not provide real-world navigation or free steering. Each mode changes eye level, pace and the visible controls.

The detector processes pixels using the camera analysis path. It receives no object names, world positions or timed answers from the map. The timing measures a single analysis. Objects can move while a frame is processed. The comparison freezes the exact image used for detection. Speech requires repeated observations. Analyses over one second old are discarded.

## Home screen and offline operation

In Chrome on Android, use Add to Home screen and Install. In Safari on iPhone, use Share and Add to Home Screen. Open the new icon online once. Verify “Offline data saved” and try again in airplane mode with Wi-Fi off. Reinstall after clearing browser storage.

Save power selects YOLOX Nano. Turning it off selects YOLOX Tiny with SIMD support. Prefer Save power on slower hardware. Battery drain, thermal limits and camera access on five-year-old physical phones are unverified.

## Camera and audio

Stay parked. Secure the rear camera facing forward and confirm you are stopped. The preview is hidden after five seconds. Stop to review the latest prompts. This screen shield cannot detect motion. Do not watch or operate the device while moving.

Help contains the original 60-second film and a 57-second analysis clip. All guidance is prerecorded locally. The hosted version contacts its host for installation and updates. Browser and OS update checks are outside the app’s control. No camera feed or recognition result is uploaded.

The prototype cannot establish permission to ride, safety or effectiveness. [Limitations](DETECTION.md) · [Disclaimer](../../safety.html#en)


## Browser checks

Chrome for Testing 159 ran the three travel modes across all six streets with and without WebGL. WebKit 26.5 on Linux ran three combinations in each configuration, covering the riverbank, intersection and station. These tests check scene rendering and inference. They do not establish recall or accuracy. Physical iPhones and Android devices, Safari, Edge and actual traffic remain untested.

Allow about 75 MB for initial setup. If you still see an earlier version, close and reopen online and check for v0.5.1-r2. If site storage is blocked, offline startup cannot be assured. On desktop, the standalone HTML file can also be opened locally.

```sh
node --test test/*.test.mjs
ALL_MAPS=1 SMOKE_ONLY=1 TEST_LANG=ja node qa/map-check.cjs
NO_WEBGL=1 ALL_MAPS=1 SMOKE_ONLY=1 TEST_LANG=en node qa/map-check.cjs
WEBKIT=1 TEST_LANG=ja node qa/map-check.cjs
WEBKIT=1 NO_WEBGL=1 TEST_LANG=en node qa/map-check.cjs
```
