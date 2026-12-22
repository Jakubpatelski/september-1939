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
