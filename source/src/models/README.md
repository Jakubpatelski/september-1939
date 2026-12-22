# models: what other parts can rely on
Everything faces **-Z** (barrels, soldiers, vehicles). To face a direction d: `object3D.rotation.y = Math.atan2(-d.x, -d.z)`. Object3D.lookAt() would turn a model backwards.

## soldier(side, opts?) -> { object3D, play(name), ... }
- opts: `{weapon:'mp38', variant:0..2}`. Default weapon kar98k / wz29. Origin is at the feet, height about 1.78 m.
- `play(name)`: idle, run, crouch and die are stances. fire and reload are overlays that keep the stance, so crouch then fire stays crouched. Call fire once per shot.
- models.update(dt) animates every soldier. Legs follow the real movement of object3D, including backwards, sideways and crouch-walking.
- If `object3D.userData.actor` is set, the soldier carries `actor.weaponId` and tilts his gun towards `actor.target.position` by himself.
- Extras: `setWeapon(id)`, `setAim(pitchRadians, on?)`, `muzzle(outVector3)` world position, `weaponId`, `dispose()`. play('idle') after die stands the soldier up again.
- Head centre is about 1.65 m standing, 1.2 m crouching.

## weapon(id) -> Object3D
Origin is the right-hand grip. Fresh objects per call, geometry shared. Children: `muzzle`, `sight` (rear notch, level with the front sight tip), `grip`, `foregrip`, `eject`, and moving parts `bolt` and `magazine` where the gun has them. The shared material may be cloned.

`kar98k_scope` and `wz29_scope` are the rifles with a telescopic sight and a turned-down bolt handle. Their `sight` is at the rear lens, on the tube's centre line.

## viewmodel(side, id) -> Object3D
Optional first-person weapon with sleeves and hands already on it. Children `weapon`, `armL`, `armR`.

## vehicle(id) -> Object3D
Origin on the ground at the centre. Named children `turret` (rotate .y), `gun` (inside turret, rotate .x), `muzzle` (inside gun). tks has no turret, only `gun`.
`userData.size` {x,y,z} for colliders, `userData.setDestroyed(bool)`. Wheels and tracks roll by themselves when the vehicle moves.
