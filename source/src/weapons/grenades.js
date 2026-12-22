// Grenades in flight: bounce, roll, fuse, bang.
import { DEFS } from './defs.js';

const G = 9.81;

export function createGrenades(ctx, ballistics, makeModel) {
  const { THREE } = ctx;
  const live = [];
  const step = new THREE.Vector3(), dir = new THREE.Vector3(), axis = new THREE.Vector3();

  function launch(shooter, id, origin, velocity, timeLeft) {
    const def = DEFS[id];
    const mesh = makeModel(id);
    mesh.position.copy(origin);
    ctx.scene.add(mesh);
    axis.set(-velocity.z, 0, velocity.x);
    if (axis.lengthSq() < 1e-6) axis.set(1, 0, 0);
    const g = {
      id, shooter, mesh, position: mesh.position, velocity: velocity.clone(),
      timeLeft: timeLeft ?? def.fuse, radius: def.radius, spin: def.spin, axis: axis.clone().normalize().negate(), resting: false,
    };
    live.push(g);
    ctx.events.emit('grenade:throw', { shooter, weaponId: id });
    return g;
  }

  // Velocity that lands on target, limited to what an arm can do.
  function aimAt(id, origin, target) {
    const d = target.clone().sub(origin);
    const t = Math.min(2.2, Math.max(0.7, Math.hypot(d.x, d.z) / 12));
    const v = d.divideScalar(t); v.y += (G * t) / 2;
    return v.clampLength(0, DEFS[id].throwSpeed * 1.2);
  }

  function bounce(g, normal) {
    const speed = g.velocity.length();
    const vn = g.velocity.dot(normal);
    if (vn < 0) {
      g.velocity.addScaledVector(normal, -vn * (1 + DEFS[g.id].bounce));
      const n2 = g.velocity.dot(normal);
      g.velocity.addScaledVector(normal, -n2).multiplyScalar(0.62).addScaledVector(normal, n2);
    }
    g.spin *= 0.55;
    if (speed > 1.5) ctx.events.emit('grenade:bounce', { position: g.position.clone(), speed });
    if (normal.y > 0.6 && g.velocity.length() < 0.7) { g.resting = true; g.velocity.set(0, 0, 0); }
  }

  function update(dt) {
    for (let i = live.length - 1; i >= 0; i--) {
      const g = live[i];
      g.timeLeft -= dt;
      if (!g.resting) {
        g.velocity.y -= G * dt;
        step.copy(g.velocity).multiplyScalar(dt);
        const len = step.length();
        if (len > 1e-6) {
          dir.copy(step).divideScalar(len);
          const h = ballistics.wall(g.position, dir, len + 0.05);
          if (h) {
            g.position.copy(h.point).addScaledVector(h.normal, 0.05);
            bounce(g, h.normal);
          } else g.position.add(step);
        }
        const floor = (ctx.map?.groundHeight?.(g.position.x, g.position.z) ?? 0) + 0.04;
        if (g.position.y < floor) { g.position.y = floor; bounce(g, THREE.Object3D.DEFAULT_UP); }
        g.mesh.rotateOnWorldAxis(g.axis, g.spin * dt);
      }
      if (g.timeLeft <= 0) {
        live.splice(i, 1);
        ctx.scene.remove(g.mesh);
        const d = DEFS[g.id];
        ballistics.explode(g.position, { radius: d.radius, damage: d.damage, shooter: g.shooter, weaponId: g.id });
      }
    }
  }

  function clear() { for (const g of live) ctx.scene.remove(g.mesh); live.length = 0; }
  return { live, launch, aimAt, update, clear };
}
