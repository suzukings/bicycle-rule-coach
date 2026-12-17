# Interactive traffic support demo · v0.5

[Open the simulator](../../live.html?lang=en) · [日本語](../ja/SIMULATOR.md)

1. Select **Bicycle**, **Riverbank** and **Start 3D simulation**. The simulation does not request camera access.
2. Look for boxes as the view moves forward. Choose **Brake** to stop your own motion. People can keep moving. Turn left or right to look around and press the same button to face forward again.
3. Choose **Compare** to inspect the last matched frame. **Hide boxes** and **Show boxes** use the identical image. Look for misses and duplicate boxes. Choose **Resume** to return.
4. Use **Reset** to start again. Choose **Stop** and try the same location from a scooter or powered wheelchair.

Compare pedestrians and bikes on the riverbank and greenway, signals and crossing traffic at the intersection, crowds near the station and in the narrow lane, and vehicles or sign candidates along the avenue.

## What the detector sees

WebGL renders an original virtual town. The camera moves along a short path and stops at the end. You control motion and viewing direction. Characters and vehicles have their own finite motion tracks. These locations do not provide real-world navigation or free steering. Each mode changes eye level, pace and the visible controls.

The detector processes pixels using the camera analysis path. It receives no object names, world positions or timed answers from the map. The timing measures a single analysis. Objects can move while a frame is processed. The comparison freezes the exact image used for detection. Speech requires repeated observations. Analyses over one second old are discarded.

**Help** keeps the original light 3D film. Its 57-second interactive version has no burned-in captions. The full 60-second narrated film has a separate link. English simulation and clip prompts use pre-rendered speech with a device fallback. Japanese guidance and live camera speech continue to use the device engine.

A selectable view does not establish legal access. This is a prototype with no operational or on-road evaluation. Stay stopped somewhere safe. [Safety and limitations](../../safety.html#en)
