// First-person gun and arms. Hangs off the camera and only draws: all rules live in player.js.
import { DEFS } from './defs.js';

const ORDER = 1000;
const HIP = {
  rifle: { p: [0.118, -0.122, -0.40], r: [0.015, 0.05, -0.02] },
  smg: { p: [0.115, -0.125, -0.42], r: [0.01, 0.04, 0] },
  mg: { p: [0.12, -0.15, -0.34], r: [0.01, 0.035, 0] },
  pistol: { p: [0.1, -0.12, -0.42], r: [0.02, 0.05, 0] },
};
const EYE = { rifle: 0.36, smg: 0.3, mg: 0.34, pistol: 0.46 }; // rear sight to eye when aiming

const smooth = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
// Keyframes [[time, value], ...] with eased steps between them.
function kf(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i];
    if (t <= t1) { const [t0, v0] = keys[i - 1]; return v0 + (v1 - v0) * smooth((t - t0) / (t1 - t0)); }
  }
  return keys[keys.length - 1][1];
}

export function createViewModel(ctx, makeModel) {
  const { THREE } = ctx;
  const root = new THREE.Group(); root.name = 'viewmodel';
  const pose = new THREE.Group(); root.add(pose);
  ctx.camera.add(root);
  root.visible = false;

  // The gun must never poke into walls. The first thing drawn clears the depth buffer, and everything after it
  // sits in the transparent queue so it draws once the world is finished.
  const wipe = new THREE.Mesh(new THREE.PlaneGeometry(0.001, 0.001),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
  wipe.frustumCulled = false; wipe.renderOrder = ORDER - 1; wipe.position.z = -0.5;
  wipe.onBeforeRender = (r) => { r.state.buffers.depth.setMask(true); r.clearDepth(); };
  root.add(wipe);

  // Fog stays on: at arm's length it can't be seen, and the light of rooms and woods only reaches materials that have it.
  function overlay(obj) {
    const seen = new Map();
    const own = (m) => {
      if (!seen.has(m)) { const c = m.clone(); c.transparent = true; c.depthWrite = true; if (m.userData.burn && ctx.settings?.quality !== 'low') c.defines = { ...c.defines, CLOSE: '' }; seen.set(m, c); }
      return seen.get(m);
    };
    obj.traverse((o) => {
      if (!o.isMesh) return;
      o.material = Array.isArray(o.material) ? o.material.map(own) : own(o.material);
      o.renderOrder = ORDER; o.frustumCulled = false; o.castShadow = false; o.receiveShadow = true;
    });
    return obj;
  }

  // ---- arms
  const skin = new THREE.MeshStandardMaterial({ color: 0xb98a6b, roughness: 0.75 });
  const cloth = new THREE.MeshStandardMaterial({ color: 0x5c6350, roughness: 0.95 });
  const cuff = new THREE.MeshStandardMaterial({ color: 0x40463a, roughness: 0.95 });
  function makeArm(side) {
    const g = new THREE.Group();
    const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
    add(new THREE.SphereGeometry(0.04, 14, 10).scale(0.95, 0.62, 1.15), skin, 0, 0, 0.02);
    for (let i = 0; i < 4; i++) {
      const f = add(new THREE.CapsuleGeometry(0.0095, 0.034, 4, 8), skin, side * (-0.027 + i * 0.018), 0.012 - Math.abs(i - 1.5) * 0.003, -0.026);
      f.rotation.x = -0.9;
    }
    const th = add(new THREE.CapsuleGeometry(0.0105, 0.034, 4, 8), skin, -side * 0.036, 0.016, 0.004); th.rotation.set(-0.8, 0, side * 0.5);
    add(new THREE.CylinderGeometry(0.03, 0.027, 0.07, 14).rotateX(Math.PI / 2), skin, 0, 0, 0.075);
    add(new THREE.CylinderGeometry(0.047, 0.043, 0.05, 16).rotateX(Math.PI / 2), cuff, 0, 0, 0.12);
    add(new THREE.CylinderGeometry(0.062, 0.043, 0.5, 16).rotateX(Math.PI / 2), cloth, 0, 0, 0.385);
    return overlay(g);
  }
  const armR = makeArm(1), armL = makeArm(-1);
  const clothMats = new Set();
  for (const a of [armR, armL]) { root.add(a); a.traverse((o) => { if (o.isMesh) clothMats.add(o.material); }); }
  let armsFor = null;
  function dress(side) {
    if (ctx.models?.handArm) { // the models part has real arms
      const wears = side + (ctx.map?.look?.[side] || ''); if (armsFor !== wears) for (const [a, s] of [[armR, 1], [armL, -1]]) { a.clear(); a.position.set(0, 0, 0); a.quaternion.identity(); a.add(overlay(ctx.models.handArm(side, s))); }
      armsFor = wears; return;
    }
    const [main, dark] = side === 'poland' ? [0x7a7250, 0x5c5639] : [0x586052, 0x3e4a40];
    for (const m of clothMats) { if (m.color.r > 0.4) continue; if (m.userData.dark === undefined) m.userData.dark = m.color.g < 0.1; m.color.set(m.userData.dark ? dark : main); }
  }
  const elbowR = new THREE.Vector3(0.2, -0.38, 0.12), elbowL = new THREE.Vector3(-0.24, -0.42, 0.02);
  const Z = new THREE.Vector3(0, 0, 1), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  function placeArm(arm, hand, elbow) {
    arm.position.copy(hand);
    arm.quaternion.setFromUnitVectors(Z, tmp2.copy(elbow).sub(hand).normalize());
  }

  // Real hands hold the gun by the grips worked out for it (models/grips.js). turn and at: the wrist in the gun group's space.
  const real = { at: new THREE.Vector3(), turn: new THREE.Quaternion(), way: new THREE.Quaternion(), by: new THREE.Quaternion(), e: new THREE.Euler(), pinch: new THREE.Vector3() };
  // way: turned from the usual hold by these angles; the fingertips then lie on `spot`, k of the way from the hold to there
  function reach(spot, k, turnBy, s, tips) {
    if (k <= 0) return; real.way.copy(real.turn).premultiply(real.by.setFromEuler(real.e.set(...turnBy)));
    real.pinch.set(tips[0] * -s, tips[1], tips[2]).applyQuaternion(real.way).negate().add(spot);
    real.at.lerp(real.pinch, k); real.turn.slerp(real.way, k);
  }
  const TO_BOLT = [0.35, 0.45, 0.2], TO_CLIP = [-0.3, 0.6, 0.5], LEFT_BOLT = [0.4, -0.5, 0], TO_PISTOL = [0.5, 0, 0], NO_TURN = [0, 0, 0];
  const PINCH_AT = [0.064, -0.102, -0.024], FIST_AT = [0.034, -0.080, -0.005]; // where thumb and first finger meet, and the middle of the fist, from the wrist
  function hold(arm, s, grip, spots, low = 0) { // spots: [place, how far, turn, tips, fingers there]
    real.at.fromArray(grip.at).add(cur.holder.position); real.turn.fromArray(grip.turn); real.at.y -= 0.062 * low; real.at.z -= 0.030 * low; let to = null, most = 0;
    for (const [spot, k, turnBy, tips, there] of spots) { reach(spot, k, turnBy, s, tips); if (k > 0) { to = there; most = k; } }
    real.at.applyMatrix4(pose.matrix); real.turn.premultiply(pose.quaternion);
    const { place, fingers } = arm.children[0].userData; place(real.at, real.turn, s > 0 ? elbowR : elbowL); fingers.pose(grip.bend, to || grip.bend, most);
  }

  // ---- muzzle flash
  const flashTex = (() => {
    const n = 64, data = new Uint8Array(n * n * 4);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const u = (x + 0.5) / n * 2 - 1, v = (y + 0.5) / n * 2 - 1, r = Math.hypot(u, v), a = Math.atan2(v, u);
      const star = 0.45 + 0.55 * Math.pow(Math.abs(Math.cos(a * 2.5)), 6);
      const k = Math.max(0, 1 - r / star), i = (y * n + x) * 4;
      data[i] = 255; data[i + 1] = 150 + 105 * k; data[i + 2] = 60 + 170 * k * k; data[i + 3] = 255 * Math.min(1, k * 1.6);
    }
    const t = new THREE.DataTexture(data, n, n); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
    t.magFilter = t.minFilter = THREE.LinearFilter; return t;
  })();
  const flash = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
    map: flashTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide,
  }));
  // The effects part has better pictures of a flash, four in one sheet. Take them once they are there.
  let sheet = null;
  function flashPicture() {
    const t = ctx.fx?.visuals?.flashTexture; if (!t || sheet) return;
    sheet = t.clone(); sheet.repeat.set(0.5, 0.5); sheet.needsUpdate = true; flash.material.map = sheet; flash.material.color.set(0xffd9a0).multiplyScalar(2.2);
  }
  flash.renderOrder = ORDER + 1; flash.frustumCulled = false; flash.visible = false;
  let flashTime = 0;

  // ---- the picture through a telescopic sight: black tube, pointed post and side bars
  const size = new THREE.Vector2();
  const scope = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false,
    uniforms: { aspect: { value: 1.6 }, shade: { value: new THREE.Vector2() } },
    vertexShader: 'varying vec2 p; uniform float aspect; void main() { p = position.xy * vec2(aspect, 1.0); gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `varying vec2 p; uniform vec2 shade;
      float bar(float d, float w) { float a = fwidth(d); return 1.0 - smoothstep(w - a, w + a, abs(d)); }
      void main() {
        float r = length(p);
        float tube = smoothstep(0.90, 0.915, r);
        float soft = smoothstep(0.72, 0.98, length(p - shade)) * 0.9;
        float side = bar(p.y, 0.008) * step(0.16, abs(p.x));
        float post = p.y < 0.0 ? bar(p.x, min(0.009, -p.y * 0.05)) : 0.0;
        float a = max(max(tube, soft), max(side, post) * 0.95);
        gl_FragColor = vec4(0.004, 0.004, 0.005, a);
      }`,
  }));
  scope.renderOrder = ORDER + 5; scope.frustumCulled = false; scope.visible = false; scope.name = 'scope';
  root.add(scope);

  // ---- ejected cases, in the world
  const CASES = 24;
  const cases = new THREE.InstancedMesh(new THREE.LatheGeometry([[0, -0.0225], [0.0059, -0.0225], [0.0059, -0.0205], [0.0050, -0.0198], [0.0058, -0.0190], [0.0055, 0.0120], [0.0043, 0.0160], [0.0042, 0.0225], [0.0036, 0.0225], [0.0036, 0.0100]].map(([r, y]) => new THREE.Vector2(r, y)), 10),
    new THREE.MeshStandardMaterial({ color: 0xc79a3f, metalness: 0.8, roughness: 0.35 }), CASES);
  cases.frustumCulled = false; cases.instanceMatrix.setUsage(THREE.DynamicDrawUsage); cases.name = 'cases';
  const shells = Array.from({ length: CASES }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), size: new THREE.Vector3(1, 1, 1), floor: 0 }));
  const mat = new THREE.Matrix4(), q = new THREE.Quaternion(), none = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < CASES; i++) cases.setMatrixAt(i, none);
  ctx.scene.add(cases);
  let nextShell = 0;

  function eject() {
    if (!cur) return;
    const s = shells[nextShell++ % CASES];
    pose.updateWorldMatrix(true, false);
    s.p.set(0.02, cur.sightDrop + 0.01, cur.def.type === 'pistol' ? -0.05 : 0.02).applyMatrix4(pose.matrixWorld);
    s.v.set(1.6 + Math.random(), 1.5 + Math.random() * 0.8, 0.3 + Math.random() * 0.5).applyQuaternion(ctx.camera.getWorldQuaternion(q));
    if (ctx.player?.velocity) s.v.add(ctx.player.velocity);
    s.r.set(Math.random() * 6, Math.random() * 6, 0); s.life = 1.6; s.size.setScalar(1); if (cur.def.type === 'pistol' || cur.def.type === 'smg') s.size.y = 0.45;
    s.floor = (ctx.map?.groundHeight?.(s.p.x, s.p.z) ?? 0) + 0.01;
  }
  function updateShells(dt) {
    let any = false;
    shells.forEach((s, i) => {
      if (s.life <= 0) return;
      any = true; s.life -= dt;
      s.v.y -= 9.8 * dt; s.p.addScaledVector(s.v, dt);
      if (s.p.y < s.floor) { s.p.y = s.floor; s.v.y *= -0.3; s.v.x *= 0.5; s.v.z *= 0.5; } else { s.r.x += 14 * dt; s.r.y += 9 * dt; }
      cases.setMatrixAt(i, s.life > 0 ? mat.compose(s.p, q.setFromEuler(s.r), s.size) : none);
    });
    if (any) cases.instanceMatrix.needsUpdate = true;
  }

  // ---- guns, built once each and then reused
  const cache = new Map();
  let cur = null;

  function build(id) {
    const def = DEFS[id], geo = def.geo;
    const model = overlay(makeModel(id));
    const holder = new THREE.Group(); holder.add(model);
    holder.updateMatrixWorld(true);
    const at = (name) => { const o = model.getObjectByName(name); return o ? o.getWorldPosition(new THREE.Vector3()) : null; };
    const muzzle = at('muzzle') || (() => {
      const b = new THREE.Box3().setFromObject(model);
      return new THREE.Vector3((b.min.x + b.max.x) / 2, b.max.y - geo.sightUp, b.min.z);
    })();
    const back = (up, z) => muzzle.clone().add(tmp.set(0, up, z));
    const sight = at('sight') || back(geo.sightUp, geo.sightBack);
    const low = def.type === 'rifle' ? -0.05 : -0.07;
    const grip = at('grip') || back(low, geo.gripBack);
    const fore = at('foregrip') || back(low, geo.foreBack);
    holder.position.copy(sight).negate(); // the pose group's origin is now the rear sight
    for (const p of [muzzle, grip, fore]) p.sub(sight);
    const part = (name) => { const o = model.getObjectByName(name); return o ? { o, p: o.position.clone(), r: o.rotation.clone() } : null; };
    const mag = part('magazine'), bolt = part('bolt'), toggle = part('toggle'), hand = toggle || bolt; // toggle: the joint of the Luger, which its hand works
    const magAt = mag ? new THREE.Box3().setFromObject(mag.o).getCenter(new THREE.Vector3()).sub(sight) : fore.clone();
    let knob = null; // the outer end of what works the bolt, in its own space, on whichever side it sticks out
    if (hand?.o.geometry) { const g = hand.o.geometry, P = g.attributes.position, v = new THREE.Vector3(); g.computeBoundingBox(); const { min, max } = g.boundingBox, s = -min.x > max.x + 0.004 ? -1 : 1, x = (s > 0 ? max.x : -min.x) - 0.012; let n = 0; knob = new THREE.Vector3(); for (let i = 0; i < P.count; i++) if (P.getX(i) * s > x) { knob.add(v.fromBufferAttribute(P, i)); n++; } knob.divideScalar(n || 1); }
    const boltAt = bolt ? new THREE.Box3().setFromObject(bolt.o).getCenter(new THREE.Vector3()).sub(sight).add(tmp.set(0.03, 0, 0.03)) : grip.clone().add(tmp.set(0.03, 0.05, -0.08));
    // A scope's eyepiece sits far behind the open sight. At the hip, hold the gun where the plain rifle is held.
    const shift = def.scope ? muzzle.clone().add(tmp.set(0, geo.sightUp, geo.sightBack)) : new THREE.Vector3();
    return { id, def, holder, shift, muzzle, grip, fore, mag, bolt, toggle, knob, magAt, boltAt, sightDrop: muzzle.y };
  }

  function show(id) {
    if (cur?.id === id) return;
    if (cur) pose.remove(cur.holder);
    if (!cache.has(id)) cache.set(id, build(id));
    cur = cache.get(id);
    pose.add(cur.holder);
    flash.position.copy(cur.muzzle).add(tmp.set(0, 0, -0.04));
    pose.add(flash);
    flash.visible = false; flashTime = 0; kick = kickV = cycle = side = 0;
  }

  // What the right hand feeds into a rifle: a clip of five rounds, or a single one.
  const clip = overlay(new THREE.Group()), rounds = [];
  {
    const brass = new THREE.MeshStandardMaterial({ color: 0xc09445, metalness: 0.75, roughness: 0.32 }), copper = new THREE.MeshStandardMaterial({ color: 0xa8683f, metalness: 0.7, roughness: 0.35 });
    const shell = new THREE.LatheGeometry([[0, 0.028], [0.0059, 0.028], [0.0059, -0.018], [0.0044, -0.023], [0.0043, -0.029]].reverse().map(([r, y]) => new THREE.Vector2(r, -y)), 12).rotateX(-Math.PI / 2);
    const bullet = new THREE.LatheGeometry([[0.0041, 0.028], [0.0039, 0.040], [0.0022, 0.050], [0.0003, 0.054]].map(([r, y]) => new THREE.Vector2(r, y)), 12).rotateX(-Math.PI / 2);
    for (let i = 0; i < 5; i++) { const one = new THREE.Group(); one.add(new THREE.Mesh(shell, brass), new THREE.Mesh(bullet, copper)); one.position.y = -i * 0.0122; clip.add(one); rounds.push(one); }
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.0135, 0.062, 0.004), new THREE.MeshStandardMaterial({ color: 0x6d6e70, metalness: 0.8, roughness: 0.4 })); strip.position.set(0, -0.0245, 0.027); clip.add(strip); rounds.push(strip);
    overlay(clip); clip.visible = false; pose.add(clip);
  }

  const nades = new Map();
  let nade = null;
  function showGrenade(id) {
    if (nade) nade.visible = false;
    if (!id) { nade = null; return; }
    if (!nades.has(id)) { const o = overlay(makeModel(id)); root.add(o); nades.set(id, o); }
    nade = nades.get(id); nade.visible = true;
  }

  // ---- motion state
  let cycle = 0; // 1 at the shot, falling to 0 while the bolt runs back and forth
  let kick = 0, kickV = 0, roll = 0, side = 0, bobT = 0, lagX = 0, lagY = 0, lastYaw = null, lastPitch = 0, bobK = 0, time = 0, land = 0, wasGround = true;
  const handR = new THREE.Vector3(), handL = new THREE.Vector3(), magSpot = new THREE.Vector3(), clipSpot = new THREE.Vector3(), knobSpot = new THREE.Vector3();

  function fired() {
    kickV += cur.def.kick * 32;
    roll = (Math.random() - 0.5) * cur.def.kick * 1.4;
    flashTime = 0.045; cycle = 1; side += (Math.random() - 0.5) * cur.def.kick * 0.5;
    const s = (cur.def.type === 'mg' ? 0.34 : cur.def.type === 'rifle' ? 0.32 : 0.2) * (0.8 + Math.random() * 0.45);
    flashPicture(); if (sheet) sheet.offset.set(Math.random() < 0.5 ? 0 : 0.5, Math.random() < 0.5 ? 0 : 0.5);
    flash.scale.setScalar(s); flash.rotation.z = Math.random() * 6.28;
  }

  function muzzleWorld(out) {
    if (!cur) return null;
    pose.updateWorldMatrix(true, false);
    return out.copy(cur.muzzle).applyMatrix4(pose.matrixWorld);
  }

  // st: { ads 0-1, sprint 0-1, lower 0-1, bolt 0-1|null, reload {t, mode, empty}|null, grenade {phase, t}|null, empty: no round left }
  function update(dt, st) {
    updateShells(dt);
    if (!cur) return;
    time += dt;
    const p = ctx.player, type = cur.def.type, ads = smooth(st.ads), hipK = 1 - ads;

    // recoil spring
    kickV += (-kick * 420 - kickV * 30) * dt; kick += kickV * dt; roll *= Math.exp(-dt * 12); side *= Math.exp(-dt * 14); cycle = Math.max(0, cycle - dt / 0.085);

    // sway behind the look direction, and bob with the walk
    const yaw = p?.yaw ?? 0, pitch = p?.pitch ?? 0;
    if (lastYaw === null) { lastYaw = yaw; lastPitch = pitch; }
    let dy = yaw - lastYaw; if (dy > Math.PI) dy -= 2 * Math.PI; else if (dy < -Math.PI) dy += 2 * Math.PI;
    const inv = dt > 0 ? 1 / dt : 0, ease = 1 - Math.exp(-dt * 11);
    lagX += (Math.max(-1, Math.min(1, dy * inv * 0.12)) - lagX) * ease;
    lagY += (Math.max(-1, Math.min(1, (pitch - lastPitch) * inv * 0.12)) - lagY) * ease;
    lastYaw = yaw; lastPitch = pitch;
    const speed = p?.velocity ? Math.hypot(p.velocity.x, p.velocity.z) : 0;
    const ground = p?.onGround ?? true;
    if (ground && !wasGround) land = 1; wasGround = ground; land *= Math.exp(-dt * 9);
    bobK += ((ground ? Math.min(1, speed / 5) : 0) - bobK) * (1 - Math.exp(-dt * 8));
    bobT += dt * (3.5 + speed * 1.15);
    const amp = bobK * (0.03 + 0.97 * hipK) * (1 + st.sprint * 1.3);
    const bobX = Math.cos(bobT) * 0.009 * amp, bobY = -Math.abs(Math.sin(bobT)) * 0.012 * amp;
    const breathe = Math.sin(time * 1.6) * 0.0016 * hipK;

    const hip = HIP[type], pos = pose.position, rot = pose.rotation;
    pos.set(hip.p[0] * hipK + bobX - lagX * 0.022 * (0.04 + hipK), hip.p[1] * hipK + bobY + breathe + lagY * 0.018 * (0.04 + hipK) - land * 0.03 * (0.3 + hipK),
      hip.p[2] * hipK - (cur.def.scope ? 0.09 : EYE[type]) * ads + kick);
    pos.addScaledVector(cur.shift, -hipK);
    rot.set(hip.r[0] * hipK + kick * (0.9 * hipK + 0.12) - lagY * 0.05 * hipK, hip.r[1] * hipK + lagX * 0.07 * hipK + side * (0.25 + 0.75 * hipK), roll * (0.3 + hipK) - lagX * 0.06 * hipK);

    // the weight of the gun: it rolls a little with every step and never hangs quite still
    rot.z += (Math.cos(bobT) * 0.020 + Math.sin(bobT * 2) * 0.006) * amp; rot.x += Math.sin(bobT * 2 + 0.6) * 0.008 * amp; rot.y += Math.cos(bobT + 0.5) * 0.010 * amp;
    rot.z += (Math.sin(time * 0.7) + Math.sin(time * 1.13 + 2)) * 0.0045 * hipK; rot.y += Math.sin(time * 0.53 + 1) * 0.004 * hipK;

    // sprint: across the chest
    const sp = smooth(st.sprint);
    pos.x -= 0.05 * sp; pos.y -= 0.05 * sp; pos.z += 0.04 * sp;
    rot.x -= 0.28 * sp; rot.y += (type === 'pistol' ? 0.25 : 0.72) * sp; rot.z += 0.18 * sp;
    // a blow: the gun swings round so that the butt goes forward, then comes back
    if (st.melee != null) {
      const back = kf(st.melee, [[0, 0], [0.1, 1], [0.2, 0]]), hit = kf(st.melee, [[0.08, 0], [0.27, 1], [0.42, 1], [1, 0]]);
      pos.x += 0.03 * back - 0.1 * hit; pos.y += 0.05 * hit; pos.z += 0.07 * back - 0.2 * hit;
      if (type === 'pistol') rot.x += 0.35 * back - 0.7 * hit; else { rot.y += 1.25 * hit - 0.15 * back; rot.z += 0.35 * hit; rot.x += 0.3 * hit; }
    }
    // put away / bring up
    const lo = smooth(st.lower);
    pos.y -= 0.34 * lo; rot.x -= 0.75 * lo; rot.z += 0.2 * lo;

    // parts and hands
    const { mag, bolt, toggle } = cur; clip.visible = false;
    for (const part of [mag, bolt, toggle]) if (part) { part.o.position.copy(part.p); part.o.rotation.copy(part.r); part.o.visible = true; }
    handR.copy(cur.grip); handL.copy(cur.fore); let toBolt = 0, toClip = 0, toMag = 0, leftToBolt = 0;
    let boltPull = 0, boltTurn = 0;

    if (st.bolt !== null) { // work the bolt after a rifle shot
      const t = st.bolt;
      boltTurn = kf(t, [[0.12, 0], [0.28, 1], [0.72, 1], [0.86, 0]]);
      boltPull = kf(t, [[0.26, 0], [0.45, 1], [0.54, 1], [0.74, 0]]);
      const reach = kf(t, [[0, 0], [0.14, 1], [0.84, 1], [1, 0]]);
      toBolt = reach; handR.lerp(tmp.copy(cur.boltAt).add(tmp2.set(0.015, boltTurn * 0.03, boltPull * 0.085)), reach);
      const dip = kf(t, [[0.05, 0], [0.25, 1], [0.75, 1], [1, 0]]);
      rot.z -= dip * 0.16; rot.x += dip * 0.04; pos.y += dip * (0.045 * hipK - 0.03 * ads); pos.x += dip * 0.012 * ads; pos.z -= dip * 0.09 * hipK;
    }

    if (st.reload) {
      const { t, mode, empty } = st.reload;
      if (mode === 'mag') {
        const tilt = kf(t, [[0, 0], [0.16, 1], [0.8, 1], [1, 0]]);
        rot.z -= tilt * (type === 'mg' ? 0.25 : 0.5); rot.x += tilt * (type === 'pistol' ? 0.3 : 0.24); rot.y += tilt * 0.12;
        pos.y += tilt * (type === 'pistol' ? 0.045 : 0.06); pos.x += tilt * 0.015; pos.z -= tilt * 0.08;
        const end = empty ? 0.62 : 0.78;
        const out = kf(t, [[0.16, 0], [end * 0.5, 1], [end * 0.62, 1], [end, 0]]);
        const d = cur.def.magDir;
        const reach = kf(t, [[0.02, 0], [0.16, 1], [end, 1], [empty ? end + 0.08 : 0.95, empty ? 1 : 0]]);
        if (mag) { mag.o.position.x += d[0] * out * 0.34; mag.o.position.y += d[1] * out * 0.34; mag.o.position.z += out * (d[2] ? d[2] * 0.34 : 0.06); }
        toMag = reach; magSpot.copy(cur.magAt).add(tmp2.set(d[0] * out * 0.34, d[1] * out * 0.34 - (type === 'pistol' ? 0.03 : 0.02), out * (d[2] ? d[2] * 0.34 : 0.06)));
        handL.lerp(tmp.copy(cur.magAt).add(tmp2.set(d[0] * out * 0.34 - 0.01, d[1] * out * 0.34 - 0.045, out * 0.06)), reach);
        if (empty) {
          boltPull = kf(t, [[0.72, 0], [0.79, 1], [0.82, 1], [0.86, 0]]) * 0.6;
          leftToBolt = kf(t, [[end + 0.02, 0], [0.71, 1], [0.86, 1], [0.98, 0]]);
          handL.lerp(tmp.copy(cur.boltAt).add(tmp2.set(-0.03, 0.01, boltPull * 0.085)), leftToBolt);
          if (t > 0.9) handL.lerp(cur.fore, smooth((t - 0.9) / 0.1));
        }
        const jolt = kf(t, [[end - 0.03, 0], [end, 1], [end + 0.05, 0]]);
        pos.y += jolt * 0.012;
      } else { // rifle: bolt back, feed from the top, bolt home
        const { open, feed, empty } = st.reload; // open 0-1 the bolt, feed 0-1 one push of the hand
        const tilt = open;
        rot.z -= tilt * 0.3; rot.x += tilt * 0.2; pos.y += tilt * 0.03; pos.x -= tilt * 0.03; pos.z -= tilt * 0.08;
        boltTurn = Math.min(1, open * 2.2); boltPull = Math.max(0, open * 2 - 1);
        const push = Math.sin(feed * Math.PI);
        const top = tmp.set(0.040, cur.sightDrop + 0.082 - push * 0.035, cur.boltAt.z - 0.09);
        toBolt = Math.min(1, open * 2); toClip = Math.max(0, open * 2 - 1); clipSpot.copy(top).x -= 0.034;
        handR.lerp(cur.boltAt, Math.min(1, open * 2)).lerp(top, Math.max(0, open * 2 - 1));
        pos.y -= push * 0.006;
        const five = empty && !cur.def.scope; // the hand comes up with the rounds and goes back empty
        if (open > 0.6 && feed > 0 && feed < 0.55) { clip.visible = true; rounds.forEach((o, i) => { o.visible = five || i === 0; }); clip.position.copy(top).add(tmp2.set(-0.040, five ? 0.006 - push * 0.030 : -0.030, 0.012)); clip.rotation.x = 0.10; }
      }
    }
    if (bolt) {
      // self-loaders: back in a third of the time, home in the rest. After the last round a pistol stays open. The handles of the machine guns stand still.
      const run = cur.def.bolt || type === 'mg' ? 0 : cycle > 0.67 ? (1 - cycle) / 0.33 : cycle / 0.67, open = Math.max(boltPull, run, type === 'pistol' && (st.reload ? st.reload.empty && st.reload.t < 0.86 : st.empty) ? 0.92 : 0);
      bolt.o.position.z += open * (cur.def.bolt ? 0.09 : type === 'pistol' ? 0.034 : type === 'smg' ? 0.075 : 0.05);
      if (cur.def.bolt) bolt.o.rotation.z += boltTurn * 1.1;
      if (toggle) toggle.o.rotation.x += open * 1.25;
    }

    pose.updateMatrix();
    handR.applyMatrix4(pose.matrix); handL.applyMatrix4(pose.matrix);
    handR.y -= 0.012 + (type === 'rifle' ? 0.014 * ads : 0); handL.y -= 0.012;
    if (type === 'pistol' && armsFor) { handR.y -= 0.03; handL.y -= 0.042; } // real hands are bigger: keep the sights clear

    // grenade: gun hand drops away, left hand holds the pin, right hand throws
    if (st.grenade) {
      const { phase, t } = st.grenade;
      const up = phase === 'pin' ? smooth(t * 2) : 1;
      const wind = phase === 'pin' ? smooth(t * 1.4 - 0.4) : phase === 'hold' ? 1 : 1 - smooth(t * 3);
      const thr = phase === 'throw' ? smooth(t * 2.4) : 0;
      handR.set(0.16 + wind * 0.03 - thr * 0.12, -0.42 + up * 0.3 + wind * 0.04 - (phase === 'throw' ? smooth(t * 2 - 0.8) * 0.4 : 0), -0.36 + wind * 0.07 - thr * 0.25);
      const pin = phase === 'pin' ? kf(t, [[0, 0], [0.4, 1], [0.6, 1], [1, 0]]) : 0;
      handL.set(-0.2 + pin * 0.32, -0.45 + pin * 0.34, -0.3 - pin * 0.05);
      if (nade) {
        nade.visible = phase !== 'throw' || t < 0.28;
        nade.position.copy(handR).add(tmp.set(0, 0.03, -0.012)); nade.rotation.set(0.25 - thr * 1.1 + wind * 0.2, 0, -0.15);
      }
    }
    const G = armsFor && ctx.models.grips, grip = G?.GRIPS[cur.id];
    if (grip && !st.grenade) {
      const by = cur.toggle || bolt; if (by) knobSpot.copy(cur.knob).applyEuler(by.o.rotation).add(by.o.position).add(cur.holder.position);
      hold(armR, 1, grip.R, [[knobSpot, toBolt, TO_BOLT, PINCH_AT, G.PINCH], [clipSpot, toClip, TO_CLIP, PINCH_AT, G.PINCH]], type === 'rifle' || cur.id === 'mors' ? ads : 0); // aiming, the eye is so close behind this hand that it would hide the view: lower
      hold(armL, -1, grip.L, [[magSpot, toMag, type === 'pistol' ? TO_PISTOL : NO_TURN, FIST_AT, G.FIST], [knobSpot, leftToBolt, LEFT_BOLT, PINCH_AT, G.PINCH]]);
    } else if (grip) for (const [arm, s, at, elbow, q] of [[armR, 1, handR, elbowR, G.GRIPS.p08.R.turn], [armL, -1, handL, elbowL, G.GRIPS.p08.L.turn]]) { // round a grenade, or at its cord
      real.turn.fromArray(q); if (s > 0) real.turn.premultiply(real.by.setFromEuler(real.e.set(0.15 + (nade ? nade.rotation.x : 0), 0, 0.1)));
      if (s > 0 && nade) { nade.quaternion.copy(real.turn).multiply(real.way.set(-Math.SQRT1_2, 0, 0, Math.SQRT1_2)); nade.position.copy(at).add(tmp2.set(0, 0.012, 0).applyQuaternion(nade.quaternion)); } // it stands in the fist
      real.at.set(FIST_AT[0] * -s, FIST_AT[1], FIST_AT[2]).applyQuaternion(real.turn).negate().add(at); const { place, fingers } = arm.children[0].userData; place(real.at, real.turn, elbow); fingers.pose(s > 0 && !(st.grenade.phase === 'throw' && st.grenade.t > 0.3) ? G.FIST : s > 0 ? G.LOOSE : G.PINCH);
    } else { placeArm(armR, handR, elbowR); placeArm(armL, handL, elbowL); }

    flashTime -= dt; flash.visible = flashTime > 0;
    const through = !!st.scoped;
    pose.visible = armR.visible = armL.visible = !through; scope.visible = through;
    if (through) {
      ctx.renderer.getSize(size); const u = scope.material.uniforms;
      u.aspect.value = size.x / size.y;
      u.shade.value.set(lagX * 0.12 + bobX * 6, -lagY * 0.12 + bobY * 6 - kick * 1.5);
    }
    root.updateMatrixWorld(true);
  }

  function clear() {
    for (let i = 0; i < CASES; i++) { shells[i].life = 0; cases.setMatrixAt(i, none); }
    cases.instanceMatrix.needsUpdate = true;
    kick = kickV = roll = cycle = side = 0; lastYaw = null; flash.visible = false; showGrenade(null);
  }

  const api = { root, show, showGrenade, fired, eject, muzzleWorld, update, dress, clear };
  root.userData.view = api; // for test pictures
  return api;
}
