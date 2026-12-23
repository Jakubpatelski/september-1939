# Soldiers' and civilians' voices
1. Edit the words in `src/fx/lines.js`.
2. In a work folder holding `speak.py`, `record.py` and `jobs.mjs` (fix its import path): `pip install sherpa-onnx pyworld soundfile scipy`.
   From github.com/k2-fsa/sherpa-onnx releases, unpack `sherpa-onnx-supertonic-3-tts-int8-2026-05-11` into `st/` (tts-models) and `sherpa-onnx-whisper-medium` (and `sherpa-onnx-whisper-small`, used by split.py) into `wm/` (asr-models).
3. `node jobs.mjs`, then `python3 record.py 0 2` (Polish) and `python3 record.py 1 2` (German). Existing takes are kept, so delete a wav to record it again. Each take is checked by speech recognition; `q` below 0.9 needs a look.
4. `node pack.mjs takes` writes `src/fx/voices.js`.

Licence: Supertonic 3, OpenRAIL-M. No claim on the recordings, commercial use allowed; the game must say the voices are computer-generated (it does, in Settings).
Do not use the Piper voices: most build on "Lessac", which forbids commercial use.

## Recordings made in ElevenLabs
1. `node script.mjs script` writes one text block per group (Polish soldiers, German soldiers, civilians) with acting tags, and `order.json`.
2. Paste a block into Text to Speech with Eleven v4, once per voice, and download the result.
3. In a folder with `order.json` and `wm/` (Whisper, above): `python3 split.py <recording> polish-soldiers|german-soldiers|civilians <voice> takes`. Voices are 0 to 2 for soldiers; for civilians 0 and 1 are women, 2 and 3 men. It names the lines it could not find (MISSING) or did not hear clearly (CHECK).
4. ElevenLabs gives two versions: cut both into their own folders, then `python3 pick.py takes <folder>...` keeps the clearer take of every line.
5. `node pack.mjs takes`.

Voices now in the game: Polish soldiers Roger, Oscar, Tomasz (Loud and Calm); German soldiers Roderich, Helmut (Distinctive and Authentic), Chris Beck (Young Ads); civilians Klaudia, Magdalena, Alex (Warm Storyteller), Piotr (Neutral and Mature Bard).
They were recorded on the free plan: no commercial use, and the published game must name elevenlabs.io in its title.
