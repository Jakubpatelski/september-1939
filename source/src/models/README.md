# models: what other parts can rely on
Everything faces **-Z** (barrels, soldiers, vehicles). To face a direction d: `object3D.rotation.y = Math.atan2(-d.x, -d.z)`. Object3D.lookAt() would turn a model backwards.

## soldier(side, opts?) -> { object3D, play(name), ... }
- opts: `{weapon:'mp38', variant:0..5}` (0 plain, 1 rolled blanket, 2 leaves on the helmet, 3 cloth cap, 4 dirty, camouflage roll, 5 sergeant with field glasses). Default weapon kar98k / wz29. Origin is at the feet, height about 1.78 m.
- `play(name)`: idle, run, crouch and die are stances. fire and reload are overlays that keep the stance, so crouch then fire stays crouched. Call fire once per shot.
- models.update(dt) animates every soldier. Legs follow the real movement of object3D, including backwards, sideways and crouch-walking.
- If `object3D.userData.actor` is set, the soldier carries `actor.weaponId` and tilts his gun towards `actor.target.position` by himself.
- Extras: `setWeapon(id)`, `setAim(pitchRadians, on?)`, `muzzle(outVector3)` world position, `weaponId`, `dispose()`. play('idle') after die stands the soldier up again.
- After a battle: `act(name)` lays a gesture over the stance (cheer, lift, fist, talk, listen, laugh, look, pat; '' stops it), `lie(way, r)` puts him on the ground at once.
- Head centre is about 1.65 m standing, 1.2 m crouching.

## weapon(id) -> Object3D
Origin is the right-hand grip. Fresh objects per call, geometry shared. Children: `muzzle`, `sight` (rear notch, level with the front sight tip), `grip`, `foregrip`, `eject`, and moving parts `bolt` and `magazine` where the gun has them. The shared material may be cloned.

`kar98k_scope` and `wz29_scope` are the rifles with a telescopic sight and a turned-down bolt handle. Their `sight` is at the rear lens, on the tube's centre line.

## viewmodel(side, id) -> Object3D
Optional first-person weapon with sleeves and hands already on it. Children `weapon`, `armL`, `armR`.

## vehicle(id) -> Object3D
Origin on the ground at the centre. Named children `turret` (rotate .y), `gun` (inside turret, rotate .x), `muzzle` (inside gun). tks has no turret, only `gun`.
Ids: panzer2, sdkfz222, opel, bmw (motorcycle with sidecar), stuka (Germany); 7tp, tks (Poland). bmw and stuka are in more-vehicles.js. `riders()` is a mesh with three seated Germans to hang on a bmw, `userData.show(0..3)`. `friendMark(y)` is the blue arrow for a vehicle.
From about 20 m wheels and tracks, from 44 m hulls, and always the shadows, use a plain version in the same geometry (`userData.near`, `userData.far`); anything that copies the geometry should take the `near` range.
`userData.size` {x,y,z} for colliders, `userData.setDestroyed(bool)`. Wheels and tracks roll by themselves when the vehicle moves.

## Look
- `kit.js`: draped uniforms, nine heads and a hand as compact meshes, plus their pictures as data URLs, so the game stays one file. Heads and hands come from the MakeHuman base mesh (CC0), surfaces from Poly Haven (CC0).
- `pictures.js`: decodes them. Until then, or if decoding fails, surfaces stay plain.
- `handArm(side, s)`: one real arm for the first-person view (s = 1 right, -1 left), with its own finer, painted hand (`ownR`, `ownL`, made by tools/models/hands.py and pack-hands.mjs). Origin = what the hand holds, forearm along +Z.
- Soldiers are bound in the pose their uniform was draped in; kit is modelled with straight limbs and moved there (`TO_BIND` in soldier.js).
- Telling sides apart: Germans are blue-grey, Poles sandy khaki, and a blue arrow (`friend-mark`) floats over living AI men on the player's side. It hides behind walls and when the man dies.
- `civilian({ variant })`: 0 man in a flat cap, 1 woman in a headscarf, 2 old man, 3 woman with her hair up. 4 to 7 are the same kinds in other clothes; asked for 0 to 3, every second round of four gets those by itself. Same handle as a soldier without a gun, plus `hands('down' | 'chest' | 'head' | 'up')`. Clothes are in `CIVIL` in soldier.js.
- `flinch(x, z, k)`: a hit from which he recovers, pushing him along (x, z) in the world. Called by ai/soldier.js.

## Soldiers far away
- Beyond LOW_DETAIL a soldier is one simple mesh. Its head keeps some of the points of the full one (headLo in kit.js: which points, and the triangles between them), its hand is hand_lo.

## Heads and skin
- `PEOPLE` in soldier.js: head shape, one of four painted faces (young, unshaven, older with moustache, woman), tint and eyes. 0 to 5 are soldiers, 6 to 8 civilians.
- All heads share corners, weights and map with head0, so a new one costs about 25 KB. `tools/models/heads.py` shapes them from the MakeHuman base mesh (CC0) and paints the skin, `tools/models/pack-heads.mjs` puts both into kit.js.
- Cloth and skin have no metal, so `surf.y` holds their dirt there (0 clean to 1), set by `soil()`.

## Falling, feet and shadows
- `ragdoll.js`: a man who dies within 85 m falls freely, pushed by the bullet or blast (`actor:killed`, `grenade:exploded`) and stopped by ground and walls. Further off, and after `lie()`, the drawn poses are used. `fallen` on the soldier is the fall, or null.
- Feet follow the ground and step when he turns on the spot, within 32 m.
- `coarser(geometry, ...sizes)` in geo.js adds simpler versions behind the full one in the same geometry. Guns and bodies use them for shadows. The draw range is set just before and put back just after each draw.
- A soldier is two drawings up close (body, gun) and one beyond 26 m: `farBody` joins the light body and the gun, which then counts as an extra bone. `droppedWeapon(id)` is a gun on the ground in one drawing, without a shadow.
- Cloth: folds come from the draped picture, creases at elbows, knees, belt and boots, the nap of the wool and the dirt from the shader (material.js). Wool and canvas hardly shine.

## Faces

- `face.js` moves a face: `model.face.shout(seconds)` opens the mouth, `model.face.hurt()` runs by itself on `actor:damaged`. Blinking, looking around and heavy breathing need no call. Only the close version has these bones (`FACE` in soldier.js, after the gun's bone).
- All nine heads share corners, weights and map; `kit.js` holds only their different shapes. Rebuild with `tools/models/heads.py` and `pack-heads.mjs`.
- Civilians' hair (`hairOn`) is lifted from the corners of the head itself, so it fits every head.

## The player's own gun

- `viewmodel.js` sets the define `CLOSE` on its copies of the material (not on Low). That adds oil, scratches, thin bluing, wood pores and dirt in the lines of the hands; other guns do not pay for it.
- `strap()` makes slings, `stamp()` strikes numbers into metal (weapons.js).

