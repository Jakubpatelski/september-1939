# fx: sounds and effects
Sounds and effects are made for this game in code: nothing to license. (Voices: see below.)

- `synth.js` makes the sound samples. `audio.js` plays them in 3D: the `SOUNDS` table holds loudness (`vol`), range (`ref`) and variants.
- `visuals.js` puts the effects together: flashes, tracers, impacts, explosions, fires. Its layers:
  - `sprites.js`: smoke, dust and fire as moving pictures from a 3D simulation (`pictures.js`, made by `tools/fx/simulate.py` and `pack.py`), lit by the battle's sun. Drawn at half size after the world, only while there is any, and laid over it in `gfx/post.js` (`tSoft`), so it fades softly at walls and ground. `FILL` limits how many screens of smoke are drawn at once; only what is on the screen counts.
    `burn('fire' | 'column')` plays in a loop until `stop()`: a fire is two or three flames and one tall smoke column (own sheet, leaning by `LEAN`), with loose puffs above it. The column comes from `simulate.py plume` (about 20 minutes).
    An explosion is one large picture (`burst`, own sheet) that holds fire, dark soot and pale dust together; the colour given to `spawn` tints only the dust. Jets of earth, rolling dust and a few loose rags break up its outline. From `simulate.py burst` (about 8 minutes).
  - `particles.js`: grit, sparks and flashes at full size. `flashTexture`: four flash shapes for the player's own gun.
  - `debris.js`: solid lumps and boards that fly, bounce once and lie still. `marks.js`: bullet holes per material, soot, and craters that follow the ground.
- Crates, fences and sandbags that break are in `map/breakables.js`.
- Trap: three takes two materials for the same program when their `onBeforeCompile` has the same text. Set `customProgramCacheKey`.
- `index.js` connects both to the shared events. Other parts normally only emit events and need not call fx.

## Calls
- `fx.play(name, position?, {gain, rate, delay}?)`: any weapon id or name in `SOUNDS`, e.g. `cannon`, `ui_click`, `objective`. No position means no direction.
- `fx.burst(type, position, normal?)`: `muzzle`, `explosion`, `smoke`, `dust`, `sparks`, `blood`, or a surface name. Visual only.
- `fx.visuals.dust(position, {strength, size, vx, vz})`: dust from the ground, none where it is wet (`wet` in the battle's mood). `index.js` calls it for running soldiers and for everything in `ctx.bystanders` with a `hitBox` that moves.
- `fx.explode(position, radius)`: explosion with sound, light, scorch mark and ear ringing. No damage. Already runs on `grenade:exploded`.
- `fx.emitter('fire'|'smoke', Vector3|Object3D, {size})` and `fx.loop('engine'|'fire'|'plane', Vector3|Object3D, {gain, rate})`: both return a handle with `stop()`. `reset()` stops them all, so start them after `game:start`.

Surfaces come from map material names by keyword (brick, plank, mud, wheat...); unknown names act as dirt.
Browsers allow sound only after the first click or key press.

## Voices
`shouts.js` makes soldiers shout in Polish and German about real events (words in `lines.js`, recordings in `voices.js`, made by `tools/voices`). It reads soldiers' state, `mission:phase`, `scene:start` and `civilian:voice`, and emits `voice:line` { id, side, english, original, seconds, distance, position } for the subtitles, also when sound is off. One man speaks at a time; only a grenade warning cuts in.
Swearing: `CURSES` in `lines.js` says which swear lines fit which situation, `SWEARING` in `shouts.js` how often they replace a clean line.
`fx.say(id, side, position, { voice, index })` plays one named line at once in any game state (for end scenes; `victory` and `fallen` in `lines.js`), emits `voice:line` and returns { seconds, original, english }, or null for an unknown line. Lines without a recording still give their subtitle.
