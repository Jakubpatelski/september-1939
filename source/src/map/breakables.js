// Crates and fences that break, and sandbags that get knocked off their wall. All pieces of a map are one mesh (material "splinter").
// Bullets wear a thing down and explosions close by break it. Then its collider, its place on the path grid and its cover points go,
// and all of it comes back at the next battle start. A third of the cover round an objective may go; the rest there only shows damage.
const HITS = { crates: 25, fence: 15 }, FULL = new Set(['kar98k', 'wz29', 'kar98k_scope', 'wz29_scope']); // rifle hits needed; other guns count half
const BLAST = 3, WOOD = [0.2, 0.15, 0.1], FRESH = [0.42, 0.31, 0.19], LEFT = 1 / 3;

/** units: from Builder.unit. mesh: the one with their pieces. bags: meshes from sandbags(). coverPoints: the map's own list. */
export function createBreakables(ctx, { units, mesh, bags, colliders, nav, coverPoints, objectives }) {
  const { THREE } = ctx, pos = mesh?.geometry.attributes.position, whole = pos?.array.slice(), v = new THREE.Vector3(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), e = new THREE.Euler();
  for (const u of units) {
    u.box = u.solids.reduce((b, c) => b.union(c), new THREE.Box3()); u.mid = u.box.getCenter(new THREE.Vector3()); u.hits = 0; u.gone = false;
    u.points = coverPoints.filter((p) => u.solids.includes(p.box));
    for (const part of u.parts) { part.gone = false; part.box = new THREE.Box3(); for (let i = part.from; i < part.end; i++) part.box.expandByPoint(v.fromBufferAttribute(pos, i)); }
    u.zones = objectives.filter((o) => Math.hypot(o.position.x - u.mid.x, o.position.z - u.mid.z) < o.radius + 15);
  }
  const zones = new Map(objectives.map((o) => [o, { all: units.filter((u) => u.zones.includes(o)).length, gone: 0 }]));
  const still = bags.map((b) => b.instanceMatrix.array.slice()); let touched = false;

  function hide(u, part) {
    if (part.gone) return; part.gone = true; touched = true;
    const x = pos.getX(part.from), z = pos.getZ(part.from); for (let i = part.from; i < part.end; i++) pos.setXYZ(i, x, -60, z);
    pos.addUpdateRange(part.from * 3, (part.end - part.from) * 3); pos.needsUpdate = true;
  }
  // A board flies off as a piece of its own size. A whole crate comes apart into boards.
  function fling(part, away, power, life) {
    const boards = ctx.fx?.visuals?.boards; if (!boards) return; const c = part.box.getCenter(new THREE.Vector3()), w = part.box.getSize(new THREE.Vector3()), r = () => Math.random() - 0.5, crate = Math.min(w.x, w.y, w.z) > 0.2;
    for (let i = 0; i < (crate ? 6 : 1); i++) {
      const size = crate ? [0.1 + Math.random() * 0.06, w.y * (0.45 + Math.random() * 0.5), 0.022] : [Math.max(0.025, Math.min(w.x, 0.8)), Math.max(0.025, Math.min(w.y, 0.9)), Math.max(0.025, Math.min(w.z, 0.8))], k = crate ? 0.8 : 0;
      boards.throw(c.x + r() * w.x * k, c.y + r() * w.y * k, c.z + r() * w.z * k, away.x * power * (0.4 + Math.random()) + r() * 3, 1 + Math.random() * power, away.z * power * (0.4 + Math.random()) + r() * 3, { size, color: Math.random() < 0.3 ? FRESH : WOOD, life, spin: 7 });
    }
  }
  function shatter(u, from, power) {
    u.gone = true; const away = v.subVectors(u.mid, from).setY(0).normalize().clone(); let boards = 14;
    for (const part of u.parts) { if (!part.gone && boards-- > 0) fling(part, away, power * (0.5 + Math.random() * 0.8), 25 + Math.random() * 20); hide(u, part); }
    const fx = ctx.fx; for (let i = 0; i < 16; i++) fx?.visuals?.boards?.throw(u.mid.x + (Math.random() - 0.5), u.mid.y + Math.random() * 0.5, u.mid.z + (Math.random() - 0.5), away.x * power + (Math.random() - 0.5) * 4, 1 + Math.random() * 4, away.z * power + (Math.random() - 0.5) * 4, { size: [0.02, 0.03, 0.12 + Math.random() * 0.25], color: FRESH, life: 14, spin: 16 });
    fx?.burst?.('dust', u.mid); fx?.play?.('impact_wood', u.mid, { gain: 1.6, rate: 0.55 }); fx?.play?.('impact_wood', u.mid, { gain: 1.2, rate: 0.8, delay: 0.09 });
    for (const b of u.solids) { const i = colliders.indexOf(b); if (i >= 0) colliders.splice(i, 1); nav.patch(b, false); }
    for (const p of u.points) { p.gone = true; const i = coverPoints.indexOf(p); if (i >= 0) coverPoints.splice(i, 1); }
    for (const o of u.zones) zones.get(o).gone++;
  }
  const spared = (u) => u.zones.some((o) => { const z = zones.get(o); return z.gone + 1 > Math.max(1, z.all * LEFT); });
  const nearest = (u, p) => { let best = null, far = Infinity; for (const part of u.parts) { if (part.gone) continue; const d = part.box.distanceToPoint(p); if (d < far) { far = d; best = part; } } return best; };
  const active = () => ctx.map?.coverPoints === coverPoints;

  ctx.events?.on('weapon:hit', ({ point, material, target, weaponId, normal, explosion }) => {
    if (target || explosion || material !== 'wood' || !active()) return;
    const u = units.find((k) => !k.gone && k.solids.some((b) => b.distanceToPoint(point) < 0.05)); if (!u) return;
    u.hits += FULL.has(weaponId) ? 1 : 0.5; const away = s.copy(normal).negate();
    if (u.hits >= HITS[u.kind] && !spared(u)) { shatter(u, v.copy(point).addScaledVector(normal, 2).clone(), 2.5); ctx.physics?.refresh?.(); return; }
    if (u.kind === 'fence' && u.hits % 3 === 0) { // now and then one picket goes, but never the last third
      const part = nearest(u, point); if (part && u.parts.filter((k) => k.gone).length < u.parts.length * 0.6) { fling(part, away.clone(), 2, 20); hide(u, part); }
    }
  });
  ctx.events?.on('grenade:exploded', ({ position, radius = 8 }) => {
    if (!active()) return; const reach = Math.min(4.5, Math.max(1.2, (radius * BLAST) / 8)); let changed = false;
    for (const u of units) {
      if (u.gone || u.box.distanceToPoint(position) > reach) continue;
      if (!spared(u)) { shatter(u, position, 6); changed = true; } else if (u.kind === 'fence') for (let i = 0; i < 4; i++) { const part = u.parts[(Math.random() * (u.parts.length - 3)) | 0]; if (!part.gone) { fling(part, v.subVectors(u.mid, position).setY(0).normalize().clone(), 5, 20); hide(u, part); } }
    }
    if (changed) ctx.physics?.refresh?.();
    let loose = 5; // the highest bags tumble down on the far side; the wall stays as cover
    for (const [k, b] of bags.entries()) {
      const list = b.userData.bags, a = still[k];
      for (let i = 0; i < list.length && loose > 0; i++) {
        const [x, y, z, , , layer] = list[i]; if (layer < 5 || list[i].down || Math.hypot(x - position.x, z - position.z) > reach) continue;
        const ox = x - position.x, oz = z - position.z, l = Math.hypot(ox, oz) || 1, d = 0.7 + Math.random() * 0.9, nx = x + (ox / l) * d, nz = z + (oz / l) * d, ny = ctx.map.groundHeight(nx, nz) + 0.08;
        list[i].down = true; loose--; touched = true; s.setFromMatrixScale(m.fromArray(a, i * 16)); b.setMatrixAt(i, m.compose(v.set(nx, ny, nz), q.setFromEuler(e.set(0.1, Math.random() * 6.28, (Math.random() - 0.5) * 0.3)), s)); b.instanceMatrix.needsUpdate = true;
        ctx.fx?.visuals?.puff?.(v, { color: [0.4, 0.33, 0.22], size: 1, count: 2, life: 1.2, alpha: 0.5 });
      }
    }
  });

  return {
    units,
    reset() {
      if (!touched) return; touched = false;
      if (pos) { pos.array.set(whole); pos.clearUpdateRanges(); pos.needsUpdate = true; }
      for (const u of units) {
        if (u.gone) { for (const b of u.solids) { colliders.push(b); nav.patch(b, true); } for (const p of u.points) { p.gone = false; coverPoints.push(p); } }
        u.gone = false; u.hits = 0; for (const part of u.parts) part.gone = false;
      }
      for (const z of zones.values()) z.gone = 0;
      bags.forEach((b, k) => { b.instanceMatrix.array.set(still[k]); b.instanceMatrix.needsUpdate = true; for (const x of b.userData.bags) x.down = false; });
      ctx.physics?.refresh?.();
    },
  };
}
