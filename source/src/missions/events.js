// Scripted scenes for a battle: naval gunfire, dive bombers and the burning train.
// They need ctx.map.scene (see layouts/westerplatte.js); without it they do nothing.
const rand = (a, b) => a + Math.random() * (b - a);

export function createEvents(ctx) {
  const { THREE } = ctx;
  let queue = [], live = [], front = null, planes = null, wagons = null, cleanup = [];

  // A place for a shell or bomb: near the front, away from the player and from the player's own side.
  function target(spread) {
    const p = ctx.player, friends = (ctx.ai?.actors || []).filter((a) => a.alive && a.side === ctx.side);
    let best = null, most = -1;
    for (let i = 0; i < 10; i++) {
      const x = rand(-spread, spread), z = front.position.z + rand(-26, 34);
      let gap = p?.position ? Math.hypot(p.position.x - x, p.position.z - z) - 4 : 50;
      for (const a of friends) gap = Math.min(gap, Math.hypot(a.position.x - x, a.position.z - z));
      if (gap > most) { most = gap; best = [x, z]; }
      if (gap > 8 && i > 1) break;
    }
    const from = new THREE.Vector3(best[0], 45, best[1]);
    return ctx.map.raycast?.(from, new THREE.Vector3(0, -1, 0), 80)?.point || from.setY(ctx.map.groundHeight(...best));
  }
  const blast = (at, radius, damage) => ctx.weapons?.explode?.(at, { radius, damage });

  const KINDS = {
    guns({ seconds = 12, rate = 1 }) {
      let left = seconds, wait = 0, turn = 0; const shells = [];
      return (dt) => {
        left -= dt; wait -= dt;
        if (left > 0 && wait <= 0) {
          wait = rand(1.5, 2.6) / rate;
          const g = new THREE.Vector3(...ctx.map.scene.guns[turn++ % 2]);
          for (let i = 0; i < 2; i++) ctx.fx?.visuals?.muzzle?.(g.clone().add(new THREE.Vector3(13, 0, i * 2.4 - 1.2)), new THREE.Vector3(1, 0.05, 0), { size: 11 });
          ctx.fx?.burst?.('smoke', g.clone().add(new THREE.Vector3(16, 0, 0)));
          ctx.fx?.play?.('cannon', g);
          for (let i = 0; i < 2; i++) shells.push({ in: 0.7 + i * 0.35 + Math.random() * 0.3, at: target(58) });
        }
        for (let i = shells.length - 1; i >= 0; i--) if ((shells[i].in -= dt) <= 0) blast(shells.splice(i, 1)[0].at, 7, 80);
        return left > 0 || shells.length > 0;
      };
    },

    bombers({ seconds = 15 }) {
      planes ||= [0, 1, 2].map(() => stuka(THREE));
      const runs = [0, 1, 2, 3, 4, 5].map((i) => ({ start: (i * (seconds - 8)) / 5, at: target(46), plane: planes[i % 3], x: rand(-25, 25), hit: false, sound: null }));
      let t = 0; const a = new THREE.Vector3(), b = new THREE.Vector3();
      // Down from the east at about 60 degrees, pulling out low over the depot.
      const place = (r, k, out) => {
        const u = k - 0.55, dive = u < 0 ? -u / 0.55 : u / 0.45;
        return out.set(r.at.x + r.x * Math.abs(u), 26 + (u < 0 ? 135 * dive ** 1.4 : 70 * dive ** 1.6), r.at.z + 12 + (u < 0 ? 95 * dive : -190 * dive));
      };
      const drop = (r) => { r.sound?.stop?.(0.6); r.sound = null; r.plane.visible = false; };
      cleanup.push(() => runs.forEach(drop));
      return (dt) => {
        t += dt; let busy = false;
        for (const r of runs) {
          const k = (t - r.start) / 6; if (k < 0) { busy = true; continue; } if (k >= 1) { if (r.sound) drop(r); continue; }
          busy = true;
          if (!r.sound) { if (!r.plane.parent) ctx.scene.add(r.plane); r.plane.visible = true; r.sound = ctx.fx?.loop?.('plane', r.plane, { gain: 1.3, rate: 1.75 }) || {}; }
          place(r, k, a); place(r, Math.min(1, k + 0.02), b);
          r.plane.position.copy(a); r.plane.lookAt(b.sub(a).negate().add(a)); // the model faces -Z
          if (!r.hit && k > 0.6) { r.hit = true; blast(r.at, 9, 95); }
        }
        return busy;
      };
    },

    train() {
      wagons ||= fuelWagons(THREE);
      const { x, from, to } = ctx.map.scene.track, y = (z) => ctx.map.groundHeight(x, z) + 0.2;
      wagons.position.set(x, y(from), from); wagons.visible = true; if (!wagons.parent) ctx.scene.add(wagons);
      const fires = [-3.4, 3.4].map((z) => { const o = new THREE.Object3D(); o.position.set(0, 2.4, z); wagons.add(o); return ctx.fx?.emitter?.('fire', o, { size: 3 }); });
      const sound = ctx.fx?.loop?.('fire', wagons, { gain: 1.4 });
      let speed = 9, free = null, burn = 0, stopped = false; const spots = [];
      cleanup.push(() => { fires.forEach((f) => f?.stop?.()); spots.forEach((s) => s.fire?.stop?.()); sound?.stop?.(0.3); free?.(); wagons.visible = false; });
      return (dt) => {
        if (!stopped) {
          const left = wagons.position.z - to; speed = Math.min(9, Math.max(0.8, left * 0.35));
          wagons.position.z = Math.max(to, wagons.position.z - speed * dt); wagons.position.y = y(wagons.position.z);
          if (left < 0.05) {
            stopped = true;
            const p = wagons.position; free = ctx.map.addObstacle?.(new THREE.Box3(new THREE.Vector3(p.x - 1.5, p.y - 0.5, p.z - 7.2), new THREE.Vector3(p.x + 1.5, p.y + 3, p.z + 7.2)));
            ctx.fx?.burst?.('explosion', p.clone().setY(p.y + 2)); ctx.fx?.play?.('explosion', p);
            for (const [dx, dz, size] of [[-7, 4, 1.5], [7.5, 7, 1.4], [-10, 11, 1.2], [5, -5, 1]]) { const at = new THREE.Vector3(p.x + dx, 0, p.z + dz); at.y = ctx.map.groundHeight(at.x, at.z); spots.push({ at, r: 1.6 * size, fire: ctx.fx?.emitter?.('fire', at, { size }) }); }
          }
        }
        // Standing in the fire hurts.
        if ((burn -= dt) <= 0) {
          burn = 0.5; const p = ctx.player, q = wagons.position;
          const near = p?.alive && ((Math.abs(p.position.x - q.x) < 3 && Math.abs(p.position.z - q.z) < 8.6) || spots.some((s) => s.at.distanceTo(p.position) < s.r));
          if (near) p.takeDamage?.(14, { from: null, point: p.position });
        }
        return true;
      };
    },
  };

  return {
    add(delay, kind, options = {}, onStart) { if (ctx.map?.scene) queue.push({ delay, kind, options, onStart }); },
    update(dt, zone) {
      if (!queue.length && !live.length) return;
      front = zone;
      for (let i = queue.length - 1; i >= 0; i--) if ((queue[i].delay -= dt) <= 0) { const e = queue.splice(i, 1)[0]; e.onStart?.(); ctx.events?.emit('scene:start', { kind: e.kind }); live.push(KINDS[e.kind](e.options)); }
      live = live.filter((run) => run(dt));
    },
    stop() { queue = []; live = []; cleanup.forEach((f) => f()); cleanup = []; },
  };
}

