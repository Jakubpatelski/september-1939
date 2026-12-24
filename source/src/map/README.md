# map: the battlefields
Each battlefield is one data file in `layouts/` with the same names. `layout.js` exports the one in use as live bindings; `ctx.map.use(id)` builds (once) and switches, and replaces `ctx.map`. Optional names for a layout: LAND (ground shape and cover), DRESS (own scenery), BLOCKS, WATER, NORTH, SCENE. `ctx.map` also has `id`, `north` [x, z] and `scene`.
Sizes: `HALF` is per battle (Mokra and Westerplatte 150, Warsaw 100). `ctx.map.bounds` gives the limits; do not write 100 anywhere.
Westerplatte (land 210 x 300 m): objectives `outpost` (Prom, z 86), `guardhouse` (z 42), `magazines` (20, -2), `guardhouse5` (-21, -46), `barracks` (z -90). +X is north, the beach; -X is the canal. Germans come through four breaches in the wall at z 124. Barbed wire stops walking but not bullets.

Names a layout can use:
- `LAND.height(x, z)` and `LAND.cover(...)`, which returns `[dirt, field, burnt, sand, forestFloor]`. Ground under a building must be flat and at its floor: y 0, or the building's `y`.
- `FOREST = true`: fields and forest up to the horizon.
- `STREAM`, `PLANTS` [{kind, r, density}] (reed, fern, bush, grain), `SIGNPOST`, `WATER` (one flat sheet; keep other land above it). A building with `store: true` holds crates instead of hay.
- `SPAWNS` is where a battle begins; `PHASE_SPAWNS[id]` is used while that place is fought over. Spread the points in x, because flank attacks use the outer ones. `SCENE.hideSpawns: true` makes enemies arrive out of the player's sight.

# Mokra, 1 September 1939
A compressed 300 x 300 m version. Germans attack from the woods at +Z over a mill hill and a stream; Poles hold a trench, the village and the railway embankment.

`ctx.map` has everything in CONTRACT.md, plus:
- `objectives`, front to rear: `mill` (-30, 96), `bridge` (24, 54), `outpost` (z 4), `village` (z -40), `railway` (z -86, on a 2 m embankment).
- `spawnsFor(objectiveId)` -> `{poland, germany}`: 10 or more points per side for that phase.
- `coverPoints[i]` also has `kind` ('low' | 'trench' | 'window' | 'corner'), `faces` ('germany' | 'poland' | null: whose fire it stops) and `facing` (Vector3 towards the threat). The points are at least 0.5 m from the object.
- `raycast(...)` materials: brick, plaster, wood, stone, metal, hay, sandbag, dirt, grass.
- `isWalkable(x, z)`: true on open ground that every other place can be reached from.
- `addObstacle(box3, material)` for tanks and the like: updates bullets, paths and physics, and returns a function that removes it. It rebuilds the path grid, so use it when something stops, not every frame.
- `plan`: buildings, roads, trenches, railway and trees as flat shapes, for a minimap.

- `VEHICLES` in `layout.js` places four knocked-out vehicles from `ctx.models.vehicle(id)`, with colliders.

Notes: every building except the windmill can be entered. Trench sides are slopes in the ground, not colliders, so soldiers climb out anywhere. Roads and trenches are only in `groundHeight`. Edit positions in `layout.js`; keep building edges on whole metres and doors on half metres.

## Warsaw
`layouts/warsaw.js` holds the data, `layouts/warsaw-city.js` builds the houses, trams, barricades and street furniture. New in a layout, all optional:
- `CITY`: no woods round the edge, and the ground mask draws cobbles and rubble instead of stubble and grass.
- `SURFACES(THREE, gfx, std, canvasTexture)`: extra materials for the builder. `MOOD`: the light (see `core/environment.js`), also `ctx.map.mood`.
- `CIVILIANS.spots` [kind, x, z] with kind crouch, stand or cellar, also `ctx.map.civilians`. `SCENE.fires`, `SCENE.tank` and `SCENE.trucks` (roads: `path` points, the last one is where it stops; `near` = z of the stop once the first zone has fallen) are used by missions/events.js. `SCENE.start[side]` = where the player begins. `SCENE.endings` becomes `ctx.map.endingSpots`.
- Buildings with `up: true` have stairs and a first-floor flat with open windows. Only the player uses them: paths are flat, so soldiers stay on the ground. `far: true` = plainer windows for houses beyond the edge.
- `SCENE.city: true` makes the mission pick spawn points the player cannot see, so spawn points there belong indoors and in yards.
- `addObstacle` now updates only the ground around the box (`nav.patch`, about 1 ms instead of 60).
- A building with `own: true` is skipped by `structures.js` and drawn by the layout's `DRESS`.

