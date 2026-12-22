// The 3D shots: dawn and battle at Mokra, filmed in the game's own world with its own soldiers and tanks.
import { SHELLS, SHOTS, TANK_HIT } from './timeline.js';

const clamp = (x) => Math.min(1, Math.max(0, x)), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };

// Camera: [from, to, position A, position B, look A, look B, field of view]
const CUTS = [
  [-99, 9.4, [-34, 3.4, 66], [-27, 2.7, 60], [6, 4.4, 6], [10, 4.2, 4], 42],
  [9.4, 16.2, [-4.6, 1.0, 57.6], [-3.6, 1.35, 56.6], [-6, 2.6, 84], [-7, 2.4, 84], 34],
  [16.2, 20.6, [24.6, 2.1, 35.2], [20.4, 1.9, 35.6], [31, 1.0, 45], [30, 1.0, 46], 50],
  [20.6, 25.2, [-1.6, 0.9, 50], [-0.6, 1.3, 48.6], [-8, 1.9, 72], [-9, 1.8, 72], 40],
  [25.2, 33.6, [9.5, 2.1, 33.6], [13.2, 2.4, 34.2], [6, 1.1, 58], [3, 1.6, 60], 44],
  [133, 999, [3.2, 2.35, 32.6], [2.2, 2.1, 34.9], [-2.5, 1.9, 60], [-1.5, 2.0, 60], 46],
];
const POLES = [[17.4, 38.7], [19.6, 42.6], [22.2, 42.7], [25.1, 42.6], [28.1, 42.7], [30.6, 39.1], [7.6, 38.7], [11.4, 38.8]];
const GUNS = { poland: ['wz29', 'wz29', 'wz28', 'wz29', 'wz29', 'mors', 'wz29', 'wz28'], germany: ['kar98k', 'kar98k', 'mg34', 'kar98k', 'mp38', 'kar98k', 'kar98k', 'kar98k', 'mp38', 'kar98k'] };
const TANKS = [['panzer2', -4.6, 86, 1.9], ['panzer2', -19.5, 91, 2.0], ['sdkfz222', 5.6, 95, 2.1], ['panzer2', 20, 92, 1.7]];
const FOOT = [[-27, 88], [0.4, 87], [-14.4, 92], [-15.4, 86], [2.6, 91], [9.8, 88], [12.6, 91], [-24, 89], [15.4, 88], [-1.9, 94]];

