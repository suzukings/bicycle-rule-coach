# Detection results for the 3D cycling lesson

We sampled 58 frames across the six scenes in the [captioned MP4](../../training/Bicycle_Rule_Coach_3D.mp4) and two negative controls from the credits. The [player](../../training/index.html?lang=en) and the benchmark use the same frame analysis function. The bilingual captions and Japanese voice describe the lesson in advance. They supply no inputs to the detector.

## What matched

Each ratio counts matches against scored object appearances. A person in five separate frames contributes five appearances. A dash indicates no reference object in scope. These figures do not estimate accuracy or injury reduction on public roads.

| Scene | Frames | Pedestrians | Riders as people | Bicycles | Vehicles | Blue circular signs | Red | Green |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| River path | 10 | 5/10 | 4/6 | 0/5 | — | — | — | — |
| Intersection | 15 | 7/8 | — | — | 7/21 | — | 8/10 | 5/5 |
| Station shops | 9 | 16/28 | — | — | — | — | — | — |
| Avenue sidewalk | 8 | 9/16 | — | — | 2/21 | 2/3 | — | — |
| Greenway | 7 | 2/7 | 2/5 | 1/4 | — | 0/2 | — | — |
| Residential path | 9 | 9/18 | — | — | — | 2/3 | — | — |
| **Total** | **58** | **48/87** | **6/11** | **1/9** | **9/42** | **4/8** | **8/10** | **5/5** |

All five shoppers matched in zero of four eligible frames. Both walkers on the residential path matched in three of nine frames. Neither closing frame generated candidates.

## Examples that matter for safety

- The model missed a distant red light at 9.50 seconds and a red light near the top edge at 13.50. It matched the red light at 19.70 and the green light at 19.75. None of the 15 signal samples reversed the color.
- At 4.00 seconds both the walker and the approaching rider matched as people. The bicycle itself was missed. At 45.50 both the rider and the bicycle matched.
- At 20.50 a vehicle box covered road and crossing paint ahead of the van. At 35.50 the vehicle box extended far beyond the body.
- At 26.50 four of five people matched. An extra person candidate appeared by the ticket gates. At 53.50 three person candidates appeared for two walkers and none met the overlap criterion.

A missing detection cannot establish a clear path. A green candidate cannot authorize movement. Independent road footage and physical devices are needed to evaluate occlusion, partial signs, oncoming bicycles, and small lights at the image edge.

## Processing time

We used Node.js 24.24.0, Playwright 1.62.1 and Chromium 138.0.7204.0 with GPU disabled. TensorFlow.js ran on WASM. The model and scripts came from a local cache. Setup took 1.186 seconds.

| Scope | Median | 95th percentile | Maximum | Within one second |
|---|---:|---:|---:|---:|
| 58 street frames | 313 ms | 533 ms | 574 ms | 58/58 |

Timing runs from reading a decoded frame through returning detections. It excludes startup, seeking, display and speech. The analysis may skip extra crops when processing is slow. A second run can differ. These figures do not measure alert latency or performance on a phone.

## Evaluation design

1. Seek to the middle of each selected 20 fps frame, pause and call [analyzeFrame](../../training/frame.mjs). Mask captions and title labels. Use a 640 × 360 whole frame and a 1280 × 310 top strip for small lights. The browser receives no 3D coordinates or answers.
2. Generate visible references from the first mesh hit by each camera ray. Exclude the captions and titles. Require at least 160 visible original pixels and 10 × 10 pixels after scaling. For active lamps use 10 original pixels and 2 × 2 scaled pixels. Retain partly cropped objects.
3. Score in Node.js after inference. Match same-class boxes one-to-one in descending order of intersection over union, with a minimum of 0.5. Score riders as people separately from bicycles.
4. Require a matching signal color and a box containing the center of the lit lens. The test cannot determine which lane the signal governs. Only the position of a blue circular sign is assessed. Its legal meaning remains unknown.
5. Score the crossing car and opposing van at the junction, traffic on the avenue, and the nearest shared-use signs in scenes 4–6. Parked cars and some distant signals have no labels. Consequently unmatched detections cannot all be counted as false positives.

## Reproduce the measurement

From the project root, install Node.js, Playwright, FFmpeg with ffprobe, and an H.264-capable Chromium build. Run `node qa/training-detection.cjs > new-report.json`. An internet connection is normally required for models and scripts. BRC_CHROMIUM selects the executable. BRC_MODEL_DIR selects a directory of unmodified cached dependencies using their upstream file names.

[Benchmark and references](../../qa/training-detection.cjs) · [Per-frame output](../../training/detections.json)

The original video SHA-256 is `003ddc8545f7437fdd404930b52788213baf85c024697424027e3c052a3fcadb`. Update references if the video or camera changes.