// Junkers Ju 87 B in outline: bent wings, fixed wheels. Faces -Z.
function stuka(THREE) {
  const g = new THREE.Group(), green = new THREE.MeshStandardMaterial({ color: 0x4a5344, roughness: 0.8 }), pale = new THREE.MeshStandardMaterial({ color: 0x8d9aa3, roughness: 0.8 }), dark = new THREE.MeshStandardMaterial({ color: 0x1c1e1f, roughness: 0.5 });
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); };
  const box = (w, h, l) => new THREE.BoxGeometry(w, h, l);
  add(new THREE.CylinderGeometry(0.28, 0.68, 7, 10).rotateX(Math.PI / 2), green, 0, 0, 1.9); add(new THREE.CylinderGeometry(0.68, 0.5, 3, 10).rotateX(Math.PI / 2), green, 0, 0, -3);
  add(box(0.8, 0.7, 3.4), dark, 0, 0.75, 0.2); add(new THREE.CylinderGeometry(1.65, 1.65, 0.03, 20).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x222222, transparent: true, opacity: 0.25 }), 0, 0, -4.55);
  for (const s of [-1, 1]) {
    add(box(2.6, 0.22, 2.5), pale, s * 1.6, -0.55, -0.7, 0, 0, -s * 0.24); add(box(4.6, 0.18, 2), pale, s * 4.9, -0.5, -0.6, 0, 0, s * 0.14);
    add(box(0.45, 1.3, 1.5), green, s * 2.4, -1.4, -1); add(box(2.2, 0.12, 1.1), green, s * 1.2, 0.35, 5);
  }
  add(box(0.12, 1.5, 1.3), green, 0, 0.9, 5);
  return g;
}

// Two tank wagons of fuel, built round the origin along Z.
function fuelWagons(THREE) {
  const g = new THREE.Group(), tank = new THREE.MeshStandardMaterial({ color: 0x2b2826, roughness: 0.7, metalness: 0.3 }), frame = new THREE.MeshStandardMaterial({ color: 0x1b1917, roughness: 0.9 });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); };
  const wheel = new THREE.CylinderGeometry(0.45, 0.45, 0.1, 12).rotateZ(Math.PI / 2);
  for (const z of [-3.6, 3.6]) {
    add(new THREE.CylinderGeometry(1.1, 1.1, 6, 16).rotateX(Math.PI / 2), tank, 0, 2.05, z); add(new THREE.CylinderGeometry(0.4, 0.4, 0.5, 10), tank, 0, 3.3, z); add(new THREE.BoxGeometry(2.2, 0.22, 6.6), frame, 0, 0.85, z);
    for (const a of [-2.3, 2.3]) for (const x of [-0.75, 0.75]) add(wheel, frame, x, 0.45, z + a);
  }
  return g;
}
