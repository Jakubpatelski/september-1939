# Weapons part: extras beyond CONTRACT.md

- `playerState`: also name, slot, magSize, reloadProgress, aimProgress, aimFov, spread (radians, half-angle), grenades, grenadeId, cooking 0-1, prompt.
- `KITS[side]`, `setKit(id)` (rifleman, assault, support), `refill()` (full ammo and grenades).
- `fire(shooter, id, origin, dir)`: one bullet exactly along dir. No spread, pacing or ammo for AI. Passes through the shooter's own side.
- `throwAt(shooter, grenadeId, origin, target)`, `liveGrenades` [{position, timeLeft, radius, shooter}].
- `explode(position, {radius, damage, shooter, weaponId})`: any blast, such as a tank shell. Walls block it.
- Actors may set `weaponId` (dropped on death), `hitBox` (world Box3) and `armored` (only explosions hurt it).
- `takeDamage(amount, {from, point, headshot, weaponId, explosion})`. Damage to the player is scaled by difficulty in core, not here.
- Extra events: weapon:bolt, weapon:reload `stage` (start, magout, magin, round, done), weapon:whiz, weapon:pickup, weapon:ammo,
  grenade:pin, grenade:throw, grenade:bounce. weapon:fired has `muzzle` and `end`; weapon:hit has `shooter, weaponId, headshot, killed, distance`.
- Model children used if present: muzzle, sight, grip, foregrip, magazine, bolt. Missing ones are estimated from `geo` in defs.js.
- Tuning lives in defs.js.
- Snipers: ids `kar98k_scope` and `wz29_scope`, kit `sniper`. `playerState.scoped` is true while the scope picture shows (drawn in viewmodel.js).
- Aim help (`ctx.settings.aimHelp !== false`): near misses bend onto a visible enemy, and `playerState.lookScale` slows turning on target; core applies it.
- Hit shapes follow the soldier's skeleton; the upright cylinder is only used for actors without bones.
- Recoil settles back to the aim point between shots, minus whatever the player already pulled down.
- Pickups (pickups.js): each dead soldier leaves his gun (white marker, E takes it) and an ammo pouch (gold marker, taken by walking over it, fits any gun, sometimes holds a grenade).
  `playerState.pickup` is {key, id, name, rounds} or null. Events: weapon:ammo {weaponId, rounds, grenades}, weapon:pickup {weaponId}.
- Rifle butt (`melee` action, key V): `weapon:melee` {shooter} when it starts, `weapon:hit` with `melee: true` and weaponId 'melee' when it lands. Numbers in `MELEE` in player.js.
- Aim snap: zooming in close beside an enemy turns the sights onto him (`SNAP` in player.js). Off with aim help, never with a telescopic sight; turning away stops it.
- `takeDamage` info has `at` for explosions: where it went off. `actor:killed` carries `weaponId`.
- The bolt or slide runs back and forth with every shot (`cycle` in viewmodel.js), a pistol stays open after its last round, and the Luger has a part `toggle` that buckles upwards. A magazine leaves along `magDir`; its third number is backwards.
