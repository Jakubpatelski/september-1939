# models: what other parts can rely on
Everything faces **-Z** (barrels, soldiers, vehicles). To face a direction d: `object3D.rotation.y = Math.atan2(-d.x, -d.z)`. Object3D.lookAt() would turn a model backwards.

## soldier(side, opts?) -> { object3D, play(name), ... }
- opts: `{weapon:'mp38', variant:0..5}` (0 plain, 1 rolled blanket, 2 leaves on the helmet, 3 cloth cap, 4 dirty, camouflage roll, 5 sergeant with field glasses). Default weapon kar98k / wz29. Origin is at the feet, height about 1.78 m.
- `play(name)`: idle, run, crouch and die are stances. `prone` is one too: flat on the belly, crawling when he moves; the origin is under the shoulders, the head about 0.2 m in front of it and the feet 1.2 m behind, and the body follows the slope. fire and reload are overlays that keep the stance, so crouch then fire stays crouched. Call fire once per shot.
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
- `kit.js`: draped uniforms, twenty heads and a hand as compact meshes, plus their pictures as data URLs, so the game stays one file. Heads come from Microsoft Rocketbox (MIT), hands from the MakeHuman base mesh (CC0), surfaces from Poly Haven (CC0).
- `pictures.js`: decodes them. Until then, or if decoding fails, surfaces stay plain.
- `handArm(side, s)`: one real arm for the first-person view (s = 1 right, -1 left), with a finer, painted hand. `userData.place(wrist, turn, elbow)` sets it, `userData.fingers.pose(a, b, k)` bends the fingers.
- Hands: `MESH.own` in kit.js is one left hand, stored half closed, with two joints per finger (made by tools/models/hands.py, thin-hands.mjs and pack-hands.mjs). The player sees all of it, soldiers have some of its corners, far soldiers the stiff hand_lo. Finger bones are 23 to 32 (left) and 33 to 42 (right).
- `grips.js`: where the hands lie on each gun and how the fingers bend. tools/models/grips.py works that out so that nothing goes into the gun: export the guns' corners, fit, paste the table. A gun whose shape changes near a hand needs a new fit.
- Soldiers are bound in the pose their uniform was draped in; kit is modelled with straight limbs and moved there (`TO_BIND` in soldier.js).
- Telling sides apart: Germans are blue-grey, Poles sandy khaki, and a blue arrow (`friend-mark`) floats over living AI men on the player's side. It hides behind walls and when the man dies.
- `civilian({ variant })`: 0 man in a flat cap, 1 woman in a headscarf, 2 old man, 3 woman with her hair up. 4 to 7 are the same kinds in other clothes; asked for 0 to 3, every second round of four gets those by itself. Same handle as a soldier without a gun, plus `hands('down' | 'chest' | 'head' | 'up')`. Clothes are in `CIVIL` in soldier.js.
- `flinch(x, z, k)`: a hit from which he recovers, pushing him along (x, z) in the world. Called by ai/soldier.js.

## Soldiers far away
- Beyond LOW_DETAIL a soldier is one simple mesh. Its head is the light one of the same man, its hand is hand_lo.

## Heads and skin
- Twenty heads from the Microsoft Rocketbox avatars (MIT; the licence text is packed into the html by tools/build.mjs and must stay there). 0 to 11 are soldiers, even ones Poles, odd ones Germans (`headOf(side, variant)`); 12 is an old man with a grey beard, 13 to 15 women, 16 to 19 more men. The later battles have their own mix (`HEADS`, by look: add a line for a new look). Civilians choose theirs with `who` in `CIVIL`.
- Each head has its own shape, map and weights in `MESH.people` (kit.js), about 3,000 triangles, and a light one of about 800 that keeps some of its corners. Eyes and the inside of the mouth are part of it.
- The pictures share one sheet of 4 columns and 5 rows, 1024 pixels each (`PIC.faces`), with a relief of half that size. On Low the sheet is halved (`faceDetail`). Hair and beards are in the picture. On top of it, `strands()` in soldier.js grows loose hairs and eyelashes, one slim triangle each, in the colour the picture has at the root. The roots come from people.py (`HAIR` and `BEARD`: length in mm per man; `EYES`: eye colours). They lie at the end of the index and are drawn only within 7 m (`nearKit.bald` leaves them out); shadows and the far version never have them.
- `helmetRoom`, `capRoom` and `scarfRoom` press the hair flat under what he wears: change them with the helmet or cap.
- To rebuild: tools/models/get-people.sh, people.py (who, expression, skin colour), pack-people.mjs.
- Cloth and skin have no metal, so `surf.y` holds their dirt there (0 clean to 1), set by `soil()`.

## Falling, feet and shadows
- `ragdoll.js`: a man who dies within 85 m falls freely, pushed by the bullet or blast (`actor:killed`, `grenade:exploded`) and stopped by ground and walls. Further off, and after `lie()`, the drawn poses are used. `fallen` on the soldier is the fall, or null.
- Feet follow the ground and step when he turns on the spot, within 32 m.
- `coarser(geometry, ...sizes)` in geo.js adds simpler versions behind the full one in the same geometry. Guns and bodies use them for shadows. The draw range is set just before and put back just after each draw.
- A soldier is two drawings up close (body, gun) and one beyond 26 m: `farBody` joins the light body and the gun, which then counts as an extra bone. `droppedWeapon(id)` is a gun on the ground in one drawing, without a shadow.
- Cloth: folds come from the draped picture, creases at elbows, knees, belt and boots, the nap of the wool and the dirt from the shader (material.js). Wool and canvas hardly shine.

## Faces

- `face.js` moves a face: `model.face.shout(seconds)` opens the mouth, `model.face.hurt()` runs by itself on `actor:damaged`. Blinking, looking around and heavy breathing need no call. Only the close version has these bones (`FACE` in soldier.js, after the gun's bone).

## The player's own gun

- `viewmodel.js` sets the define `CLOSE` on its copies of the material (not on Low). That adds oil, scratches, thin bluing, wood pores and dirt in the lines of the hands; other guns do not pay for it.
- `strap()` makes slings, `stamp()` strikes numbers into metal (weapons.js).
- Every gun is built twice in weapons.js: `ownGun(id)` with all details for the player (10,000 to 22,000 triangles), `weaponData(id)` plainer for soldiers and guns on the ground (2,000 to 6,600). Put small details behind `if (fine)` and round shapes through `sg(n)`.
- `milled(outline, width)` is a machined part from its side view, `bar(section, z0, z1)` one from its cross-section, `jacket()` a barrel jacket with real holes, `slot()` a dark cut. They keep sharp edges sharp and round off the corners that catch light.
- Surface kinds take a fraction: +.25 checkered or knurled, -.25 grain running upwards, +.4 both. Only `CLOSE` draws the checkering. Steel has metalness .88, bare steel .98.
- Detail in the shader fades out when it gets finer than a pixel (`FINER`), otherwise edges and scratches sparkle.
