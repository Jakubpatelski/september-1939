# gfx: the realistic look

`loadGraphics(ctx)` runs before the map is built and sets `ctx.gfx`. `?gfx=old` skips it (painted look, also the fallback if loading fails).

- `material(name, opts)`, `texture(name)`: scanned surfaces (`pictures.js`, `pictures-city.js`).
- `ground([cover, extra], half, { city, wet })` (`ground.js`): blends the ground by the map's `cover()`: `[dirt, field, burnt, sand, forestFloor]` (city: the fourth is paving). Lanes from `ROADS` get ruts and, with `wet`, puddles. Its pictures share one texture array because a shader can use only 16 textures.
- `trees(list, time)` (`trees.js`): kinds pine, birch, lime, apple, poplar. Each is grown from rules in `KINDS`. Within `NEAR` metres trees are drawn in full, further away as pictures taken once at the start; `GRAIN` breaks up the edge of those pictures so that they do not look cut out. `puff` in `KINDS` spreads the twigs, for fuller and less even crowns.
- Leaf cards: `tools/gfx/leaves.py` draws them from ambientCG LeafSets (CC0; GitHub mirror zuujis-cc0/ambientcg-atlases), `tools/gfx/swap.py` puts one picture into a pictures file. These replace the branch cards of `sprays.py`.
- Woods around the map (`horizon` in `trees.js`): every battle except a city gets three rows of drawn forest edge, all in one mesh, with the loose trees of `backdrop` in front. `woodland` and `clearing` in `map/index.js` say where they stand: not in the sea, not where `FRINGE` gives no tree, and stepping back from lanes and rails. `FOREST = true` also draws strips of fields up to them (`ground.js`).
- Fields are cut into strips by `parcel(x, z)` in `map/terrain.js`: stubble, ploughed or green, with grassy balks. The ground mask and the plants both read it.
- Close to the player grass and stubble are separate blades (layer `blades` in `plants.js`); the grass cards shrink away there, so change `far` of `blades` and both follow. Keep the colours of cards, blades and ground alike, and check Low, where plants stand further apart.
- `FOREST` also means inland water: `mud` in `ground.js` makes the sand of the map a muddy bed, and `water.js` draws a dark stream that mirrors its banks instead of the sea.
- `starts` (all spawn points) keeps bushes 5 m and reeds and ferns 2.5 m away. Soldiers see through bushes, so plant them only at the edges of woods.
- `flatten(x, z, radius)` and `reset()` in `plants.js` (also `ctx.map.flatten`) take plants away where a shell lands.
- `plants(land, time)` (`plants.js`): grass, weeds and ferns by cover, and the layout's `PLANTS` areas (`grain`, `reed`, `fern`, `bush`). Planted in squares as the player moves; far and share per quality in `LAYERS`.
- Bare earth in `ground.js` gets damp and dusty patches, cart tracks and stones (`gStone`). Field edges wander by `ragged` in `map/util.js`, and `plants.js` mixes both sides near them. Grass and blades grow wherever nothing solid stands (`nav.grows`), also where nobody can walk.
- `air.js`: haze that glows towards the sun, ground mist, cloud shadows. Changes three's own shader parts, so it must run before any material is used.
- `sky(name)`: `sky` (golden, Mokra), `skyMist` (Westerplatte), `skySmoke` (Warsaw).
- The sky picture is bent so that its sun stands where the light of the battle comes from (`PHOTO_SUN` in `core/environment.js`; a new sky needs its height there). Works well up to about 25 degrees; higher suns pull the low clouds into streaks. `relief` in MOOD, 0 to 1, gives a closed grey sky the shape of clouds. The sky is drawn once per battle, so it costs nothing per frame.
- Haze is cooler away from the sun and warmer towards it, by the same rule in `air.js` and in the sky; change both together.
- `ao` in `post.js` also looks for small shadows towards the sun (green channel) that the shadow map is too coarse for. `uNight` takes the colour out of dark things at night, as eyes do; fires keep theirs.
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
- When a battle starts, `measureLight` draws the depth of the map from 40 directions (20 on Low), one each frame (`lightStep`, called by core/environment.js), then the light fades in. With `?manual` it is finished at once, which takes 25 to 40 s in software drawing. It stores in a 3D texture (one cell per 1.25 m, up to 26 m high) how much sky each place sees. So rooms, porches and woods get darker by themselves and nothing needs hand-placed light. It also makes one still sun shadow for everything beyond the moving shadow.
- A mesh that moves (sails, trucks) needs `userData.moves = true`, or its shadow is burned in where it stood.
- `cheapLight(material)` reads the light once per corner: use it for grass and leaves. All other materials get it from air.js without any work.
- The darkest a room can get is the 0.32 in LIGHT_SKY; the eye in post.js brightens dark views up to 3 times. Check rooms with tools/gfx/rooms.mjs after changing either: Warsaw's rooms were once nearly black.
- If measuring fails, `guardLight` in core/environment.js goes back to plain light. Low quality has the same grading at 85% resolution, but no glow, rays or corner shade.

