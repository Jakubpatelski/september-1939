// Hit tests, bullet damage and explosions, shared by the player and the AI.
import { DEFS } from './defs.js';

const MAX_RANGE = 400;
const HEAD_R = 0.15, BODY_R = 0.27;

export function createBallistics(ctx) {
  const { THREE } = ctx;
  const v = new THREE.Vector3(), w = new THREE.Vector3(), ray = new THREE.Ray();
  const UP = new THREE.Vector3(0, 1, 0);

  function targets() {
    const list = (ctx.ai?.actors || []).concat(ctx.bystanders || []); // bystanders: civilians, and tanks in scripted scenes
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
    const mid = oa.copy(a.position).sub(origin); mid.y += 0.9;
    const along = mid.dot(dir);
    if (mid.lengthSq() - along * along > 2 * 2) return null; // nowhere near him
    const parts = bodyParts(a);
    if (parts) {
      let best = null;
      for (const c of parts) {
        const t = hitCapsule(origin, dir, c.a, c.b, c.r);
        if (t >= 0 && (!best || t < best.t)) best = { t, zone: c.zone };
      }
      return best;
    }
    const p = a.position;
    if (a.prone) { // no skeleton (the player): head at the eyes, body and legs stretched out behind
      const x = Math.sin(a.yaw || 0), z = Math.cos(a.yaw || 0), ground = (gx, gz) => ctx.map?.groundHeight?.(gx, gz) ?? p.y, flat = Math.abs(ground(p.x, p.z) - p.y) > 0.12; // on a floor
      const at = (o, back, up) => { o.set(p.x + x * back, 0, p.z + z * back); o.y = p.y + up + (flat ? 0 : Math.max(-0.7, Math.min(0.7, ground(o.x, o.z) - p.y))); return o; };
      let best = null;
      for (const [f, fy, t, ty, r, zone] of LYING) {
        const d = hitCapsule(origin, dir, at(la, f, fy), f === t ? la : at(lb, t, ty), r);
        if (d >= 0 && (!best || d < best.t)) best = { t: d, zone };
      }
      return best;
    }
    const headY = p.y + (a.crouching ? 1.2 : 1.65);
    const th = hitSphere(origin, dir, p.x, headY, p.z, HEAD_R);
    const tb = hitBody(origin, dir, p, BODY_R, headY - p.y - 0.13);
    if (th < 0 && tb < 0) return null;
    if (th >= 0 && (tb < 0 || th <= tb)) return { t: th, zone: 'head' };
    const y = origin.y + dir.y * tb - p.y;
    return { t: tb, zone: y < (a.crouching ? 0.35 : 0.8) ? 'legs' : 'body' };
  }

  // Hit shapes that follow the drawn skeleton, so leaning, running and crouching men are hit where they are seen.
  // The torso is a little generous on purpose. [from bone, to bone, radius, zone]
  const LIMBS = [['neck', 'hips', 0.22, 'body'], ['thL', 'shL', 0.12, 'legs'], ['shL', 'ftL', 0.1, 'legs'], ['thR', 'shR', 0.12, 'legs'], ['shR', 'ftR', 0.1, 'legs'],
    ['uaL', 'faL', 0.08, 'body'], ['faL', 'haL', 0.08, 'body'], ['uaR', 'faR', 0.08, 'body'], ['faR', 'haR', 0.08, 'body']];
  const LYING = [[0, 0.4, 0, 0.4, HEAD_R, 'head'], [0.2, 0.26, 0.75, 0.16, 0.2, 'body'], [0.8, 0.14, 1.6, 0.1, 0.13, 'legs']], la = new THREE.Vector3(), lb = new THREE.Vector3(); // [back, up, back, up, radius, zone]
  const rigs = new WeakMap();
  function bodyParts(a) {
    if (!a.object3D) return null;
    let rig = rigs.get(a);
    if (rig === undefined) {
      const bones = {}, names = new Set(['head', ...LIMBS.flatMap((l) => l.slice(0, 2))]);
      a.object3D.traverse((o) => { if (o.isBone && names.has(o.name)) bones[o.name] = o; });
      if (Object.keys(bones).length < names.size) rig = null;
      else {
        const at = {}; for (const n of names) at[n] = new THREE.Vector3();
        const top = new THREE.Vector3();
        rig = { bones, at, top, parts: [{ a: top, b: top, r: HEAD_R, zone: 'head' }, ...LIMBS.map(([f, t, r, zone]) => ({ a: at[f], b: at[t], r, zone }))] };
      }
      rigs.set(a, rig);
    }
    if (!rig) return null;
    // Bones are only placed when a frame is drawn, so bring them up to date, then add any step taken since.
    a.object3D.updateMatrixWorld(true);
    v.copy(a.position).sub(w.setFromMatrixPosition(a.object3D.matrixWorld));
    for (const n in rig.at) rig.at[n].setFromMatrixPosition(rig.bones[n].matrixWorld).add(v);
    rig.top.set(0, 0.11, -0.01).applyMatrix4(rig.bones.head.matrixWorld).add(v);
    return rig.parts;
  }

  const ba = new THREE.Vector3(), oa = new THREE.Vector3();
  function hitCapsule(o, d, a, b, r) {
    if (a === b) return hitSphere(o, d, a.x, a.y, a.z, r);
    ba.copy(b).sub(a); oa.copy(o).sub(a);
    const baba = ba.dot(ba), bard = ba.dot(d), baoa = ba.dot(oa), rdoa = d.dot(oa), oaoa = oa.dot(oa);
    const A = baba - bard * bard, B = baba * rdoa - baoa * bard, C = baba * oaoa - baoa * baoa - r * r * baba, h = B * B - A * C;
    if (h < 0) return -1;
    if (A > 1e-9) {
      const t = (-B - Math.sqrt(h)) / A, y = baoa + t * bard;
      if (y > 0 && y < baba) return t >= 0 ? t : -1;
      const e = y <= 0 ? a : b;
      return hitSphere(o, d, e.x, e.y, e.z, r);
    }
    const t0 = hitSphere(o, d, a.x, a.y, a.z, r), t1 = hitSphere(o, d, b.x, b.y, b.z, r);
    return t0 < 0 ? t1 : t1 < 0 ? t0 : Math.min(t0, t1);
  }

  // The enemy closest to a line of sight, for aim help. miss = metres from the line to the edge of the body, 0 when on it.
  function nearest(side, origin, dir, maxDist, reach) {
    let best = null;
    for (const a of targets()) {
      if (!a.alive || a.side === side || a.side === 'civilian' || a.armored || a === ctx.player) continue;
      const mid = oa.copy(a.position).sub(origin); mid.y += a.prone ? 0.25 : a.crouching ? 0.7 : 1.1;
      const along = mid.dot(dir);
      if (along < 3 || along > maxDist || mid.addScaledVector(dir, -along).length() > 1.3 + reach(along)) continue;
      const parts = bodyParts(a); if (!parts) continue;
      for (const c of parts) {
        if (c.zone === 'legs') continue;
        // closest point of the bone to the line
        const seg = new THREE.Vector3().copy(c.b).sub(c.a), rel = new THREE.Vector3().copy(c.a).sub(origin);
        const sd = seg.dot(dir), ss = seg.lengthSq(), den = ss - sd * sd;
        const k = den > 1e-6 ? Math.min(1, Math.max(0, (rel.dot(dir) * sd - rel.dot(seg)) / den)) : 0;
        const point = rel.add(origin).addScaledVector(seg, k);
        const t = v.copy(point).sub(origin).dot(dir);
        const off = v.addScaledVector(dir, -t).length(), miss = Math.max(0, off - c.r);
        if (miss <= reach(t) && (!best || miss < best.miss)) best = { actor: a, point, miss, distance: t, zone: c.zone };
      }
    }
    return best && clear(origin, best.point) ? best : null;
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
      if (a.side === 'civilian' && shooter?.position && a.position.distanceToSquared(shooter.position) < 1.4) continue; // shoulder to shoulder: he fires past them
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
        : a.position.clone().setY(a.position.y + (a.prone ? 0.25 : a.crouching ? 0.6 : 1.1));
      const dist = a.hitBox ? a.hitBox.distanceToPoint(from) : chest.distanceTo(from);
      if (dist > radius) continue;
      if (!a.hitBox && !clear(from, chest) && !clear(from, chest.clone().setY(a.position.y + (a.prone ? 0.45 : a.crouching ? 1.05 : 1.6)))) continue;
      const k = 1 - Math.max(0, dist - radius * 0.3) / (radius * 0.7);
      const scale = a.armored ? 0.35 : 1;
      a.takeDamage?.(damage * k * scale, { from: shooter, at: from, point: chest, headshot: false, weaponId, explosion: true });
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

  return { shoot, explode, wall, nearest };
}
