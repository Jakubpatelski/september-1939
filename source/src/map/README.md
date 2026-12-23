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

## Windows (glass.js)
- `builder.pane(x0, y0, x1, y1, z, whole)` adds one breakable pane; all panes of a map are drawn at once. Bullets break the panes they cross, grenades all panes near the blast. A new battle puts the glass back. Panes stop nobody: not bullets, soldiers or sight.

## Depth on the houses (detail.js)
- `createDetail(B)` adds looks only, never colliders: `wall` (logs, battens, brick cornice, foot, doors, firewood, benches), `corners`, `roof` (rafters, straw lip and ridge, gutters, tiles), `flat` (concrete buildings). structures.js calls it for every building that is not `own` or `ruin`, so new battles get it by themselves. In Warsaw, `shopfront` in warsaw-city.js does the street side.

## Rooms (rooms.js)
- `Rooms.room(rect, height, openings, kind)` fills a room: `home`, `army` (flat concrete buildings), `store` (tall brick ones) or `school`. Furniture with colliders keeps to free stretches of wall, away from doors, windows and spawn points; the rest is only for the eye. structures.js picks the kind from the building. Warsaw's shops use only `clutter`, `hangings` and `chair`.
