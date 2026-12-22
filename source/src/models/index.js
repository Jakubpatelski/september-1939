// models: soldiers, weapons and vehicles. See README.md for what other parts can rely on.
import * as THREE from 'three';
import { makeMaterial } from './material.js';
import { WEAPON_IDS, weaponData, makeWeapon } from './weapons.js';
import { BONES, PARENT, REST, soldierGeometry, arm, skinFor, kitFor } from './soldier.js';
import { NF, basePose, aimPose, recoil, boltCycle, reloadPose, solve, strideRate } from './anim.js';
import { Builder } from './geo.js';
import { makeVehicle, updateVehicle } from './vehicles.js';

const DEFAULT_GUN = { germany: 'kar98k', poland: 'wz29' };
const RELOAD = { kar98k: 2.6, wz29: 2.6, kar98k_scope: 2.6, wz29_scope: 2.6, mp38: 2.4, mors: 2.4, mg34: 3.8, wz28: 2.6, p08: 1.9, vis35: 1.9 };
const LOW_DETAIL = 26, SLOW_ANIM = 55; // metres from the camera
const smooth = x => x * x * (3 - 2 * x);

export function create(ctx) {
  const body = makeMaterial(), gun = makeMaterial(), shadowOnly = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), live = new Set(), vehicles = new Set();
  let count = 0, clock = 0;
  const cam = new THREE.Vector3(), tmp = new THREE.Vector3(), wpos = new THREE.Vector3(), wq = new THREE.Quaternion();

  function soldier(side, opts = {}) {
    if (side !== 'germany') side = 'poland';
    const n = count++, variant = opts.variant ?? n % 3, object3D = new THREE.Group();
    object3D.name = 'soldier-' + side;
    const bones = BONES.map(name => { const b = new THREE.Bone(); b.name = name; return b; });
    bones.forEach((b, i) => { const p = PARENT[i]; if (p < 0) b.position.fromArray(REST[0]); else { b.position.set(REST[i][0] - REST[p][0], REST[i][1] - REST[p][1], REST[i][2] - REST[p][2]); bones[p].add(b); } });
    object3D.add(bones[0]); object3D.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(bones);
    const meshes = [false, true].map(lo => {
      const g = soldierGeometry(side, variant, lo), m = new THREE.SkinnedMesh(g, body);
      m.castShadow = lo; m.receiveShadow = true; m.boundingSphere = g.boundingSphere.clone(); m.boundingBox = g.boundingBox.clone(); m.name = lo ? 'body-far' : 'body'; if (lo) m.material = shadowOnly; // up close the light mesh only casts the shadow
      object3D.add(m); m.bind(skeleton, new THREE.Matrix4()); return m;
    });
    const gunMesh = new THREE.Mesh(undefined, gun); gunMesh.castShadow = true; gunMesh.name = 'weapon'; object3D.add(gunMesh);

    const cur = new Float32Array(NF), from = new Float32Array(NF);
    const S = { t: n * 1.37, phase: (n * 0.37) % 1, seed: (n * 0.618) % 1, speed: 0, mx: 0, mz: -1, pitch: 0, dieT: 0, dieV: 0 };
    let stance = 'idle', blend = 1, blendLen = 0.25, aim = 0, aimHold = 0, forceAim = false, shotT = 9, reloadT = -1, pitch = 0, wasMoving = false, skip = 0, fresh = true, fireStamp = -1, wanted = null, manual = false;
    const last = new THREE.Vector3(NaN, 0, 0), vel = new THREE.Vector3();

    const api = {
      object3D, side, variant, weaponId: null, update, dispose,
      get stance() { return stance; },
      setWeapon(id) {
        if (id === api.weaponId) return api; const d = weaponData(id); api.weaponId = d.id; gunMesh.geometry = d.merged; gunMesh.visible = true;
        const mag = d.parts.magazine; S.points = { ...d.points, ...(mag && !d.points.pistol ? { magY: mag.pivot[1] - 0.12, magZ: mag.pivot[2] } : { magY: -0.09, magZ: 0.02 }) };
        S.pistol = !!d.points.pistol || !!d.points.grenade; S.boltGun = !!d.points.boltHand; S.auto = ['mp38', 'mors', 'mg34', 'wz28'].includes(d.id); S.pistolGrip = S.pistol || ['mp38', 'mg34', 'wz28'].includes(d.id); S.short = ['mp38', 'mors'].includes(d.id);
        fresh = true; return api;
      },
      // pitch in radians, up is positive. on=true keeps the gun shouldered, on=false lowers it after the last shot.
      setAim(p = 0, on) { manual = true; pitch = Math.max(-1, Math.min(1, p)); if (on !== undefined) forceAim = !!on; return api; },
      muzzle(out = new THREE.Vector3()) { gunMesh.updateWorldMatrix(true, false); return out.fromArray(S.points.muzzle).applyMatrix4(gunMesh.matrixWorld); },
      play(name) {
        live.add(api);
        if (name === 'fire') { if (stance === 'die' || clock === fireStamp) return api; fireStamp = clock; shotT = 0; aimHold = 1.6; reloadT = -1; if (aim < 0.4) aim = Math.max(aim, 0.4); return api; }
        if (name === 'reload') { if (stance !== 'die' && reloadT < 0) reloadT = 0; return api; }
        if (name === 'aim') { forceAim = true; return api; }
        if (name === 'walk') name = 'run';
        if (!['idle', 'run', 'crouch', 'die'].includes(name)) { console.warn('models: unknown animation', name); return api; }
        if (name === stance) return api;
        if (name === 'die') { S.dieT = 0; S.dieV = Math.floor(Math.random() * 3); reloadT = -1; blendLen = 0.12; aimHold = 0; } else blendLen = stance === 'die' ? 0 : name === 'crouch' || stance === 'crouch' ? 0.32 : 0.2;
        from.set(cur); blend = blendLen ? 0 : 1; stance = name; if (!blendLen) { shotT = 9; aim = 0; gunMesh.visible = true; } return api;
      },
    };

    function update(dt) {
      if (!object3D.parent) { last.x = NaN; return; }
      object3D.getWorldPosition(wpos);
      if (dt > 0) {
        if (Number.isNaN(last.x) || last.distanceTo(wpos) > 3) vel.set(0, 0, 0); else { tmp.copy(wpos).sub(last).divideScalar(dt); tmp.y = 0; vel.lerp(tmp, 1 - Math.exp(-dt * 14)); }
        last.copy(wpos);
      }
      // follow the actor that ai attached: his weapon, and up or down towards his target
      const actor = object3D.userData.actor;
      if (actor) { if (actor.alive === false && stance !== 'die') api.play('die'); if (actor.weaponId && actor.weaponId !== wanted) { wanted = actor.weaponId; api.setWeapon(wanted); } const q = actor.target?.position; if (q && !manual) pitch = Math.max(-1, Math.min(1, Math.atan2(q.y - wpos.y, Math.hypot(q.x - wpos.x, q.z - wpos.z)))); }
      const dist = cam.distanceTo(wpos), lo = dist > LOW_DETAIL * (ctx.settings?.quality === 'low' ? 0.5 : 1); meshes[0].visible = !lo; meshes[1].material = lo ? body : shadowOnly;
      S.t += dt; shotT += dt; if (stance === 'die') S.dieT += dt; if (reloadT >= 0) { reloadT += dt; if (reloadT > (RELOAD[api.weaponId] || 2.4)) reloadT = -1; }
      aimHold = Math.max(0, aimHold - dt); const want = stance !== 'die' && (forceAim || aimHold > 0) ? 1 : 0; aim += (want - aim) * (1 - Math.exp(-dt * (want ? 16 : 6))); if (aim < 0.002) aim = 0;
      S.pitch += (pitch - S.pitch) * (1 - Math.exp(-dt * 12));
      let sp = vel.length(); if (stance === 'run' && sp < 0.3) sp = 0;
      S.speed = stance === 'die' ? 0 : sp; const moving = S.speed > 0.25;
      if (moving) { object3D.getWorldQuaternion(wq).invert(); tmp.copy(vel).applyQuaternion(wq).setY(0).normalize(); S.mx = tmp.x; S.mz = tmp.z; S.phase = (S.phase + dt * strideRate(sp)) % 1; }
      if (moving !== wasMoving && !fresh && stance !== 'die') { from.set(cur); blend = 0; blendLen = 0.22; } wasMoving = moving;
      if (blend < 1) blend = Math.min(1, blend + dt / blendLen);
      if (stance === 'die' && S.dieT > 1.6 && blend >= 1 && !fresh) return; // settled
      if (dist > SLOW_ANIM && !fresh && (skip = (skip + 1) % 3)) return;
      S.crouch = stance === 'crouch'; S.dead = stance === 'die'; S.rTarget = null; S.rFree = 0; S.rPress = 0; S.lMag = 0; S.magOut = 0;
      basePose(cur, stance, S);
      if (stance !== 'die') { aimPose(cur, aim, S); if (reloadT >= 0) reloadPose(cur, reloadT / (RELOAD[api.weaponId] || 2.4), S); else if (S.boltGun && shotT > 0.22) boltCycle(cur, (shotT - 0.22) , S); recoil(cur, shotT, S); }
      if (blend < 1 && !fresh) { const k = smooth(blend); for (let i = 0; i < NF; i++) cur[i] = from[i] + (cur[i] - from[i]) * k; }
      fresh = false; solve(cur, S, bones, gunMesh);
    }
    function dispose() { live.delete(api); object3D.removeFromParent(); skeleton.dispose(); }

    api.setWeapon(opts.weapon || DEFAULT_GUN[side]);
    basePose(cur, 'idle', S); solve(cur, S, bones, gunMesh); live.add(api);
    object3D.userData.model = api;
    return api;
  }

  // First-person weapon with sleeves and hands, posed by the same solver as the soldiers.
  const armCache = {};
  function viewmodel(side, id) {
    if (side !== 'germany') side = 'poland';
    const root = new THREE.Group(), w = makeWeapon(id, gun), d = weaponData(id); w.name = 'weapon'; root.add(w);
    const bones = BONES.map(() => new THREE.Bone()); bones.forEach((b, i) => { const p = PARENT[i]; if (p < 0) b.position.fromArray(REST[0]); else { b.position.set(REST[i][0] - REST[p][0], REST[i][1] - REST[p][1], REST[i][2] - REST[p][2]); bones[p].add(b); } });
    bones[0].updateMatrixWorld(true); const inv = bones.map(b => b.matrixWorld.clone().invert());
    const cur = new Float32Array(NF), pistol = !!d.points.pistol || !!d.points.grenade;
    const S = { t: 0, seed: 0, speed: 0, mx: 0, mz: -1, pitch: 0, points: d.points, pistol, pistolGrip: pistol || ['mp38', 'mg34', 'wz28'].includes(d.id), short: ['mp38', 'mors'].includes(d.id) };
    const g = new THREE.Object3D(); basePose(cur, 'idle', S); aimPose(cur, 1, S); solve(cur, S, bones, g); bones[0].updateMatrixWorld(true); g.updateMatrix(); const gi = g.matrix.clone().invert();
    const K = kitFor(side);
    for (const [s, name] of [[-1, 'armL'], [1, 'armR']]) {
      const key = side + name; let src = armCache[key]; if (!src) { const b = new Builder(); arm(b, s, K, skinFor(0), false, side); b.bake(0.008, 0.6); src = armCache[key] = b.build(); }
      const geo = src.clone(), P = geo.attributes.position, N = geo.attributes.normal, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, v = new THREE.Vector3(), a = new THREE.Vector3(), nn = new THREE.Vector3(), M = bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(gi, b.matrixWorld).multiply(inv[i]));
      for (let i = 0; i < P.count; i++) { a.set(0, 0, 0); nn.set(0, 0, 0); for (let k = 0; k < 4; k++) { const wt = sw.getComponent(i, k); if (!wt) continue; const m = M[si.getComponent(i, k)]; a.addScaledVector(v.fromBufferAttribute(P, i).applyMatrix4(m), wt); nn.addScaledVector(v.fromBufferAttribute(N, i).transformDirection(m), wt); } P.setXYZ(i, a.x, a.y, a.z); nn.normalize(); N.setXYZ(i, nn.x, nn.y, nn.z); }
      geo.deleteAttribute('skinIndex'); geo.deleteAttribute('skinWeight'); geo.computeBoundingSphere(); geo.computeBoundingBox();
      const m = new THREE.Mesh(geo, body); m.name = name; m.receiveShadow = true; root.add(m);
    }
    return root;
  }

  return {
    soldier, viewmodel, weaponIds: WEAPON_IDS,
    weapon: id => makeWeapon(id, gun),
    vehicle(id) { const v = makeVehicle(id); vehicles.add(v); return v; },
    update(dt) {
      clock += dt; ctx.camera?.getWorldPosition(cam);
      for (const s of live) s.update(dt);
      for (const v of vehicles) updateVehicle(v, dt);
      if (live.size > 60) for (const s of live) if (!s.object3D.parent) live.delete(s); // dropped soldiers rejoin on play()
    },
    reset() { for (const s of live) if (!s.object3D.parent) live.delete(s); for (const v of vehicles) if (!v.parent) vehicles.delete(v); },
  };
}
