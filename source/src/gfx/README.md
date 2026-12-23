# gfx: the realistic look
On by default; `?gfx=old` turns it off. If anything here fails to load, the game falls back to the painted look.

- `pictures.js`: photo-scanned surfaces, plants and sky as data URLs, so the game stays one file. All from Poly Haven, CC0 (commercial use allowed, no credit needed). Made by `tools/gfx/pack.py`.
- `index.js`: `ctx.gfx.material(name)` for map surfaces, `ground(mask, half)`, `foliage(kind)`, `sky`, `createPost(env)`.
- `ground.js`: blends grass, dirt, stubble and scorched earth by the map's `cover()` mask. Nothing is tied to one battlefield.
- `post.js`: draws world and gun separately, then adds corner shading, glow, sun haze and grading. Quality "low" skips it.

Sources: white_rough_plaster, medieval_red_brick, weathered_planks, bark_brown_02, thatch_roof_angled, roof_09, stone_wall, rusty_metal_02, hessian_230, dirt_floor, stony_dirt_path, forrest_ground_01, withered_grass, burned_ground_01, gravel_stones; models tree_small_02, pine_sapling_medium, grass_medium_01, grass_medium_02 (drawn to flat cards by `tools/gfx/bake.*`); sky kloofendal_38d_partly_cloudy_puresky.

City streets: `pictures-city.js` (made by `tools/gfx/pack-city.py`) holds cobblestone_square, square_concrete_pavers, damaged_plaster and concrete_debris from Poly Haven, CC0.
