# Offline voice prompts · v0.5.1

The 3D simulation, camera test and help clip play local audio. The banks contain 39 Japanese and 41 English segments including preview / introduction assets. The live guide chooses a phrase based on the observed image. No utterance is triggered by the scene time. Clips use mono MP3 at 24 kHz and play at their original speed. There is no cloud synthesizer or remote voice fallback. The pre-0.5.1 English bank remains for historical builds.

Japanese prompts use the same HTS Voice “Mei” as the film, by the MMDAgent Project Team, © 2009–2013 Nagoya Institute of Technology, Department of Computer Science, CC BY 3.0 https://creativecommons.org/licenses/by/3.0/ . Synthesized with pyopenjtalk-plus 0.4.1.post11, normalized, padded and encoded. English prompts were rendered locally with Hibari TTS 0.2.1 (af_heart), filtered, normalized and encoded. No voice model is redistributed.

See training/source/build-japanese.py and training/source/build-english.py for generation, then build-runtime.py for packaging. The source offset tables in src/clip-voice-ja.mjs and src/clip-voice-en.mjs must match the audio banks exactly.

Voice resources · https://www.mmdagent.jp/ · https://pypi.org/project/hibari-tts/0.2.1/