## Wizna
`layouts/wizna.js` holds the data, `layouts/wizna-dress.js` builds the bunkers, the unfinished bunker, the blown bridge and the village on the far bank. The river lies along +Z from z 107 to 158; `BLOCKS` keeps everyone out of it. New, all optional:
- `FRINGE(x, z, r)`: kind of tree beyond the edge ('pine', 'birch', 'lime') or null for none. Without it: pines and a few birches.
- `SCENE.water`: height of the water, for splashes. `SCENE.landings`: how many boats may be on their way at once. `SCENE.bridge` {x, from, to, y, w}: where the floating bridge goes. `SCENE.far` [id, x, z, facing]: vehicles standing on the other bank.
- `SCENE.trucks` roads may have `boat: true` (a rubber boat, the path ends at the shore) or `late: true` (only after the first place has fallen, over the floating bridge).
- Bunker walls stand on multiples of 5 m and are 1.25 m thick, like the grid of the ground, or the earth thrown up outside shows through inside.
- `parts.js` has `wire()`, the barbed wire of Westerplatte and Wizna.
- The ground mask ends at the edge of the map, and what it says about sand there goes on beyond it. So the sand stops at z 147, or the far bank looks like water.

## Windows (glass.js)
- `builder.pane(x0, y0, x1, y1, z, whole)` adds one breakable pane; all panes of a map are drawn at once. Bullets break the panes they cross, grenades all panes near the blast. A new battle puts the glass back. Panes stop nobody: not bullets, soldiers or sight.

## Depth on the houses (detail.js)
- `createDetail(B)` adds looks only, except that firewood and benches are solid: `wall` (logs, battens, brick cornice, foot, doors, firewood, benches), `corners`, `roof` (rafters, straw lip and ridge, gutters, tiles), `flat` (concrete buildings). structures.js calls it for every building that is not `own` or `ruin`, so new battles get it by themselves. In Warsaw, `shopfront` in warsaw-city.js does the street side.

## Rooms (rooms.js)
- `Rooms.room(rect, height, openings, kind)` fills a room: `home`, `army` (flat concrete buildings), `store` (tall brick ones) or `school`. Furniture with colliders keeps to free stretches of wall, away from doors, windows and spawn points; the rest is only for the eye. structures.js picks the kind from the building. Warsaw's shops use only `clutter`, `hangings` and `chair`.

- `flat` also gives concrete buildings canopies, steps, window surrounds, vents and an aerial. The trams and the church in Warsaw are built in warsaw-city.js; the church buttresses have colliders.

- `curtains` hang in homes, `middle` puts something into the middle of large rooms (mess tables, posts with crates, a rug and a table). It keeps 2.7 m from doors and 2.1 m from spawn points. `barn` and `depot` are the kinds for barns. New random details use the generator `Q`, so that older furniture stays where it is.
- `ruin()` in structures.js: bricks (limestone with `STONY` in the layout or `core: 'stone'` in the building) behind plaster that ends below the broken edge, window holes 1 m wide with the sill at 1 m that bullets and sight pass through, soot, heaps to walk over. Everything up to 0.86 m is one piece per stretch of wall, so that no joints show.
- Never give `B.quad` a side without length: the surface direction becomes invalid and the spot glows white. Use `tri`.

## Things that break (breakables.js)
- `B.unit(kind, make)` in the builder: everything drawn with the material `splinter` and made solid inside `make` breaks as one thing. Kinds: `crates` (25 rifle hits), `fence` (15); other guns count half; explosions within about 3 m break both. All pieces of a map are one mesh.
- A broken thing loses its colliders, path blocks and cover points (`point.gone = true`, taken out of `coverPoints`). `reset()` brings all back. At most a third round an objective may go; the rest there only shows damage.
- Sandbag walls stay as cover; explosions only knock off top bags.
- Two faces in one plane flicker. Within one material, keep them at least 5 mm apart or skip one (`skip`). Between materials, index.js ranks them with `polygonOffsetUnits`, so the higher rank is drawn; give a new material a rank there.
- `B.at(...)` stays in force until the next `B.at` or `B.home()`. Call `B.home()` before placing things in map coordinates, or they float beside the house.
- `CIVILIANS.spots` must be clear of walls and furniture, also of the tables and stoves inside shops.

## Monte Cassino and the Uprising
- `layouts/cassino.js` (data, ground), `cassino-dress.js` (rocks, stumps, poppies, `masonry()` for broken walls with windows, the ring of mountains). `layouts/rising.js` reuses `warsaw.js` and swaps the sides, light, posters and wrecks.
- When Poland attacks, the Polish spawns are at +Z. `LOOK` {poland: 'west' | 'rising' | 'highland' | 'desert', germany: 'italy'}: uniforms after 1939. `GROUND` 'snow' or 'desert': the sand of the ground cover is that, no grass on it, no woods round the edge. `layouts/stone.js`: rocks and mountains on the horizon. Walls of painted boards (`wall: 'board'`) need a material `board` in the layout's `SURFACES`; `roof: 'slate'`. `STONY`: the sand of the ground cover is drawn as broken white rock, and there are no woods round the edge. `SCENE.raiseFlag`: flags go up when Poland wins instead of coming down when it loses.
- A tank from the north needs a `SCENE.tank` road that starts at -Z; it stops in front of the place that is fought over, whichever way it comes.
