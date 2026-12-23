# gfx: the realistic look

`loadGraphics(ctx)` runs before the map is built and sets `ctx.gfx`. `?gfx=old` skips it (painted look, also the fallback if loading fails).

- `material(name, opts)`, `texture(name)`: scanned surfaces (`pictures.js`, `pictures-city.js`).
- `ground([cover, extra], half, { city, wet })` (`ground.js`): blends the ground by the map's `cover()`: `[dirt, field, burnt, sand, forestFloor]` (city: the fourth is paving). Lanes from `ROADS` get ruts and, with `wet`, puddles. Its pictures share one texture array because a shader can use only 16 textures.
- `trees(list, time)` (`trees.js`): kinds pine, birch, lime, apple, poplar. Each is grown from rules in `KINDS`. Within `NEAR` metres trees are drawn in full, further away as pictures taken once at the start.
- `plants(land, time)` (`plants.js`): grass, weeds and ferns by cover, and the layout's `PLANTS` areas (`grain`, `reed`, `fern`, `bush`). Planted in squares as the player moves; far and share per quality in `LAYERS`.
- `air.js`: haze that glows towards the sun, ground mist, cloud shadows. Changes three's own shader parts, so it must run before any material is used.
- `sky(name)`: `sky` (golden, Mokra), `skyMist` (Westerplatte), `skySmoke` (Warsaw).
- `createPost(env)` (`post.js`): shading in corners, glow, sun rays, film grading. Off on Low.

Light of a battle: the layout's `MOOD`; all keys are in `core/environment.js`. Mokra uses the defaults there.

Sources: Poly Haven (all CC0). Pictures are made with `tools/gfx/`: `pack.py`, `pack-city.py`, `pack-ground.py` (surfaces), `bake.mjs` and `sprays.py` (plant cards), `pack-plants.py` (plants and skies).

## Worn surfaces and life in the air

- `setLand(height, half)` gives the materials the shape of the ground, so upright faces get earth and moss near it (`material()` in `index.js`). Call it before asking for materials.
- `paint` and `cloth` keep the colour they are given and take only the wear of a scan (`WORN`).
- `life.js`: pollen, ash and birds. Set per battle by `motes` and `birds` in MOOD; `null` turns one off.
- PLANTS kinds: grain, reed, dune (marram on sand), fern, bush.
- `rough.js`: cheaper sky light for grass, leaves and dry ground. The ground and plants are drawn after solid things (renderOrder), so that hidden parts cost nothing.

## Measured light (skylight.js)
- When a battle starts, `measureLight` draws the depth of the map from 40 directions (about 0.3 s in software drawing) and stores in a 3D texture (one cell per 1.25 m, up to 26 m high) how much sky each place sees. So rooms, porches and woods get darker by themselves and nothing needs hand-placed light. It also makes one still sun shadow for everything beyond the moving shadow.
- A mesh that moves (sails, trucks) needs `userData.moves = true`, or its shadow is burned in where it stood.
- `cheapLight(material)` reads the light once per corner: use it for grass and leaves. All other materials get it from air.js without any work.
- The darkest a room can get is the 0.32 in LIGHT_SKY; the eye in post.js brightens dark views up to 3 times. Check rooms with tools/gfx/rooms.mjs after changing either: Warsaw's rooms were once nearly black.
- If measuring fails, `guardLight` in core/environment.js goes back to plain light. Low quality has the same grading and full resolution, but no glow, rays or corner shade.
