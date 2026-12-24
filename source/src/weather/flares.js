// Parachute flares over the fight and gun flashes on the horizon. One flare at a time lights the ground: it takes over the
// sun light with its shadows (core/environment.js), so it costs nothing extra. The others only hang far away in the sky.
import * as THREE from 'three';
import { rng } from '../map/util.js';

const BURN = 34, CLIMB = 1.7, HIGH = 62, REACH = 70, POWER = 2.9, WHITE = 0xfbf0e2;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function createFlares(ctx, lamps) {
  const over = lamps.add(26), away = [lamps.add(60), lamps.add(60)], guns = Array.from({ length: 7 }, () => lamps.add(150, true)), hearths = [];
  const light = { position: new THREE.Vector3(), colour: WHITE, power: 0 }, from = new THREE.Vector3(), aim = new THREE.Vector3(), dir = new THREE.Vector3(), chest = new THREE.Vector3(), lit = new WeakMap();
  let R = rng(1), wait = 0, age = -1, on = false, plan = null, clock = 0, far = [], shots = [];

  const between = (a, b) => a + (b - a) * R();
  // Over the middle of the fighting: where the soldiers of both sides are.
  function middle(to) {
    let n = 0; to.set(0, 0, 0); for (const a of ctx.ai?.actors || []) if (a.alive) { to.add(a.position); n++; }
    if (n) to.multiplyScalar(1 / n); else if (ctx.player) to.copy(ctx.player.position);
    return to;
  }
  function launch() {
    middle(aim); const { min, max } = ctx.map?.bounds || { min: -90, max: 90 }, keep = (v) => Math.min(max - 5, Math.max(min + 5, v));
    aim.x = keep(aim.x + between(-24, 24)); aim.z = keep(aim.z + between(-24, 24)); aim.y = (ctx.map?.groundHeight?.(aim.x, aim.z) ?? 0) + HIGH;
    from.set(keep(aim.x + between(-30, 30)), aim.y - HIGH, keep(aim.z + between(-45, 45))); age = 0; ctx.fx?.play?.('flare', from);
  }

  return {
    get burning() { return on ? light : null; },
    launch,
    reset(night) {
      plan = night && night.flares !== false ? { every: [7, 18], ...night.flares } : null; R = rng(1939); wait = 7; age = -1; on = false; light.power = 0; clock = 0;
      far = away.map((lamp, i) => ({ lamp, age: -between(4, 20) - i * 14 })); shots = guns.map((lamp) => ({ lamp, left: 0, next: between(0, 6), peak: 0 }));
      hearths.forEach((h) => h.stop?.()); hearths.length = 0; for (const [x, z, size = 1] of night?.fires || []) { const h = ctx.fx?.emitter?.('fire', new THREE.Vector3(x, ctx.map?.groundHeight?.(x, z) ?? 0, z), { size }); if (h) hearths.push(h); }
      ctx.environment?.setFlare(null);
    },
    /** How brightly a place is lit, 0 to 1; shade counts. */
    on(p) {
      if (!on) return 0; let c = lit.get(p); if (!c) lit.set(p, c = { at: -1, value: 0 });
      if (clock - c.at < 0.4 && clock >= c.at) return c.value;
      dir.copy(light.position).sub(p); const d = dir.length(); chest.copy(p); chest.y += 1.2; dir.multiplyScalar(1 / d);
      const shade = ctx.map?.raycast?.(chest, dir, Math.min(40, d)) ? 0.25 : 1; c.at = clock;
      return (c.value = Math.min(1, (light.power / POWER) * 1.5 / (1 + (d / REACH) ** 2)) * shade);
    },
    update(dt, dark, playing) {
      clock += dt; const night = smooth(0.25, 0.6, dark);
      if (plan) {
        if (age < 0) { if (playing && night > 0 && (wait -= dt) <= 0) launch(); } else age += dt;
        const burn = age - CLIMB; on = age >= CLIMB && burn < BURN;
        if (age >= 0 && burn < 0) { const k = age / CLIMB; light.position.copy(from).lerp(aim, 1 - (1 - k) ** 2); over.position.copy(light.position); over.colour.setRGB(0.5, 0.36, 0.2); } // climbing
        else if (on) {
          const swing = 1 + burn * 0.01; light.position.set(aim.x + burn * 0.45 + Math.sin(burn * 1.25) * 1.6 * swing, aim.y - burn * 1.15, aim.z + burn * 0.2 + Math.cos(burn * 0.95) * 1.3 * swing);
          const flicker = 0.93 + 0.05 * Math.sin(burn * 23) + 0.04 * Math.sin(burn * 37 + 1); light.power = Math.max(0.5, POWER * night) * smooth(0, 0.7, burn) * smooth(BURN, BURN - 3.5, burn) * flicker;
          over.position.copy(light.position); over.colour.set(WHITE).multiplyScalar(light.power * 0.55);
        } else if (age >= 0) { age = -1; on = false; light.power = 0; wait = between(...plan.every); over.colour.setRGB(0, 0, 0); }
        ctx.environment?.setFlare(on ? light : null);
      }
      // Other parts of the front.
      for (const f of far) {
        f.age += dt; if (f.age < 0 || night <= 0) { f.lamp.colour.setRGB(0, 0, 0); continue; }
        if (!f.dir) { f.dir = R() * 6.283; f.high = between(38, 75); }
        f.lamp.position.set(Math.sin(f.dir) * 330 + f.age * 0.4, f.high - f.age * 0.8, Math.cos(f.dir) * 330); f.lamp.colour.set(WHITE).multiplyScalar(0.55 * night * smooth(0, 1, f.age) * smooth(30, 26, f.age)); if (f.age > 30) { f.age = -between(6, 26); f.dir = 0; }
      }
      for (const s of shots) {
        if ((s.next -= dt) <= 0) { s.next = between(0.25, 7); s.left = s.life = between(0.12, 0.3); s.peak = between(0.25, 0.9); const a = (plan?.guns ?? 3.1) + between(-1.1, 1.1); s.lamp.position.set(Math.sin(a) * 420, between(-6, 8), Math.cos(a) * 420); s.lamp.size = between(70, 170); }
        s.left = Math.max(0, s.left - dt); const k = s.life ? s.left / s.life : 0; s.lamp.colour.setRGB(1, 0.68, 0.38).multiplyScalar(plan ? s.peak * k * night * 0.5 : 0);
      }
    },
  };
}
