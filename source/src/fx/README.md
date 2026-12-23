# fx: sounds and effects
Everything is generated in code: no audio files, no image files, nothing to license.

- `synth.js` makes the sound samples. `audio.js` plays them in 3D: the `SOUNDS` table holds loudness (`vol`), range (`ref`) and variants.
- `particles.js` is the GPU particle layer and sprite sheet. `visuals.js` holds flashes, tracers, impacts, explosions, marks and fires.
- `index.js` connects both to the shared events. Other parts normally only emit events and need not call fx.

## Calls
- `fx.play(name, position?, {gain, rate, delay}?)`: any weapon id or name in `SOUNDS`, e.g. `cannon`, `ui_click`, `objective`. No position means no direction.
- `fx.burst(type, position, normal?)`: `muzzle`, `explosion`, `smoke`, `dust`, `sparks`, `blood`, or a surface name. Visual only.
- `fx.explode(position, radius)`: explosion with sound, light, scorch mark and ear ringing. No damage. Already runs on `grenade:exploded`.
- `fx.emitter('fire'|'smoke', Vector3|Object3D, {size})` and `fx.loop('engine'|'fire'|'plane', Vector3|Object3D, {gain, rate})`: both return a handle with `stop()`. `reset()` stops them all, so start them after `game:start`.

Surfaces come from map material names by keyword (brick, plank, mud, wheat...); unknown names act as dirt.
Browsers allow sound only after the first click or key press.

## Voices
`shouts.js` makes soldiers shout in Polish and German about real events (words in `lines.js`, recordings in `voices.js`, made by `tools/voices`). It reads soldiers' state, `mission:phase`, `scene:start` and `civilian:voice`, and emits `voice:line` { id, side, english, original, seconds, distance, position } for the subtitles, also when sound is off. One man speaks at a time; only a grenade warning cuts in.
Swearing: `CURSES` in `lines.js` says which swear lines fit which situation, `SWEARING` in `shouts.js` how often they replace a clean line.
`fx.say(id, side, position, { voice, index })` plays one named line at once in any game state (for end scenes; `victory` and `fallen` in `lines.js`), emits `voice:line` and returns { seconds, original, english }, or null for an unknown line. Lines without a recording still give their subtitle.
