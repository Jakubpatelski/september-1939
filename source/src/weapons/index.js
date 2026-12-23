// Weapons part. See the contract for the shared API; the extras are listed in README.md here.
import { DEFS, KITS } from './defs.js';
import { createBallistics } from './ballistics.js';
import { createGrenades } from './grenades.js';
import { createViewModel } from './viewmodel.js';
import { createPlayerWeapons } from './player.js';
import { createPickups } from './pickups.js';
import { createPlaceholders } from './placeholder.js';

export { DEFS, KITS };

export function create(ctx) {
  const placeholder = createPlaceholders(ctx);
  const makeModel = (id) => {
    try { const m = ctx.models?.weapon?.(id); if (m) return m; } catch (e) { console.warn(`weapons: model ${id} failed, using a placeholder`, e); }
    return placeholder(id);
  };
  const ballistics = createBallistics(ctx);
  const grenades = createGrenades(ctx, ballistics, makeModel);
  const view = createViewModel(ctx, makeModel);
  const pickups = createPickups(ctx, ballistics, makeModel);
  const player = createPlayerWeapons(ctx, ballistics, grenades, view, pickups);

  ctx.events.on('actor:killed', ({ actor } = {}) => {
    if (actor && actor !== ctx.player && !actor.armored && actor.side !== 'civilian') pickups.fromBody(actor);
  });
  ctx.events.on('player:respawn', () => player.setup());

  return {
    DEFS, KITS,
    playerState: player.state,
    liveGrenades: grenades.live,
    loadout(side, kit = player.kit) { return [...(KITS[side].find((k) => k.id === kit) || KITS[side][0]).weapons]; },
    setKit: player.setKit,
    refill: player.refill,
    fire(shooter, weaponId, origin, dir) {
      const def = DEFS[weaponId];
      if (!def) return null;
      if (def.kind === 'grenade') { grenades.launch(shooter, weaponId, origin, dir.clone().normalize().multiplyScalar(def.throwSpeed)); return null; }
      return ballistics.shoot(shooter, weaponId, origin, dir);
    },
    throwAt(shooter, grenadeId, origin, target) {
      return grenades.launch(shooter, grenadeId, origin, grenades.aimAt(grenadeId, origin, target));
    },
    explode: ballistics.explode,
    update(dt) { grenades.update(dt); player.update(dt); pickups.update(dt); },
    reset() { grenades.clear(); pickups.clear(); player.setup(); },
  };
}
