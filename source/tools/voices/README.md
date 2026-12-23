# Soldiers' and civilians' voices
1. Edit the words in `src/fx/lines.js`.
2. In a work folder holding `speak.py`, `record.py` and `jobs.mjs` (fix its import path): `pip install sherpa-onnx pyworld soundfile scipy`.
   From github.com/k2-fsa/sherpa-onnx releases, unpack `sherpa-onnx-supertonic-3-tts-int8-2026-05-11` into `st/` (tts-models) and `sherpa-onnx-whisper-medium` into `wm/` (asr-models).
3. `node jobs.mjs`, then `python3 record.py 0 2` (Polish) and `python3 record.py 1 2` (German). Existing takes are kept, so delete a wav to record it again. Each take is checked by speech recognition; `q` below 0.9 needs a look.
4. `node pack.mjs takes` writes `src/fx/voices.js`.

Licence: Supertonic 3, OpenRAIL-M. No claim on the recordings, commercial use allowed; the game must say the voices are computer-generated (it does, in Settings).
Do not use the Piper voices: most build on "Lessac", which forbids commercial use.