export function createFilm(ctx) {
  const { THREE, scene, camera } = ctx;
  const up = new THREE.Vector3(0, 1, 0), a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3(), m = new THREE.Matrix4();
  const ground = (x, z) => ctx.map?.groundHeight?.(x, z) ?? 0;
  const road = (z) => (z > 80 ? -7 - (z - 80) * 0.15 : z > 62 ? -7 + (80 - z) * 0.385 : -0.07 + (62 - z) * 0.03);
  // The battlefield's burnt-out vehicles belong to the game, not to the first quiet minutes.
  const wrecks = (on) => ctx.map?.root?.children.forEach((o) => { if (o.userData.setDestroyed) o.visible = on; });
  let cast = null, saved = null, done = { shells: 0, shots: 0, hit: false }, fire = null, last = -1;

  function open() {
    const { sun } = ctx.environment;
    saved = { exposure: ctx.renderer.toneMappingExposure, sun: sun.color.clone(), sunI: sun.intensity, env: scene.environmentIntensity, bg: scene.backgroundIntensity, fog: scene.fog.color.clone(), density: scene.fog.density, fov: camera.fov };
    const group = new THREE.Group(); group.name = 'intro'; scene.add(group);
    const man = (side, i, x, z) => {
      const s = ctx.models.soldier(side, { weapon: GUNS[side][i], variant: i % 3 });
      s.object3D.position.set(x, ground(x, z), z); s.object3D.rotation.y = side === 'poland' ? Math.PI : 0;
      group.add(s.object3D); return s;
    };
    cast = {
      group, poland: POLES.map(([x, z], i) => man('poland', i, x, z)), germany: FOOT.map(([x, z], i) => man('germany', i, x, z)),
      tanks: TANKS.map(([id, x, z, v]) => { const o = ctx.models.vehicle(id); group.add(o); return { o, x, z, v }; }),
      watcher: man('poland', 0, 0.4, 37.2),
    };
    cast.poland.forEach((s, i) => { s.object3D.rotation.y = Math.PI + Math.atan2(POLES[i][0] + 4, 40) * 0.6; s.setAim(0.01, true); });
    done = { shells: 0, shots: 0, hit: false }; last = -1; fire = null;
  }
  function close() {
    if (!saved) return;
    const { sun } = ctx.environment;
    ctx.renderer.toneMappingExposure = saved.exposure; sun.color.copy(saved.sun); sun.intensity = saved.sunI;
    scene.environmentIntensity = saved.env; scene.backgroundIntensity = saved.bg; scene.fog.color.copy(saved.fog); scene.fog.density = saved.density;
    camera.fov = saved.fov; camera.updateProjectionMatrix(); camera.up.set(0, 1, 0);
    for (const s of [...cast.poland, ...cast.germany, cast.watcher]) s.dispose();
    for (const { o } of cast.tanks) o.userData.setDestroyed?.(false);
    cast.group.removeFromParent(); wrecks(true);
    ctx.models.reset?.(); ctx.fx?.visuals?.reset();
    saved = cast = null;
  }

  // Colder and darker than the game itself: the sun is only just coming up.
  function light(t) {
    const k = t > 100 ? 0.62 : ease((t - 2) / 26), { sun } = ctx.environment;
    sun.color.setRGB(1, 0.52 + 0.26 * k, 0.24 + 0.36 * k); sun.intensity = 2.1 + 1.0 * k;
    scene.environmentIntensity = 0.2 + 0.22 * k; scene.backgroundIntensity = 0.3 + 0.36 * k;
    scene.fog.color.setRGB(0.3 + 0.16 * k, 0.29 + 0.13 * k, 0.29 + 0.07 * k); scene.fog.density = 0.0105 - 0.0035 * k;
    ctx.renderer.toneMappingExposure = 0.92;
  }

  // Set a vehicle on the ground, tilted with it.
  function settle(o, x, z, len = 3.6, wide = 1.9) {
    const f = ground(x, z - len / 2), r = ground(x, z + len / 2), l = ground(x - wide / 2, z), q = ground(x + wide / 2, z);
    o.position.set(x, (f + r + l + q) / 4, z);
    a.set(0, (r - f) * 0.7, len).normalize(); b.set(wide, (q - l) * 0.4, 0).normalize(); n.crossVectors(a, b).normalize(); a.crossVectors(b, n);
    o.quaternion.setFromRotationMatrix(m.makeBasis(b, n, a));
  }

  function update(t, dt) {
    if (!cast) return;
    light(t); wrecks(false);
    const battle = t < 40;
    for (const s of cast.poland) s.object3D.visible = battle && t > 9.4;
    for (const s of cast.germany) s.object3D.visible = battle && t > 9.4;
    for (const { o } of cast.tanks) o.visible = battle && t > 9.4;
    cast.watcher.object3D.visible = !battle;
    if (battle && t > 8.5) {
      const go = Math.max(0, t - 9.4);
      cast.tanks.forEach(({ o, x, z, v }, i) => {
        const stopAt = i === 0 ? TANK_HIT - 9.4 : 99, d = Math.min(go, stopAt);
        const zz = z - d * v * 0.92; settle(o, i ? x : road(zz), zz);
        if (!i) o.rotateY(Math.atan2(road(zz) - road(zz - 2), 2));
        const turret = o.getObjectByName('turret'); if (turret) turret.rotation.y = Math.sin(t * 0.4 + i * 2) * 0.22;
      });
      cast.germany.forEach((s, i) => {
        const [x, z] = FOOT[i], v = 1.75 + (i % 3) * 0.16, zz = Math.max(57 + (i % 4) * 2.3, z - go * v), stop = zz > z - go * v;
        s.object3D.position.set(x + Math.sin(i * 7 + go * 0.13) * 0.8, ground(x, zz), zz);
        s.play(stop ? 'crouch' : 'run'); if (t > 19) s.setAim(0, true);
      });
      if (t > 17 && last <= 17) cast.poland.forEach((s, i) => { if (i % 3 === 2) s.play('idle'); });
    }
    if (battle) {
      while (done.shells < SHELLS.length && SHELLS[done.shells][0] <= t) {
        const [at, x, z] = SHELLS[done.shells++];
        if (t - at < 0.5) ctx.fx?.burst?.('explosion', new THREE.Vector3(x, ground(x, z), z));
      }
      while (done.shots < SHOTS.length && SHOTS[done.shots][0] <= t) {
        const [at, side, i] = SHOTS[done.shots++], s = cast[side][i];
        if (!s || t - at > 0.3) continue;
        s.play('fire'); s.object3D.updateMatrixWorld(true);
        const p = s.muzzle(new THREE.Vector3()), dir = new THREE.Vector3(Math.sin(i * 9) * 0.05, 0.004, side === 'poland' ? 1 : -1).normalize();
        ctx.fx?.burst?.('muzzle', p, dir);
        ctx.fx?.visuals?.tracer?.(p, p.clone().addScaledVector(dir, 60), { bright: i % 3 === 2 });
      }
      if (!done.hit && t >= TANK_HIT) {
        done.hit = true; const { o } = cast.tanks[0];
        if (t - TANK_HIT < 1) ctx.fx?.burst?.('explosion', o.position.clone().setY(o.position.y + 0.8));
        o.userData.setDestroyed?.(true); fire = [ctx.fx?.emitter?.('fire', o.position.clone().setY(o.position.y + 1.2), { size: 1.1 }), ctx.fx?.emitter?.('smoke', o.position.clone().setY(o.position.y + 1.4), { size: 1.3 })];
      }
    } else if (last < 40) { for (const f of fire || []) f?.stop(); ctx.fx?.visuals?.reset(); fire = null; }

    const cut = CUTS.find(([from, to]) => t >= from && t < to);
    if (cut) {
      const [from, to, p0, p1, l0, l1, fov] = cut, span = to > 900 ? 16 : to - Math.max(0, from), k = to > 900 ? ease((t - from) / span) : clamp((t - Math.max(0, from)) / span);
      camera.position.set(...p0).lerp(a.set(...p1), k);
      // Shells shake the ground.
      let shake = 0; if (battle) for (const [at, x, z] of SHELLS) if (t > at && t < at + 1) shake += (1 - (t - at)) ** 2 * 3.2 / (6 + Math.hypot(x - camera.position.x, z - camera.position.z));
      if (battle && t > TANK_HIT && t < TANK_HIT + 1) shake += (1 - (t - TANK_HIT)) ** 2 * 0.12;
      const drift = 0.012;
      b.set(...l0).lerp(n.set(...l1), k);
      b.x += Math.sin(t * 0.9) * drift * 8 + Math.sin(t * 71) * shake * 2; b.y += Math.sin(t * 1.3 + 1) * drift * 4 + Math.sin(t * 83 + 2) * shake * 2;
      camera.position.y = Math.max(camera.position.y, ground(camera.position.x, camera.position.z) + 0.5);
      camera.up.copy(up); camera.lookAt(b);
      const wide = camera.aspect < 1.5 ? 1.25 : 1;
      if (camera.fov !== fov * wide) { camera.fov = fov * wide; camera.updateProjectionMatrix(); }
    }
    ctx.models?.update?.(dt); ctx.fx?.update?.(dt); ctx.map?.update?.(dt);
    last = t;
  }
  return { open, close, update, get cast() { return cast; } };
}
