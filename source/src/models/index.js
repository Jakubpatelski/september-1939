// models: soldiers, weapons and vehicles. See README.md for what other parts can rely on.
import * as THREE from 'three';
import { createFace } from './face.js';
import { GRIPS, REST_HAND, LOOSE, FIST, PINCH, makeFingers } from './grips.js';
import { makeMaterial } from './material.js';
import { handUniforms, faceDetail } from './pictures.js';
import { WEAPON_IDS, weaponData, makeWeapon } from './weapons.js';
import { nearBody, farBody, facePivots, FINGERS, BONES, PARENT, REST, BIND_INVERSE, FINGER_INVERSE, MEN, soil, arm, skinFor, kitFor, setLook, lookOf } from './soldier.js';
import { NF, basePose, aimPose, recoil, boltCycle, reloadPose, solve, strideRate, gaitOf, follow, settle, freeHands, NO_HANDS, ACTS, actPose, F, DIE_TIME } from './anim.js';
import { createRagdoll } from './ragdoll.js';
import { Builder } from './geo.js';
import { MESH } from './kit.js';
import { makeVehicle, updateVehicle } from './vehicles.js';
import { makeRiders } from './riders.js';

const DEFAULT_GUN = { germany: 'kar98k', poland: 'wz29' };
const RELOAD = { kar98k: 2.6, wz29: 2.6, kar98k_scope: 2.6, wz29_scope: 2.6, mp38: 2.4, mors: 2.4, mg34: 3.8, wz28: 2.6, p08: 1.9, vis35: 1.9 };
const LOW_DETAIL = 26, SLOW_ANIM = 55; // metres from the camera
const smooth = x => x * x * (3 - 2 * x);

// A small blue arrow that floats over men on the player's own side.
function friendMark([r, g, b] = [45, 125, 235]) {
  const n = 64, d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = Math.abs((x + 0.5) / n * 2 - 1), v = (y + 0.5) / n * 2 - 1, e = Math.min(0.62 - v, (v + 0.75 - u * 1.55) * 0.54), i = (y * n + x) * 4; // distance inside a triangle pointing down
    const fill = Math.min(1, Math.max(0, (e - 0.10) * 18)), a = Math.min(1, Math.max(0, e * 18));
    d[i] = 245 + (r - 245) * fill; d[i + 1] = 245 + (g - 245) * fill; d[i + 2] = 240 + (b - 240) * fill; d[i + 3] = 255 * a;
  }
  const t = new THREE.DataTexture(d, n, n); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false, toneMapped: false, sizeAttenuation: false });
}

const RAGDOLL = 85, FEET = 32; // metres: how far away bodies fall freely, and feet follow the ground
const wrapAngle = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;

