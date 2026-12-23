# Soldiers' and civilians' voices
Made with ElevenLabs, model Eleven v4. The words are in `src/fx/lines.js`; the recordings are packed into `src/fx/voices.js`.

- Polish soldiers: Roger, Oscar, Tomasz (Loud and Calm)
- German soldiers: Roderich, Helmut (Distinctive and Authentic), Chris Beck (Young Ads)
- Civilians: Klaudia, Magdalena, Alex (Warm Storyteller), Piotr (Neutral and Mature Bard)

Licence: recorded on the ElevenLabs free plan. No commercial use, and the published game must name elevenlabs.io in its title. To sell the game, record everything again on a paid plan.

## Changing or adding lines
1. Edit `src/fx/lines.js`.
2. `node script.mjs script` writes one text block per group with acting tags, and `order.json`.
3. Paste a block into Text to Speech, once per voice, and download both versions.
4. In a folder with `order.json` and `wm/`, cut each version into its own folder: `python3 split.py <recording> polish-soldiers|german-soldiers|civilians <voice> <folder>`. Voices are 0 to 2 for soldiers; for civilians 0 and 1 are women, 2 and 3 men. It names lines it could not find (MISSING) or did not hear clearly (CHECK).
5. `python3 pick.py takes <folder>...` keeps the clearer take of every line.
6. `node pack.mjs takes` writes `src/fx/voices.js`. It needs the takes of all lines and voices, not only the new ones.

Needed: ffmpeg, `pip install sherpa-onnx soundfile numpy`, and `sherpa-onnx-whisper-small` from the asr-models release of github.com/k2-fsa/sherpa-onnx, unpacked into `wm/`.

## The earlier voices
`jobs.mjs`, `record.py` and `speak.py` made the first voices with Supertonic 3 (OpenRAIL-M: commercial use allowed if the game says the voices are computer-generated). The game no longer uses them.
Do not use the Piper voices: most build on "Lessac", which forbids commercial use.
