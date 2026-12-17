# Detection evaluation · v0.5.1

18 December 2026. Development checks use recorded clips, images, and simulated camera tracks. No field validation or evidence of crash prevention.

## Same 58 frames from the 3D lesson

Matches / reference annotations. A subject can appear in several frames. One-to-one matching requires IoU ≥ 0.5 for objects and signs. Signal tests require the correct colour and inclusion of the lit lens centre. Some background objects are unlabelled.

| Location | Frames | Walkers | Riders | Bicycles | Vehicles | Red | Green | Round signs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Riverbank | 10 | 10/10 | 5/6 | 5/5 | — | — | — | — |
| Intersection | 15 | 8/8 | — | — | 14/21 | 8/10 | 5/5 | — |
| Station | 9 | 25/28 | — | — | — | — | — | — |
| Avenue | 8 | 9/16 | — | — | 12/21 | — | — | 2/3 |
| Greenway | 7 | 7/7 | 5/5 | 2/4 | — | — | — | 0/2 |
| Lane | 9 | 16/18 | — | — | — | — | — | 2/3 |
| v0.5.1 | 58 | 75/87 | 10/11 | 7/9 | 26/42 | 8/10 | 5/5 | 4/8 |
| v0.5 | 58 | 48/87 | 6/11 | 1/9 | 9/42 | 8/10 | 5/5 | 4/8 |

Software testing in Chrome for Testing 159. Setup took 1.029 s. Median frame processing took 0.212 s, p95 0.301 s, maximum 0.454 s. All 58 were within one second. The earlier median was 0.313 s in Chromium 138. Different environments confound the timing comparison. Processing time excludes temporal confirmation and speech onset.

## Recorded footage and photos

Across 19 prerecorded Japanese frames, median processing took 0.169 s and the maximum was 0.337 s. Nagakute reference matches were 5/6 riders, 4/6 bicycles and 5/6 walkers. Vehicle candidates appeared in all seven street frames. No live road test.

We separately sampled 36 COCO 2017 validation images containing bicycles. Values below are matches / annotations, followed by unmatched predictions in parentheses. Crowd labels were excluded. Higher bicycle recall came with more false positives. This small, biased sample cannot estimate road performance.

| 設定 / Mode | 人 / People | 自転車 / Bikes | 車両 / Vehicles |
| --- | --- | --- | --- |
| v0.5 | 60/215 (39) | 13/71 (2) | 19/102 (5) |
| v0.5.1 Nano | 92/215 (32) | 20/71 (10) | 27/102 (5) |
| v0.5.1 Tiny | 110/215 (22) | 24/71 (10) | 36/102 (7) |

A second image crop checks for a bicycle near a possible rider when time permits. Glare, night, weather, motion, distance, occlusion and panning can mislead the app. It cannot identify the controlling signal, establish a legal right of way or measure physical distance. Results older than one second are suppressed. COCO128 is a development sample, not an independent validation set.

Local Chrome for Testing and WebKit 26.5 checks covered key input, rendering, offline voice, transitions, comparisons and offline relaunch. Hardware Safari, Android and Edge remain unverified. WebKit was tested after stopping the local web server.

[3D JSON](../../training/detections.json) · [Photo and clip JSON](../../qa/results-v051.json) · [Scoring](../../qa/training-detection.cjs) · [COCO](https://cocodataset.org/) · [ONNX Runtime](https://onnxruntime.ai/docs/tutorials/web/performance-diagnosis.html)

```sh
node --test test/*.test.mjs
node qa/training-detection.cjs > report.json
node qa/ride-browser.cjs
node qa/live-check.cjs
ALL_MAPS=1 SMOKE_ONLY=1 TEST_LANG=ja node qa/map-check.cjs
ECO=1 node qa/measure.cjs /path/to/coco128
```