export function create(ctx) {
  // who was killed by what, and the last explosions: they decide how a body falls
  const deaths = new WeakMap(), blasts = [];
  ctx.events?.on?.('actor:killed', (e) => { if (e.actor) deaths.set(e.actor, e); });
  ctx.events?.on?.('actor:damaged', (e) => { for (const m of live) if (e.actor && m.object3D === (e.actor.object3D || e.actor.model?.object3D)) m.face.hurt(); });
  ctx.events?.on?.('grenade:exploded', (e) => { if (e.position) { blasts.push({ at: e.position.clone(), r: e.radius || 6, clock }); if (blasts.length > 6) blasts.shift(); } });
  const ground = (x, z) => ctx.map?.groundHeight?.(x, z) ?? 0;
  const faces = () => faceDetail(ctx.settings?.quality); faces(); ctx.events?.on?.('settings:changed', faces);
  const markMat = friendMark(), squadMat = friendMark([40, 165, 75]); // green over the player's own squad
  const body = makeMaterial(), own = makeMaterial({}, handUniforms), gun = makeMaterial(), live = new Set(), vehicles = new Set();
  let count = 0, clock = 0;
  const cam = new THREE.Vector3(), tmp = new THREE.Vector3(), wpos = new THREE.Vector3(), wq = new THREE.Quaternion();

  // 0 to 3 name a kind of person; every second one of a kind comes in the other clothes
  let people = 0;
  const civilian = (opts = {}) => { const v = opts.variant ?? people % 4; return soldier('civilian', { ...opts, variant: v < 4 && (people++ >> 2) % 2 ? v + 4 : v }); };
  function soldier(side, opts = {}) {
    if (side !== 'germany' && side !== 'civilian') side = 'poland';
    const free = side === 'civilian', hands = NO_HANDS(); let wantHands = 'down';
    const n = count++, variant = opts.variant ?? n % MEN, object3D = new THREE.Group();
    object3D.name = 'soldier-' + side;
    const bones = BONES.map(name => { const b = new THREE.Bone(); b.name = name; return b; });
    bones.forEach((b, i) => { const p = PARENT[i]; if (p < 0) b.position.fromArray(REST[0]); else { b.position.set(REST[i][0] - REST[p][0], REST[i][1] - REST[p][1], REST[i][2] - REST[p][2]); bones[p].add(b); } });
    object3D.add(bones[0]); object3D.updateMatrixWorld(true);
    const gunMesh = new THREE.Mesh(undefined, gun); gunMesh.castShadow = true; gunMesh.name = 'weapon'; object3D.add(gunMesh);
    const pivots = facePivots(side, variant), faceBones = pivots.map(p => { const b = new THREE.Bone(); b.position.set(p[0] - REST[4][0], p[1] - REST[4][1], p[2] - REST[4][2]); bones[4].add(b); return b; }), face = createFace(faceBones, n);
    const fingerL = makeFingers(bones[7], -1), fingerR = makeFingers(bones[10], 1);
    const skeleton = new THREE.Skeleton([...bones, gunMesh, ...faceBones, ...fingerL.bones, ...fingerR.bones], [...BIND_INVERSE.map(m => m.clone()), new THREE.Matrix4(), ...pivots.map(p => new THREE.Matrix4().makeTranslation(-p[0], -p[1], -p[2])), ...FINGER_INVERSE.map(m => m.clone())]); // the gun counts as a bone, for the far version
    // Up close body and gun are two drawings; further off they are one. Shadows use simpler shapes from the same geometry.
    let away = 0, isFar = false, farKit = farBody(side, variant, null); const nearKit = nearBody(side, variant);
    const meshes = [nearKit, farKit].map((kit, i) => {
      const m = new THREE.SkinnedMesh(kit.geometry, body); m.castShadow = m.receiveShadow = true; m.boundingSphere = kit.geometry.boundingSphere.clone(); m.boundingBox = kit.geometry.boundingBox.clone(); m.name = i ? 'body-far' : 'body'; m.visible = !i;
      const use = k => m.geometry.setDrawRange(...k);
      m.onBeforeShadow = () => use(i ? farKit.shadow : away > 14 ? nearKit.shadowFar : nearKit.shadow); m.onAfterShadow = () => use(i ? farKit.look : nearKit.look);
      m.onBeforeRender = () => use(i ? farKit.look : away > 7 ? nearKit.bald : nearKit.look); // loose hairs only from nearby
      object3D.add(m); m.bind(skeleton, new THREE.Matrix4()); return m;
    });
    const showParts = () => { meshes[0].visible = !isFar; meshes[1].visible = isFar; gunMesh.visible = !free && !isFar; };
    { const use = i => { const d = weaponData(api.weaponId); d.merged.setDrawRange(...d.ranges[i]); }; gunMesh.onBeforeRender = () => use(away > 22 ? 1 : 0); gunMesh.onAfterRender = gunMesh.onAfterShadow = () => use(0); gunMesh.onBeforeShadow = () => use(away > 6 ? 2 : 1); }

    const mark = new THREE.Sprite(markMat); mark.name = 'friend-mark'; mark.scale.setScalar(0.028); mark.visible = false; mark.raycast = () => {}; object3D.add(mark);
    const cur = new Float32Array(NF), from = new Float32Array(NF);
    const S = { gait: gaitOf((n * 0.618) % 1), puff: 0, breath: n * 1.9, t: n * 1.37, phase: (n * 0.37) % 1, seed: (n * 0.618) % 1, speed: 0, mx: 0, mz: -1, pitch: 0, dieT: 0, dieV: 0, dieR: 0, dieX: 0, dieZ: 0 }, spring = { x: new Float32Array(NF), v: new Float32Array(NF) }, push = { x: 0, z: 0, turn: 0, yaw: NaN };
    let stance = 'idle', blend = 1, blendLen = 0.25, aim = 0, aimHold = 0, forceAim = false, shotT = 9, reloadT = -1, pitch = 0, wasMoving = false, skip = 0, fresh = true, fireStamp = -1, wanted = null, manual = false, act = '', actT = 0, fall = null, falling = false, plant = NaN, stepT = 1, stepA = 0, stepB = 0, footL = 0, footR = 0, hipY = 0, lean = 0;
    const last = new THREE.Vector3(NaN, 0, 0), vel = new THREE.Vector3();

    const api = {
      object3D, side, variant, face, weaponId: null, update, dispose,
      get stance() { return stance; }, get fallen() { return fall; },
      setWeapon(id) {
        if (id === api.weaponId) return api; const d = weaponData(id); api.weaponId = d.id; gunMesh.geometry = d.merged; if (!free) { farKit = farBody(side, variant, d); meshes[1].geometry = farKit.geometry; } showParts();
        const mag = d.parts.magazine; S.points = { ...d.points, ...(mag && !d.points.pistol ? { magY: mag.pivot[1] - 0.12, magZ: mag.pivot[2] } : { magY: -0.09, magZ: 0.02 }) };
        S.pistol = !!d.points.pistol || !!d.points.grenade; S.grip = free ? null : GRIPS[d.id]; S.boltGun = !!d.points.boltHand; S.auto = ['mp38', 'mors', 'mg34', 'wz28'].includes(d.id); S.short = ['mp38', 'mors'].includes(d.id);
        fresh = true; return api;
      },
      // pitch in radians, up is positive. on=true keeps the gun shouldered, on=false lowers it after the last shot.
      setAim(p = 0, on) { manual = true; pitch = Math.max(-1, Math.min(1, p)); if (on !== undefined) forceAim = !!on; return api; },
      muzzle(out = new THREE.Vector3()) { gunMesh.updateWorldMatrix(true, false); return out.fromArray(S.points.muzzle).applyMatrix4(gunMesh.matrixWorld); },
      play(name) {
        live.add(api);
        if (stance === 'die' && ['idle', 'run', 'crouch', 'prone', 'walk'].includes(name)) { fall = null; falling = false; for (const m of meshes) m.boundingSphere.radius = 1.7; }
        if (name === 'fire') { if (stance === 'die' || clock === fireStamp) return api; fireStamp = clock; shotT = 0; aimHold = 1.6; reloadT = -1; if (aim < 0.4) aim = Math.max(aim, 0.4); return api; }
        if (name === 'reload') { if (stance !== 'die' && reloadT < 0) reloadT = 0; return api; }
        if (name === 'aim') { forceAim = true; return api; }
        if (name === 'walk') name = 'run';
        if (!['idle', 'run', 'crouch', 'prone', 'die'].includes(name)) { console.warn('models: unknown animation', name); return api; }
        if (name === stance) return api;
        if (name === 'die') { falling = true; const lay = stance === 'prone'; S.dieT = 0; { // a running man falls the way he runs, a standing one mostly backwards or in a heap
          object3D.getWorldQuaternion(wq).invert(); tmp.copy(vel).applyQuaternion(wq); const sp = Math.min(1, 4.5 / (tmp.length() || 1)); S.dieX = tmp.x * sp; S.dieZ = tmp.z * sp; S.dieR = Math.random(); const r = Math.random();
          S.dieV = lay ? 1 : S.dieZ < -1.5 ? (r < 0.7 ? 1 : 3) : S.dieZ > 1.5 ? (r < 0.6 ? 0 : 2) : r < 0.3 ? 0 : r < 0.5 ? 2 : r < 0.75 ? 3 : 4; } reloadT = -1; blendLen = 0.12; aimHold = 0; } else blendLen = stance === 'die' ? 0 : name === 'prone' || stance === 'prone' ? 0.65 : name === 'crouch' || stance === 'crouch' ? 0.32 : 0.2;
        from.set(cur); blend = blendLen ? 0 : 1; stance = name; if (!blendLen) { shotT = 9; aim = 0; showParts(); } return api;
      },
      // After a battle: one of ACTS in anim.js, or '' to stop. Stays until changed; works standing or walking.
      act(name = '') { if (name === act || (name && !ACTS.includes(name))) return api; from.set(cur); blend = 0; blendLen = 0.35; act = name; actT = 0; return api; },
      // Already lying: way 0 on the back, 1 on the face, 2 half on the side, 3 curled up. Always the same fall for the same r (0 to 1).
      lie(way = 0, r = 0.5) { api.play('die'); falling = false; fall = null; Object.assign(S, { dieT: 9, dieV: way, dieR: r, dieX: 0, dieZ: 0 }); blend = 1; fresh = true; return api; },
      // Hit, but still standing: a push along (x, z) in the world that the springs of the pose then swing out.
      flinch(x, z, k = 1) {
        if (stance === 'die') return api; const l = Math.hypot(x, z) || 1, v = spring.v; object3D.getWorldQuaternion(wq).invert(); tmp.set(x / l, 0, z / l).applyQuaternion(wq);
        v[F.srx] -= tmp.z * -3.4 * k; v[F.srz] -= tmp.x * 3.4 * k; v[F.sry] += (tmp.x || 0.3) * 2.6 * k; v[F.hrx] -= 2.6 * k; v[F.py] -= 0.7 * k; v[F.gy] -= 1.1 * k; v[F.grx] -= 2.4 * k; return api;
      },
      hands(way) { wantHands = way; return api; }, // civilians only: down, chest, head or up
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
      mark.visible = !!actor && actor.isAI !== false && actor.alive !== false && stance !== 'die' && side === (ctx.player?.side ?? ctx.side); if (mark.visible) mark.material = actor.missionRole === 'squad' ? squadMat : markMat; if (mark.visible) mark.position.set(0, stance === 'crouch' ? 1.62 : stance === 'prone' ? 0.95 : 2.04, 0);
      const dist = cam.distanceTo(wpos), lo = dist > LOW_DETAIL * (ctx.settings?.quality === 'low' ? 0.75 : 1) * 75 / (ctx.camera?.fov || 75); away = dist * (ctx.camera?.fov || 75) / 75; if (lo !== isFar) { isFar = lo; showParts(); }
      if (!lo && away < 14) face.update(dt, { dead: stance === 'die', aim: aim > 0.5, moving: S.speed > 2.5, fire: shotT < 0.12 });
      if (falling && !fall && dt > 0) { falling = false; letGo = 0; if (dist < RAGDOLL && !fresh) fall = startFall(actor); }
      if (fall) { if (!fall.done && fall.update(dt)) fall.pose(); if (letGo < 1) { letGo = Math.min(1, letGo + dt * 5); const g = S.grip; fingerL.pose(g ? g.L.bend : LOOSE, LOOSE, letGo); fingerR.pose(g ? g.R.bend : LOOSE, LOOSE, letGo); } return; }
      S.t += dt; shotT += dt; if (stance === 'die') S.dieT += dt; if (reloadT >= 0) { reloadT += dt; if (reloadT > (RELOAD[api.weaponId] || 2.4)) reloadT = -1; }
      aimHold = Math.max(0, aimHold - dt); const want = stance !== 'die' && (forceAim || aimHold > 0) && !(stance === 'prone' && S.speed > 0.25) ? 1 : 0; aim += (want - aim) * (1 - Math.exp(-dt * (want ? 16 : 6))); if (aim < 0.002) aim = 0;
      S.pitch += (pitch - S.pitch) * (1 - Math.exp(-dt * 12));
      let sp = vel.length(); if (stance === 'run' && sp < 0.3) sp = 0;
      S.speed = stance === 'die' ? 0 : sp; const moving = S.speed > 0.25;
      if (moving) { object3D.getWorldQuaternion(wq).invert(); tmp.copy(vel).applyQuaternion(wq).setY(0).normalize(); S.mx = tmp.x; S.mz = tmp.z; S.phase = (S.phase + dt * strideRate(sp) * S.gait.pace) % 1; }
      { const hard = sp > 3 ? 1 : 0; S.puff += (hard - S.puff) * (1 - Math.exp(-dt * (hard ? 0.35 : 0.16))); S.breath += dt * (1.7 + S.puff * 3.2); } // out of breath after a run, and slowly calm again
      if (moving !== wasMoving && !fresh && stance !== 'die') { from.set(cur); blend = 0; blendLen = 0.22; } wasMoving = moving;
      if (blend < 1) blend = Math.min(1, blend + dt / blendLen);
      if (stance === 'die' && S.dieT > DIE_TIME && blend >= 1 && !fresh) return; // settled
      if (dist > SLOW_ANIM && !fresh && (skip = (skip + 1) % 3)) return;
      S.crouch = stance === 'crouch'; S.prone = stance === 'prone'; S.dead = stance === 'die'; S.rTarget = null; S.rFree = 0; S.rPress = 0; S.lMag = 0; S.magOut = 0;
      basePose(cur, stance, S); if (free) { const k = 1 - Math.exp(-dt * 9); for (const w in hands) hands[w] += ((w === wantHands ? 1 : 0) - hands[w]) * k; freeHands(cur, stance, S, hands); }
      if (stance !== 'die') {
        if (act) actPose(cur, act, S, actT += dt); else aimPose(cur, aim, S);
        // lean into a change of speed, and let chest and gun lag behind a turn
        object3D.getWorldQuaternion(wq); const yaw = Math.atan2(2 * (wq.w * wq.y + wq.x * wq.z), 1 - 2 * (wq.y * wq.y + wq.x * wq.x)), step = dt * (dist > SLOW_ANIM ? 3 : 1);
        if (step > 0 && !Number.isNaN(push.yaw)) { let d = yaw - push.yaw; d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2; const k = 1 - Math.exp(-step * 8); push.turn += (Math.max(-3, Math.min(3, d / step)) - push.turn) * k; tmp.copy(vel).applyQuaternion(wq.invert()); const lx = S.speed ? tmp.x : 0, lz = S.speed ? tmp.z : 0, cl = q => Math.max(-9, Math.min(9, q)); push.ax = cl((lx - push.x) / step); push.az = cl((lz - push.z) / step); push.x = lx; push.z = lz; const soft = 1 - aim * 0.7; cur[F.prx] += push.az * 0.022 * soft; cur[F.prz] -= push.ax * 0.018 * soft; cur[F.sry] -= push.turn * 0.07 * soft; cur[F.gry] -= push.turn * 0.05 * soft; cur[F.hry] += push.turn * 0.06; cur[F.prz] += push.turn * Math.min(S.speed, 6) * 0.010; }
        push.yaw = yaw; if (fresh) settle(cur, spring); else follow(cur, spring, step, aim); if (reloadT >= 0) reloadPose(cur, reloadT / (RELOAD[api.weaponId] || 2.4), S); else if (S.boltGun && shotT > 0.22) boltCycle(cur, (shotT - 0.22) , S); recoil(cur, shotT, S);
      }
      if (blend < 1 && !fresh) { const k = smooth(blend); for (let i = 0; i < NF; i++) cur[i] = from[i] + (cur[i] - from[i]) * k; }
      S.turnL = S.turnR = 0; if (stance === 'prone') { plant = NaN; if (dist < FEET * 2 && dt > 0) lieOnGround(dt); } else if (stance !== 'die') { turnFeet(dt, moving); if (dist < FEET && dt > 0) feetOnGround(dt); }
      fresh = false; solve(cur, S, bones, gunMesh); if (!isFar) fingers();
    }
    // Fingers close where a hand is on the gun, pinch the bolt, take the magazine, and hang loose otherwise.
    function fingers() {
      const g = S.grip, l = cur[F.lon], r = cur[F.ron], held = S.pistol && !free ? FIST : LOOSE;
      if (free) { fingerL.pose(LOOSE, REST_HAND, hands.down); fingerR.pose(LOOSE, REST_HAND, hands.down); return; }
      fingerL.pose(S.lMag > 0.5 ? FIST : LOOSE, g ? g.L.bend : LOOSE, l); fingerR.pose(S.rTarget === 'bolt' ? PINCH : LOOSE, g ? g.R.bend : held, r);
    }
    let letGo = 0;
    // Standing still, he turns on the spot: the feet stay where they are and then step round one after the other.
    function turnFeet(dt, moving) {
      object3D.getWorldQuaternion(wq); const yaw = Math.atan2(2 * (wq.w * wq.y + wq.x * wq.z), 1 - 2 * (wq.y * wq.y + wq.x * wq.x));
      if (moving || act || Number.isNaN(plant) || S.crouch && aim < 0.1 && stepT >= 1 && Math.abs(wrapAngle(yaw - plant)) > 1.4) { plant = yaw; stepT = 1; return; }
      const off = wrapAngle(yaw - plant); if (Math.abs(off) > 1.05) plant = yaw - Math.sign(off) * 1.05;
      if (stepT >= 1 && Math.abs(wrapAngle(yaw - plant)) > 0.5) { stepT = 0; stepA = plant; stepB = plant + wrapAngle(yaw - plant) * 1.15; }
      let a = plant, b = plant;
      if (stepT < 1) { stepT = Math.min(1, stepT + dt / 0.42); const first = smooth(Math.min(1, stepT * 2)), second = smooth(Math.max(0, stepT * 2 - 1)), way = wrapAngle(stepB - stepA), left = way > 0; a = stepA + way * (left ? first : second); b = stepA + way * (left ? second : first); const la = Math.sin(Math.PI * (left ? first : second)), lb = Math.sin(Math.PI * (left ? second : first)); cur[F.fly] += la * 0.07; cur[F.fry] += lb * 0.07; cur[F.flp] -= la * 0.25; cur[F.frp] -= lb * 0.25; cur[F.px] += (la - lb) * 0.018; if (stepT >= 1) plant = stepB; }
      for (const [x, z, at, key] of [[F.flx, F.flz, a, 'turnL'], [F.frx, F.frz, b, 'turnR']]) { const r = wrapAngle(at - yaw), c = Math.cos(r), s = Math.sin(r), X = cur[x], Z = cur[z]; cur[x] = X * c + Z * s; cur[z] = -X * s + Z * c; S[key] = r; }
    }
    // Feet on slopes, furrows and trench edges; the hips sink until the lower foot reaches the ground.
    function feetOnGround(dt) {
      const here = ground(wpos.x, wpos.z), k = 1 - Math.exp(-dt * 18); let l = 0, r = 0, slope = 0;
      if (Math.abs(here - wpos.y) < 0.12) {
        const e = object3D.matrixWorld.elements, at = (x, z) => ground(wpos.x + e[0] * x + e[8] * z, wpos.z + e[2] * x + e[10] * z) - wpos.y, lim = (q) => Math.max(-0.3, Math.min(0.3, q));
        l = lim(at(cur[F.flx], cur[F.flz])); r = lim(at(cur[F.frx], cur[F.frz])); slope = Math.atan2(lim(at(0, -0.2)) - lim(at(0, 0.2)), 0.4);
      }
      footL += (l - footL) * k; footR += (r - footR) * k; hipY += (Math.min(0, l, r) * 0.9 - hipY) * k; cur[F.fly] += footL; cur[F.fry] += footR; cur[F.py] += hipY; cur[F.flp] += slope * 0.8; cur[F.frp] += slope * 0.8;
    }
    // Lying: hips, chest and each foot follow the ground under them.
    function lieOnGround(dt) {
      const here = ground(wpos.x, wpos.z), k = 1 - Math.exp(-dt * 12); let l = 0, r = 0, hip = 0, tilt = 0;
      if (Math.abs(here - wpos.y) < 0.12) {
        const e = object3D.matrixWorld.elements, at = (x, z) => Math.max(-0.7, Math.min(0.7, ground(wpos.x + e[0] * x + e[8] * z, wpos.z + e[2] * x + e[10] * z) - wpos.y));
        l = at(cur[F.flx], cur[F.flz]); r = at(cur[F.frx], cur[F.frz]); hip = at(cur[F.px], 0.45); tilt = Math.max(-0.6, Math.min(0.6, Math.atan2(at(0, -0.15) - hip, 0.6)));
      }
      footL += (l - footL) * k; footR += (r - footR) * k; hipY += (hip - hipY) * k; lean += (tilt - lean) * k;
      cur[F.fly] += footL; cur[F.fry] += footR; cur[F.py] += hipY; cur[F.prx] += lean; cur[F.hrx] -= lean * 0.8;
    }
    function startFall(actor) {
      const e = actor && deaths.get(actor), hit = { x: 0, y: 0, z: 0, spot: 'body' }, from = e?.by?.position; let blast = null;
      for (const q of blasts) if (clock - q.clock < 0.3 && q.at.distanceTo(wpos) < q.r * 1.2) blast = q;
      if (blast) { tmp.copy(wpos).sub(blast.at).setY(0); const far = Math.min(1, tmp.length() / (blast.r * 1.2)), k = 3.6 * (1 - far * 0.7); tmp.normalize(); Object.assign(hit, { x: tmp.x * k, y: 0.9 + 1.7 * (1 - far), z: tmp.z * k, spot: 'all' }); }
      else if (e?.weaponId === 'tank' && from) { tmp.copy(wpos).sub(from).setY(0).normalize(); Object.assign(hit, { x: tmp.x * 3, y: 0.8, z: tmp.z * 3, spot: 'all' }); }
      else if (from) { tmp.copy(wpos).sub(from).setY(0).normalize(); const k = (e.headshot ? 2.6 : 2.0) * (0.75 + Math.random() * 0.5) * (S.auto ? 0.85 : 1); Object.assign(hit, { x: tmp.x * k, z: tmp.z * k, spot: e.headshot ? 'head' : 'body' }); }
      else { const a = Math.random() * 6.28; Object.assign(hit, { x: Math.cos(a) * 0.8, z: Math.sin(a) * 0.8 }); }
      const boxes = []; for (const b of ctx.map?.colliders || []) if (b.max.x > wpos.x - 3.2 && b.min.x < wpos.x + 3.2 && b.max.z > wpos.z - 3.2 && b.min.z < wpos.z + 3.2 && b.max.y > wpos.y - 1.5 && b.min.y < wpos.y + 2.2) boxes.push(b);
      for (const m of meshes) m.boundingSphere.radius = 6; // he may roll away from where he stood
      vel.clampLength(0, 5.5); return createRagdoll({ object3D, bones, gun: gunMesh, muzzle: S.points.muzzle, vel, hit, ground, boxes });
    }
    function dispose() { live.delete(api); object3D.removeFromParent(); skeleton.dispose(); }

    S.free = free; api.setWeapon(opts.weapon || DEFAULT_GUN[side] || 'wz29'); // civilians only need its measurements
    basePose(cur, 'idle', S); if (free) freeHands(cur, 'idle', S, hands); solve(cur, S, bones, gunMesh); live.add(api);
    object3D.userData.model = api;
    return api;
  }

  // First-person weapon with sleeves and hands, posed by the same solver as the soldiers.
  const armCache = {};
  function viewmodel(side, id) {
    if (side !== 'germany') side = 'poland';
    const root = new THREE.Group(), w = makeWeapon(id, gun), d = weaponData(id); w.name = 'weapon'; root.add(w);
    const bones = BONES.map(() => new THREE.Bone()); bones.forEach((b, i) => { const p = PARENT[i]; if (p < 0) b.position.fromArray(REST[0]); else { b.position.set(REST[i][0] - REST[p][0], REST[i][1] - REST[p][1], REST[i][2] - REST[p][2]); bones[p].add(b); } });
    const inv = BIND_INVERSE;
    const cur = new Float32Array(NF), pistol = !!d.points.pistol || !!d.points.grenade;
    const S = { t: 0, seed: 0, speed: 0, mx: 0, mz: -1, pitch: 0, points: d.points, pistol, grip: GRIPS[d.id], short: ['mp38', 'mors'].includes(d.id) };
    const g = new THREE.Object3D(); basePose(cur, 'idle', S); aimPose(cur, 1, S); solve(cur, S, bones, g); bones[0].updateMatrixWorld(true); g.updateMatrix(); const gi = g.matrix.clone().invert();
    const K = kitFor(side);
    for (const [s, name] of [[-1, 'armL'], [1, 'armR']]) {
      const key = lookOf(side) + name; let src = armCache[key]; if (!src) { const b = new Builder(); arm(b, s, K, skinFor(0), false, side); b.bake(0.008, 0.6); soil(b, 0.5); src = armCache[key] = b.build(); }
      const geo = src.clone(), P = geo.attributes.position, N = geo.attributes.normal, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, v = new THREE.Vector3(), a = new THREE.Vector3(), nn = new THREE.Vector3(), M = bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(gi, b.matrixWorld).multiply(inv[i]));
      for (let i = 0; i < P.count; i++) { a.set(0, 0, 0); nn.set(0, 0, 0); for (let k = 0; k < 4; k++) { const wt = sw.getComponent(i, k); if (!wt) continue; const m = M[si.getComponent(i, k)]; a.addScaledVector(v.fromBufferAttribute(P, i).applyMatrix4(m), wt); nn.addScaledVector(v.fromBufferAttribute(N, i).transformDirection(m), wt); } P.setXYZ(i, a.x, a.y, a.z); nn.normalize(); N.setXYZ(i, nn.x, nn.y, nn.z); }
      geo.deleteAttribute('skinIndex'); geo.deleteAttribute('skinWeight'); geo.computeBoundingSphere(); geo.computeBoundingBox();
      const m = new THREE.Mesh(geo, body); m.name = name; m.receiveShadow = true; root.add(m);
    }
    return root;
  }

  // One arm for the first-person view, s = 1 right, -1 left. It hangs in the parent's space:
  // userData.place(wrist, turn, elbow) puts the hand bone somewhere and lets the forearm run towards the elbow, userData.fingers.pose(a, b, k) bends the fingers (grips.js).
  function handArm(side, s) {
    if (side !== 'germany') side = 'poland';
    const key = lookOf(side) + 'hand' + s, first = s > 0 ? 9 : 6, inv = BIND_INVERSE;
    if (!armCache[key]) {
      const b = new Builder(), v = a => new THREE.Vector3(...a).multiply(new THREE.Vector3(-s, 1, 1)); arm(b, s, kitFor(side), skinFor(0), false, side, true);
      // straighten the elbow so that the sleeve runs out of the picture
      const el = v(MESH.J.el), z = v(MESH.J.el).sub(v(MESH.J.wr)).normalize(), turn = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(v(MESH.J.sh).sub(el).normalize(), z)), up = new THREE.Matrix4().makeTranslation(...el).multiply(turn).multiply(new THREE.Matrix4().makeTranslation(...el.clone().negate()));
      const M = Array.from({ length: 43 }, (_, i) => [2, 5, 8].includes(i) ? up : new THREE.Matrix4()); b.move(M); b.bake(0.008, 0.6); soil(b, 0.5);
      // bones here: 0 forearm with everything above it, 1 hand, then the fingers
      const g = b.build(), si = g.attributes.skinIndex.array, from = s > 0 ? FINGERS.R : FINGERS.L; for (let i = 0; i < si.length; i++) si[i] = si[i] >= from ? si[i] - from + 2 : si[i] === first + 1 ? 1 : 0; armCache[key] = g;
    }
    const o = new THREE.Group(), fore = new THREE.Bone(), hand = new THREE.Bone(), fingers = makeFingers(hand, s), mesh = new THREE.SkinnedMesh(armCache[key], own); mesh.name = s > 0 ? 'armR' : 'armL'; mesh.receiveShadow = true; o.add(fore, hand, mesh);
    mesh.bind(new THREE.Skeleton([fore, hand, ...fingers.bones], [inv[first], inv[first + 1], ...FINGER_INVERSE.slice(s > 0 ? 10 : 0, s > 0 ? 20 : 10)].map(m => m.clone())), new THREE.Matrix4());
    // how forearm and hand lie to each other in the stored arm
    const rel = new THREE.Matrix4().multiplyMatrices(inv[first + 1], inv[first].clone().invert()), relQ = new THREE.Quaternion().setFromRotationMatrix(rel), wrist = new THREE.Vector3().setFromMatrixPosition(inv[first + 1].clone().invert()).applyMatrix4(inv[first]), y = new THREE.Vector3(), to = new THREE.Vector3(), q = new THREE.Quaternion();
    o.userData.fingers = fingers;
    o.userData.place = (at, turn, elbow) => {
      hand.position.copy(at); hand.quaternion.copy(turn); fore.quaternion.copy(turn).multiply(relQ); y.set(0, 1, 0).applyQuaternion(fore.quaternion); to.copy(elbow).sub(at).normalize();
      const a = y.angleTo(to); if (a > 0.9) to.lerpVectors(y, to, 0.9 / a).normalize(); // no wrist bends further
      fore.quaternion.premultiply(q.setFromUnitVectors(y, to)); fore.position.copy(wrist).applyQuaternion(fore.quaternion).negate().add(at);
    };
    return o;
  }

  return {
    soldier, civilian, viewmodel, handArm, setLook, grips: { GRIPS, LOOSE, FIST, PINCH }, weaponIds: WEAPON_IDS,
    weapon: id => makeWeapon(id, gun),
    // A gun lying on the ground: one drawing, simpler from a few steps away. It lies flat, so it casts no shadow.
    droppedWeapon(id) {
      const d = weaponData(id), m = new THREE.Mesh(d.merged, gun); m.name = 'weapon-dropped'; m.receiveShadow = true;
      m.onBeforeRender = (r, sc, camera) => d.merged.setDrawRange(...d.ranges[tmp.setFromMatrixPosition(m.matrixWorld).distanceTo(camera.position) > 7 ? 1 : 0]); m.onAfterRender = () => d.merged.setDrawRange(...d.ranges[0]); return m;
    },
    riders: () => makeRiders(body),
    // The blue arrow, for a vehicle on the player's own side.
    friendMark(y) { const m = new THREE.Sprite(markMat); m.name = 'friend-mark'; m.scale.setScalar(0.034); m.position.y = y; m.raycast = () => {}; return m; },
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
