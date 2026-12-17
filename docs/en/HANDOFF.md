# Bicycle Rule Coach v0.3 · Team handover

18 December 2026 · Creator credit suzukingdom

## What a new team can use

The deliverable combines a one-minute cycling lesson with a web prototype for inspecting individual frames. Start with a facilitated indoor session for adults. The detector misses hazards and can report false candidates. It cannot direct a rider, decide a violation or establish that a route is clear. Learning outcomes and crash reduction remain unmeasured.

[Captioned film](../../training/Bicycle_Rule_Coach_3D.mp4) · [Mobile edition](../../training/Bicycle_Rule_Coach_3D_Mobile.mp4) · [Editable 3D scene](../../training/Bicycle_Rule_Coach_3D.blend)

| Seconds | Scene | Ask the group |
|---|---|---|
| 0–9 | River path | Is there enough room between the walker and the approaching cyclist? |
| 9–24 | Signalized crossing | When did you see the line and the pedestrian? What needs checking after green? |
| 24–33 | Station shops | Where could you dismount and walk the bike? |
| 33–41 | Avenue sidewalk open to bicycles | Did you see the sign and road edge? When would you stop? |
| 41–48 | Greenway | How would you make space for an oncoming bicycle? |
| 48–57 | Narrow residential path | Where could you wait for both walkers? |
| 57–60 | Closing | Choose one behavior to change today. |

The scenarios use an ordinary bicycle in a fictional Japanese town. Other mobility modes need separate guidance. The recorded narrative is scripted. Analyzing a paused frame uses pixels with the title and captions masked. The benchmark compares reference boxes only after inference.

## Try it in ten minutes

1. Unpack the ZIP. In the directory containing README.md and index.html run `python3 -m http.server 8000 --bind 127.0.0.1`.
2. Open the [lesson player](http://127.0.0.1:8000/training/index.html?lang=en). No camera permission is needed for the lesson. The first analysis loads model files and libraries over the network.
3. At four seconds the test matched two people but missed the bicycle. The light changes between 19.70 and 19.75 seconds. At 45.50 the detector matched both rider and bicycle. Manual seeking may select an adjacent frame.
4. Run `node --test` in the repository root. For UI checks run `node qa/training-ui.cjs`. For detection run `node qa/training-detection.cjs > new-report.json`. Review [test prerequisites and scoring](DETECTION.md) and compare a fresh report without replacing the baseline.

## Evidence at handover

- Both MP4s decode through 1,200 frames at 20 fps. Audio and video each last 60 seconds. Creator metadata uses only the project alias. [SHA-256 checksums](../../training/SHA256SUMS.txt) support integrity checks. Neither the alias nor a checksum authenticates identity.
- We reopened all 1,140 frames of animation in Blender 4.3.2. There are 268 meshes, 221 animated tracks and no external assets. Narration, subtitles and three seconds of credits were added separately.
- All 75 automated tests passed. Chromium UI checks covered 320×568, 375×667, 667×375 and 1280×800 viewports, language switching, six chapter seeks, the transcript, analysis, stale-box removal and model retries. The offline study page passed a separate check. Physical phones and battery consumption remain untested.
- Across 58 scene frames, median processing was 313 ms and the 95th percentile was 533 ms. Model setup took another 1.186 seconds. Matches were red 8/10, green 5/5, pedestrians 48/87, bicycles 1/9, vehicles 9/42 and blue sign positions 4/8. Sign meaning and signal applicability remain unresolved.
- A [separate experiment](EXPERIMENT.md) inspected the pixels around a rider’s lower body. Bicycle matches went from 1/9 to 3/9 in 3D and 1/11 to 4/11 on selected real footage. Processing took longer and adjacent frames are correlated. The experimental patches are excluded from the player.

## Next 48 hours

1. Assign the product owner and PM. Convene a meeting using the [kickoff brief](Bicycle_Rule_Coach_Kickoff_EN.pdf).
2. Use Strategy C8–C15 in the [workbook](Bicycle_Rule_Coach_Project_Plan_EN.xlsx). The 12 weeks, 35 tasks and 4 January 2027 start are editable examples. Read the [pilot guide](PROJECT.md) before setting goals.
3. Have the safety lead check [national](https://www.npa.go.jp/bureau/traffic/bicycle/portal/rule.html) and [Tokyo police](https://www.keishicho.metro.tokyo.lg.jp/kotsu/jikoboshi/bicycle/rule.html) material, exceptions, signs and bilingual wording. Pause delivery if any text or voice could prompt unsafe movement.
4. QA should identify iPhone SE generations and older Android models, browsers, heat and battery checks. Test distant red lights, approaching bicycles and groups with partial occlusion on unrelated routes.
5. Review redistribution rights separately for MIT program code, instructional materials, 3D assets, voice and existing real footage.

[All documents](README.md) · [Rebuild the film](BUILD.md)
