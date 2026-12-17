# English prompts for the simulation and the help clip

guide-en-v041.mp3 contains 22 short English alerts, including the introductory cue. Hibari TTS 0.2.1, voice af_heart, was used offline to synthesize the phrases. The audio has been timed, filtered, normalized and encoded as mono MP3 at 24 kHz. The browser downloads the audio only when the English preview or an enabled English demo starts. The on-device synthesizer remains a fallback. The voice model and its runtime are not included.

Source tool · https://pypi.org/project/hibari-tts/0.2.1/ (Apache-2.0)

The array in src/clip-voice-en.mjs maps spoken strings to offsets and durations in this audio bank. No alert is scheduled against a movie or map timeline. The cue originates from the same live rules used by the camera. Use the generator in training/source to regenerate the bank when the English prompts change.
