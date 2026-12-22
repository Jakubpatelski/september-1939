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
