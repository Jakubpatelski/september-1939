# map: Mokra, 1 September 1939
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