## Rooms (`setRooms`, `shafts.js`)
- The map lists the insides of its houses in `Builder.rooms`: `{ r: [x0, z0, x1, z1], top, paint, pattern }`. Walls of plaster, brick or stone that face such a room get lime paint, a darker band below and, with `pattern`, the rolled-on pattern of Polish homes. Dirt from outside stays outside.
- `shafts.js` puts sunbeams behind every window that the sun reaches. One mesh for the whole map.
- Walls have no end faces where two pieces meet; those shine through as thin bright lines.
- `vehicle.userData.freeze()` turns a wreck into one mesh. `tools/gfx/heavy.mjs` counts the draw calls of the heaviest fight views.

## Walls, sandbags, glass (24 December)
- `plaster` and `facade`: where the plaster is gone comes from noise in world coordinates (`wallNoise`), not from the scan, so no two walls are alike. Rooms use the same noise for paint that has come off.
- `granite` and `enamel` keep the colour they are given (`WORN` in index.js): kerbs and plinths, car bodies.
- `map/sandbags.js`: a light sack that is always there and throws the shadow, and a sewn one within 8 m on High, 6 m on Medium, none on Low. Both shaders use the same distance, so exactly one is seen.
- `map/glass.js`: cracks run from the point of impact, some pieces fall out.
- `Builder.surface(mat, rows, hex, { from })`: a smooth curved skin through rows of points, used for the cars in Warsaw.

### Hay, wire, wood (24 December, second round)

- `haystack` in `map/structures.js` is one uneven dome from `Builder.surface` (with `map` for the straw direction) plus loose locks of straw.
- `wire` in `map/layouts/parts.js`: posts, sagging strands of flat strips, short crossed barbs. Its extra chances come from `h()`, so `R` keeps its order.
- Outdoor `wood` and `bark` lose colour and are never black (colour step in `gfx/index.js`). For old wood use light grey-brown vertex colours such as 0x958a78: they are multiplied with the scan, so a dark colour comes out nearly black.

### Walls and roofs (24 December, third round)

- Rain marks on `plaster` and `facade` are two slow noises, never lines from eave to ground: those read as planks.
- `ROOFS` (tile, thatch): faded and dark patches, and moss from noise in the picture's own coordinates (y counts up from the eaves).
- Rooms: brick walls are plastered inside (`PLAIN_GRAIN`) and show their bricks only where the paint is gone.
- `map/props.js`: crates, log piles, tank traps. The wood scan shows nine boards side by side; `plank()` puts one board of it on one face, so use it wherever single boards are built.

### Mountains, rock, snow (24 December)

- `pictures-far.js`: the real mountains round Ankenes and Monte Cassino, drawn by `tools/gfx/panorama.py` from public height data (credit for Kartverket in the settings, keep it). `panorama()` in `map/layouts/stone.js` hangs the picture in a ring round the map. The sun in it is baked in: if a battle's sun moves, draw it again.
- `rocks()` in `stone.js`: a ball cut by random flat faces, lit smoothly. Keep the number of `R()` calls, or every rock and tree after it moves.
- `ground.js`: `gFloor` is the forest floor (needles, moss, twigs), `snow` adds wind drifts, a rim at its edge and glints, `stony` dries out the grass.
- `horizon` in `trees.js` breaks up its edge with `GRAIN` and rounds its crowns with `relief`.
