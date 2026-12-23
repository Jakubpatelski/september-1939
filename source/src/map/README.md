# map: the battlefields
Each battlefield is one data file in `layouts/` with the same names. `layout.js` exports the one in use as live bindings; `ctx.map.use(id)` builds (once) and switches, and replaces `ctx.map`. Optional names for a layout: LAND (ground shape and cover), DRESS (own scenery), BLOCKS, WATER, NORTH, SCENE. `ctx.map` also has `id`, `north` [x, z] and `scene`.
Westerplatte: objectives `outpost` (Prom, z 38), `guardhouse` (z -6), `barracks` (z -50); +X is north, the beach; -X is the canal. Barbed wire stops walking but not bullets.

# Mokra, 1 September 1939
A compressed 200 x 200 m version of the village. Germans attack from the woods at +Z over stubble fields; Poles hold a trench, the village and the railway embankment.

`ctx.map` has everything in CONTRACT.md, plus:
- `objectives`, front to rear: `outpost` (z 38), `village` (z -6), `railway` (z -52, on a 2 m embankment).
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
- `CIVILIANS.spots` [kind, x, z] with kind crouch, stand or cellar, also `ctx.map.civilians`. `SCENE.fires` and `SCENE.tank` are used by missions/events.js.
- A building with `own: true` is skipped by `structures.js` and drawn by the layout's `DRESS`.
