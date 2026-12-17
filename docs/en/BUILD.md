# Edit and rebuild the 3D lesson

[Documentation](README.md) · [日本語](../ja/BUILD.md)

| Task | Open | What to check |
|---|---|---|
| Change a building, camera or actor | [Blender project](../../training/Bicycle_Rule_Coach_3D.blend) | Reopened in Blender 4.3.2 with no external textures or auto-run scripts |
| Reproduce the film lighting | [Build sources](../../training/source/) | Edit geometry and motion in scene.py and districts.py |
| Edit narration and captions | [voice.py](../../training/source/voice.py) | Review pronunciation separately and copy the revised cues.json to the player |
| Compare predictions | [Evaluation](DETECTION.md) | Rebuild references after changes to viewpoint, timing, placement or occlusion |

The Blender project is editable independently. Changes made there do not propagate back to the generator. The film used a separate ray tracer with the same geometry and animation, followed by caption and sound mixing. Lighting and surfaces will look different in a direct Blender render.

## Timeline

One unit is one metre. X points right, Y points forward and Z points up. Separate locations are joined by cuts. Avoid interpolation and motion blur across those cuts.

| Location | Start in seconds | First Blender frame |
|---|---:|---:|
| River path | 0 | 1 |
| Signalized crossing | 9 | 181 |
| Station shops | 24 | 481 |
| Avenue sidewalk | 33 | 661 |
| Greenway | 41 | 821 |
| Residential shared path | 48 | 961 |

The 20 fps scene spans frames 1–1,140. The final three seconds hold the last image under the credits. The model contains 268 meshes, 621,942 triangles and 221 motion tracks. All locations are fictional.

## Linux workflow

Install Python 3, Blender 4.3.2, the Embree 4 development files, g++ with OpenMP, FFmpeg with libx264 and AAC, Noto Sans CJK and DejaVu Sans. The synthesizer may need to download a Japanese dictionary during setup.

```sh
cd training/source
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install -r requirements.txt
bash build.sh
```

Review the results in build before replacing release assets. Changes to chapter timing also require a player, subtitle, audio, test and reference review. Libraries and CPU differences may change the exact encoded bytes.

## Credits

The [MIT license](../../LICENSE) covers the program. Check redistribution terms for the model and video with the rights holder. We adjusted timing, pacing and levels of synthesized speech from HTS Voice “Mei” by the MMDAgent Project Team. © 2009–2013 Nagoya Institute of Technology, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Read the [voice license](../../training/HTS-Voice-Mei-LICENSE.txt). No endorsement is implied. [Other footage credits](../../ride-footage.html) apply to separate real-world clips.

## Regenerate reference boxes

This offline tool assumes the original object order. The player does not invoke it. After generating the scene, run the following in training/source.

```sh
g++ -std=c++17 -O3 -fopenmp ids.cpp -lembree4 -o ids
python3 references.py
```

Review build/refs.txt against the rendered frames. Update the ID mapping in targets.py after reordering meshes. The tool leaves the benchmark unchanged.
