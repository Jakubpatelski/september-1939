// Hit tests, bullet damage and explosions, shared by the player and the AI.
import { DEFS } from './defs.js';

const MAX_RANGE = 400;
const HEAD_R = 0.15, BODY_R = 0.27;

export function createBallistics(ctx) {
  const { THREE } = ctx;
  const v = new THREE.Vector3(), w = new THREE.Vector3(), ray = new THREE.Ray();
  const UP = new THREE.Vector3(0, 1, 0);

  function targets() {
    const list = ctx.ai?.actors ? ctx.ai.actors.slice() : [];
    if (ctx.player && !list.includes(ctx.player)) list.push(ctx.player);
    return list;
  }

  function wall(origin, dir, maxDist) {
    if (ctx.map?.raycast) return ctx.map.raycast(origin, dir, maxDist) || null;
    if (dir.y >= -1e-6) return null;
    const t = -origin.y / dir.y;
    if (t < 0 || t > maxDist) return null;
    return { point: origin.clone().addScaledVector(dir, t), normal: UP.clone(), distance: t, material: 'dirt' };
  }

  // Distance along the ray to a sphere, or -1.
  function hitSphere(o, d, cx, cy, cz, r) {
    const x = o.x - cx, y = o.y - cy, z = o.z - cz;
    const b = x * d.x + y * d.y + z * d.z, c = x * x + y * y + z * z - r * r;
    const h = b * b - c;
    if (h < 0) return -1;
    const t = -b - Math.sqrt(h);
    return t >= 0 ? t : -1;
  }

  // Upright cylinder with flat ends, or -1.
  function hitBody(o, d, p, r, top) {
    const x = o.x - p.x, z = o.z - p.z;
    const a = d.x * d.x + d.z * d.z;
    let t0 = 0, t1 = Infinity;
    if (a > 1e-9) {
      const b = x * d.x + z * d.z, c = x * x + z * z - r * r, h = b * b - a * c;
      if (h < 0) return -1;
      const s = Math.sqrt(h);
      t0 = (-b - s) / a; t1 = (-b + s) / a;
    } else if (x * x + z * z > r * r) return -1;
    if (Math.abs(d.y) > 1e-9) {
      const ya = (p.y - o.y) / d.y, yb = (p.y + top - o.y) / d.y;
      t0 = Math.max(t0, Math.min(ya, yb)); t1 = Math.min(t1, Math.max(ya, yb));
    } else if (o.y < p.y || o.y > p.y + top) return -1;
    return t0 <= t1 && t0 >= 0 ? t0 : -1;
  }

  function hitActor(a, origin, dir) {
    if (a.hitBox) {
      ray.origin.copy(origin); ray.direction.copy(dir);
      const p = ray.intersectBox(a.hitBox, v);
      return p ? { t: p.distanceTo(origin), zone: 'body' } : null;
    }
    const p = a.position, headY = p.y + (a.crouching ? 1.2 : 1.65);
    const th = hitSphere(origin, dir, p.x, headY, p.z, HEAD_R);
    const tb = hitBody(origin, dir, p, BODY_R, headY - p.y - 0.13);
    if (th < 0 && tb < 0) return null;
    if (th >= 0 && (tb < 0 || th <= tb)) return { t: th, zone: 'head' };
    const y = origin.y + dir.y * tb - p.y;
    return { t: tb, zone: y < (a.crouching ? 0.35 : 0.8) ? 'legs' : 'body' };
  }

  function falloff(def, dist) {
    const [near, far] = def.range;
    const k = Math.min(1, Math.max(0, (dist - near) / (far - near)));
    return def.damage + (def.minDamage - def.damage) * k;
  }

  // Fires one bullet exactly along dir. Returns what it hit, or null.
  function shoot(shooter, weaponId, origin, dir, muzzle) {
    const def = DEFS[weaponId];
    dir = dir.clone().normalize();
    origin = origin.clone();
    const blocked = wall(origin, dir, MAX_RANGE);
    let dist = blocked ? blocked.distance : MAX_RANGE, hit = null, target = null;
    for (const a of targets()) {
      if (!a.alive || a === shooter || (shooter && a.side === shooter.side)) continue;
      const h = hitActor(a, origin, dir);
      if (h && h.t < dist) { dist = h.t; hit = h; target = a; }
    }
    const end = origin.clone().addScaledVector(dir, dist);
    ctx.events.emit('weapon:fired', { shooter, weaponId, origin, dir, muzzle: muzzle || origin, end });

    const pl = ctx.player;
    if (pl?.alive && shooter && shooter.side !== pl.side && target !== pl) {
      v.copy(pl.eye || w.copy(pl.position).setY(pl.position.y + 1.65)).sub(origin);
      const along = v.dot(dir);
      if (along > 2 && along < dist + 1) {
        const near = origin.clone().addScaledVector(dir, along);
        if (v.lengthSq() - along * along < 1.7 * 1.7) ctx.events.emit('weapon:whiz', { position: near, shooter });
      }
    }

    if (target) {
      const headshot = hit.zone === 'head';
      const normal = dir.clone().negate();
      let killed = false;
      if (!target.armored) {
        let dmg = falloff(def, dist);
        if (headshot) dmg *= def.headMult; else if (hit.zone === 'legs') dmg *= def.legMult;
        target.takeDamage?.(dmg, { from: shooter, point: end, headshot, weaponId });
        killed = !target.alive;
      }
      const e = { point: end, normal, material: target.armored ? 'metal' : 'flesh', target, shooter, weaponId, headshot, killed, distance: dist };
      ctx.events.emit('weapon:hit', e);
      return e;
    }
    if (!blocked) return null;
    const e = { point: end, normal: blocked.normal, material: blocked.material, target: null, shooter, weaponId, headshot: false, killed: false, distance: dist };
    ctx.events.emit('weapon:hit', e);
    return e;
  }

  function clear(from, to) {
    const d = to.clone().sub(from), len = d.length();
    if (len < 0.3) return true;
    const h = wall(from, d.divideScalar(len), len);
    return !h || h.distance > len - 0.25;
  }

  // Blast with line of sight. Hurts everyone but the thrower's friends; the thrower can hurt themself.
  function explode(position, { radius = 8, damage = 150, shooter = null, weaponId = null } = {}) {
    const from = position.clone(); from.y += 0.25;
    ctx.events.emit('grenade:exploded', { position: position.clone(), radius, shooter, weaponId });
    for (const a of targets()) {
      if (!a.alive || (shooter && a !== shooter && a.side === shooter.side)) continue;
      const chest = a.hitBox ? a.hitBox.getCenter(new THREE.Vector3())
        : a.position.clone().setY(a.position.y + (a.crouching ? 0.6 : 1.1));
      const dist = a.hitBox ? a.hitBox.distanceToPoint(from) : chest.distanceTo(from);
      if (dist > radius) continue;
      if (!a.hitBox && !clear(from, chest) && !clear(from, chest.clone().setY(a.position.y + (a.crouching ? 1.05 : 1.6)))) continue;
      const k = 1 - Math.max(0, dist - radius * 0.3) / (radius * 0.7);
      const scale = a.armored ? 0.35 : 1;
      a.takeDamage?.(damage * k * scale, { from: shooter, point: chest, headshot: false, weaponId, explosion: true });
      if (shooter === ctx.player && a !== shooter) {
        ctx.events.emit('weapon:hit', { point: chest, normal: UP.clone(), material: a.armored ? 'metal' : 'flesh', target: a, shooter, weaponId, headshot: false, killed: !a.alive, distance: dist, explosion: true });
      }
    }
    const pl = ctx.player;
    if (pl?.alive) {
      const d = pl.position.distanceTo(position);
      if (d < radius * 3) pl.shake?.(Math.min(1, 1.1 * (1 - d / (radius * 3))));
    }
  }

  return { shoot, explode, wall };
}
