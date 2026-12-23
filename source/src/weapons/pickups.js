// Guns and ammunition left by dead soldiers: where they lie, and markers that make them easy to find.
import { DEFS } from './defs.js';

const MAX_GUNS = 10, MAX_PACKS = 18, SIGHT = 45;
const GUN_REACH = 2.3, PACK_REACH = 1.9;

export function createPickups(ctx, ballistics, makeModel) {
  const { THREE } = ctx;
  const guns = [], packs = [];
  const v = new THREE.Vector3(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const none = new THREE.Matrix4().makeScale(0, 0, 0);
  let time = 0;

  const batch = (geo, mat, count, name) => {
    const m = new THREE.InstancedMesh(geo, mat, count);
    m.name = name; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < count; i++) m.setMatrixAt(i, none);
    ctx.scene.add(m); return m;
  };
  // An open leather pouch with cartridges showing.
  const pouch = batch(new THREE.BoxGeometry(0.24, 0.13, 0.15).translate(0, 0.065, 0), new THREE.MeshStandardMaterial({ color: 0x5a3820, roughness: 0.8 }), MAX_PACKS, 'ammo-pouches');
  const rounds = batch(new THREE.CylinderGeometry(0.008, 0.011, 0.07, 7), new THREE.MeshStandardMaterial({ color: 0xc9a04a, metalness: 0.7, roughness: 0.35 }), MAX_PACKS * 5, 'ammo-rounds');
  // Floating marker over each item: gold over ammunition, white over guns.
  const total = MAX_GUNS + MAX_PACKS;
  const marker = batch(new THREE.OctahedronGeometry(0.07).scale(1, 1.5, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, fog: false }), total, 'pickup-markers');
  const halo = batch(new THREE.RingGeometry(0.3, 0.38, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false, fog: false, side: THREE.DoubleSide }), total, 'pickup-halos');
  const GOLD = new THREE.Color(0xffc23a), WHITE = new THREE.Color(0xf4f1e6);
  for (let i = 0; i < total; i++) for (const m of [marker, halo]) m.setColorAt(i, i < MAX_GUNS ? WHITE : GOLD);

  // A free spot beside the body, at the height of the floor or ground he stood on.
  function beside(p, angle, dist) {
    const from = v.set(p.x, p.y + 0.4, p.z).clone(), out = new THREE.Vector3();
    const here = ctx.map?.groundHeight?.(p.x, p.z) ?? 0;
    for (let i = 0; i < 6; i++) {
      const a = angle + i * 1.05, dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      out.set(p.x + dir.x * dist, p.y, p.z + dir.z * dist);
      if (ballistics.wall(from, dir, dist + 0.3)) continue;
      const g = ctx.map?.groundHeight?.(out.x, out.z) ?? 0;
      if (Math.abs(p.y - here) < 0.3) { if (Math.abs(g - p.y) > 0.7) continue; out.y = g; }
      return out;
    }
    return out.copy(p);
  }

  function dropGun(id, position, ammo, reserve, angle = Math.random() * 6.28) {
    const d = DEFS[id];
    if (d?.kind !== 'gun') return;
    while (guns.length >= MAX_GUNS) removeGun(0);
    const mesh = ctx.models?.droppedWeapon?.(id) ?? makeModel(id);
    mesh.position.copy(beside(position, angle, 1)); mesh.position.y += 0.05;
    mesh.rotation.set(0, Math.random() * 6.28, Math.PI / 2, 'YXZ');
    ctx.scene.add(mesh);
    guns.push({ id, mesh, position: mesh.position, ammo: ammo ?? Math.ceil(d.mag * (0.4 + Math.random() * 0.6)), reserve: reserve ?? d.mag * (d.bolt ? 3 : 2) });
  }
  function removeGun(i) { ctx.scene.remove(guns[i].mesh); guns.splice(i, 1); }

  function dropPack(position, angle) {
    while (packs.length >= MAX_PACKS) packs.shift();
    packs.push({ position: beside(position, angle, 0.85), turn: Math.random() * 6.28, grenade: Math.random() < 0.3 });
    layPacks();
  }
  function removePack(p) { const i = packs.indexOf(p); if (i >= 0) packs.splice(i, 1); layPacks(); }
  function layPacks() {
    for (let i = 0; i < MAX_PACKS; i++) {
      const p = packs[i];
      if (p) { q.setFromAxisAngle(up, p.turn); pouch.setMatrixAt(i, m4.compose(p.position, q, s.set(1, 1, 1))); } else pouch.setMatrixAt(i, none);
      for (let k = 0; k < 5; k++) {
        if (p) { v.set((k - 2) * 0.04, 0.14, 0).applyQuaternion(q).add(p.position); rounds.setMatrixAt(i * 5 + k, m4.compose(v, q, s)); } else rounds.setMatrixAt(i * 5 + k, none);
      }
    }
    pouch.instanceMatrix.needsUpdate = rounds.instanceMatrix.needsUpdate = true;
  }

  // Everything a dead soldier leaves behind.
  function fromBody(actor) {
    const a = Math.random() * 6.28;
    if (actor.weaponId) dropGun(actor.weaponId, actor.position, undefined, undefined, a);
    dropPack(actor.position, a + Math.PI);
  }

  function mark(i, item) {
    const p = ctx.player, far = item ? item.position.distanceTo(p.position) : 1e9;
    if (far > SIGHT || !p.alive) { marker.setMatrixAt(i, none); halo.setMatrixAt(i, none); return; }
    const grow = 1 + far / 22, fade = Math.min(1, (SIGHT - far) / 6);
    q.setFromAxisAngle(up, time * 2);
    v.copy(item.position); v.y += 0.75 + Math.sin(time * 2.6 + i) * 0.06;
    marker.setMatrixAt(i, m4.compose(v, q, s.setScalar(grow * fade * (i < MAX_GUNS ? 1 : 1.4))));
    v.copy(item.position); v.y += 0.1;
    halo.setMatrixAt(i, m4.compose(v, q, s.setScalar((1 + 0.12 * Math.sin(time * 4 + i)) * fade)));
  }
  function update(dt) {
    time += dt;
    for (let i = 0; i < MAX_GUNS; i++) mark(i, guns[i]);
    for (let i = 0; i < MAX_PACKS; i++) mark(MAX_GUNS + i, packs[i]);
    marker.instanceMatrix.needsUpdate = halo.instanceMatrix.needsUpdate = true;
  }

  function clear() { while (guns.length) removeGun(0); packs.length = 0; layPacks(); update(0); } // update takes the markers away too
  const near = (a, b, reach) => Math.hypot(a.x - b.x, a.z - b.z) < reach && Math.abs(a.y - b.y) < 1.4;
  return {
    guns, packs, dropGun, removeGun, removePack, fromBody, update, clear,
    packNear: (p) => packs.filter((k) => near(k.position, p, PACK_REACH)),
    gunNear: (g, p) => near(g.position, p, GUN_REACH),
  };
}
