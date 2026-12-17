# A separate experiment on missed bicycles

[Documentation](README.md) · [日本語](../ja/EXPERIMENT.md) · [Experimental patches](../../experiments/cycle-crops/)

We kept the shipped player unchanged. A person box can trigger a second look at the surrounding pixels. Variant A includes the full person. B focuses on the lower body where the bicycle might appear. Both use the same model and a 0.55 candidate threshold. They never read the current time or reference labels.

The table compares a fresh baseline run against the two patches. A match requires a bicycle box with intersection over union of at least 0.5. Time covers processing on the 3D frames in this run.

| Version | 3D | Real video | Additional real frames | Median | p95 | Maximum |
|---|---:|---:|---:|---:|---:|---:|
| Baseline | 1/9 | 1/6 | 0/5 | 293.1 ms | 408.9 ms | 490 ms |
| A | 2/9 | 1/6 | 1/5 | 363.6 ms | 588.8 ms | 637.4 ms |
| B | 3/9 | 2/6 | 2/5 | 381.4 ms | 668.9 ms | 682.2 ms |

No version produced a bicycle candidate on 41 negative 3D frames or 11 negative walking frames in the road footage. The initial six real frames produced the same matches on a repeat run in a different order. These frames include the same encounter and adjacent timestamps. They are not independent cyclists. The separate baseline in [the main report](DETECTION.md) was run at a different time.

B gained matches at 3.5 and 4 seconds in the 3D river scene but missed six of nine appearances. It missed seven of eleven real-world appearances. Its 3D median cost rose by about 88 ms and its p95 by 260 ms. Before adoption, freeze the evaluation rules and test unrelated routes, different riders, occlusion, strollers and slow devices. A missing bicycle box cannot establish that the path is clear.

From the repository root run `bash experiments/cycle-crops/reproduce.sh "$PWD"` after preparing the browser dependencies listed in [the test guide](DETECTION.md). Use Python 3, patch and a writable temporary workspace. The script uses separate working copies. [Detailed results](../../experiments/cycle-crops/metrics.json).
