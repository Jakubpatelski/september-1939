// The short scenes between the last shot and the result card, played by the game's own soldiers.
// Won: the player's side cheers and talks. Lost: the player lies on the ground while the other side celebrates.
// ui calls play(result, done); done() is called once, when the scene is over, skipped or has failed.
import { findStage } from './stage.js';
import { createOverlay } from './overlay.js';
import { win, lose } from './scripts.js';

const GUNS = { poland: ['wz29', 'wz29', 'mors', 'wz29', 'wz28', 'wz29'], germany: ['kar98k', 'mp38', 'kar98k', 'kar98k', 'mg34', 'kar98k'] };
const HELD = new Set(['player', 'weapons', 'ai', 'civilians', 'missions']); // these stand still during a scene
const VOICES = { poland: [1, 2], germany: [0, 1] }; // who recorded the lines, see fx/lines.js
const WALK = 1.7, RUN = 4.4;
const ease = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };

export function create(ctx) {
  const { THREE } = ctx;
  const overlay = createOverlay(ctx, () => finish());
  const eye = new THREE.Vector3(), look = new THREE.Vector3(), mouth = new THREE.Vector3();
  let scene = null; // the running scene

  function play(result, done) {
    clear();
    // Being relieved of duty for killing civilians is nothing to celebrate, for either side.
    if (result.cause === 'civilians') return done();
    try {
      const own = ctx.side, winners = result.won ? own : own === 'poland' ? 'germany' : 'poland';
      scene = { done, script: (result.won ? win : lose)(), winners, own, t: 0, next: 0, cast: new Map(), stage: null, over: false, gun: ctx.weapons?.playerState?.id };
      overlay.open(own);
    } catch (err) { if (scene) fail(err); else { console.error('[endings]', err); done(); } }
  }

  // Behind the black: put the battle away and bring on the cast.
  function build() {
    const s = scene;
    ctx.missions?.settle?.();
    ctx.weapons?.reset?.();
    ctx.player.showViewModel(false);
    s.stage = findStage(ctx);
    const { origin } = s.stage;
    ctx.fx?.tidy?.(); // no lumps of earth right in front of the camera
    if (s.script.cast.me) for (const [x, z, r] of [[0, 0.2, 2.6], [1.6, 2.8, 2]]) { toWorld(x, 0, z, eye); ctx.map?.flatten?.(eye.x, eye.z, r); } // tall grass would hide the man on the ground
    s.hidden = [];
    const hide = (a) => { if (a.object3D?.visible) { a.object3D.visible = false; s.hidden.push(a.object3D); } };
    for (const a of ctx.ai?.actors || []) if (a.alive || a.position.distanceTo(origin) < 7) hide(a);
    for (const a of ctx.civilians?.actors || []) if (a.position.distanceTo(origin) < 14) hide(a);
    let n = Math.floor(Math.random() * 3);
    for (const [id, part] of Object.entries(s.script.cast)) {
      const side = part.fallen ? s.own : s.winners;
      const model = ctx.models.soldier(side, { variant: n++ % 3, weapon: part.fallen && !/granat|wz33/.test(s.gun || '') && s.gun || GUNS[side][n % GUNS[side].length] });
      const man = { model, x: part.at[0], z: part.at[1], yaw: 0, face: part.face || [0, 9], path: null };
      ctx.scene.add(model.object3D);
      place(man);
      model.object3D.rotation.y = man.yaw = heading(man);
      if (part.fallen) model.lie(0, 0.5); else model.act(part.act || '');
      s.cast.set(id, man);
    }
  }

  // Stage coordinates: x to the right and z towards the audience, in metres, as seen from the first camera.
  const toWorld = (x, y, z, out) => scene.stage.toWorld(x, y, z, out);
  function place(man) { const o = man.model.object3D; toWorld(man.x, 0, man.z, o.position); }
  function heading(man) { // models face -Z
    const [fx, fz] = man.face, a = Math.atan2(-(fx - man.x), -(fz - man.z));
    return a + scene.stage.yaw;
  }

  function walk(man, dt) {
    if (man.path) {
      const [x, z] = man.path.to, dx = x - man.x, dz = z - man.z, left = Math.hypot(dx, dz), step = man.path.speed * dt;
      if (left <= step) { man.x = x; man.z = z; man.model.act(man.path.then || ''); man.face = man.path.face || man.face; man.path = null; } else { man.x += dx / left * step; man.z += dz / left * step; }
      place(man);
    }
    const goal = man.path ? Math.atan2(-(man.path.to[0] - man.x), -(man.path.to[1] - man.z)) + scene.stage.yaw : heading(man);
    const turn = Math.atan2(Math.sin(goal - man.yaw), Math.cos(goal - man.yaw));
    man.yaw += Math.max(-5 * dt, Math.min(5 * dt, turn));
    man.model.object3D.rotation.y = man.yaw;
  }

  const CUES = {
    act: (id, name) => scene.cast.get(id).model.act(name),
    face: (id, at) => { scene.cast.get(id).face = at; },
    go: (id, to, { run = false, face, then } = {}) => { const m = scene.cast.get(id); m.path = { to, face, then, speed: run ? RUN : WALK }; if (!run) m.model.act(''); },
    say: (id, line, index, voice = 0) => {
      const o = scene.cast.get(id).model.object3D; mouth.copy(o.position); mouth.y += 1.65;
      const spoken = ctx.fx?.say?.(line, scene.winners, mouth, { index, voice: VOICES[scene.winners][voice] });
      if (spoken) overlay.say(scene.winners, spoken);
    },
    sound: (name, opts) => ctx.fx?.play?.(name, undefined, opts),
    muffle: (k) => ctx.fx?.audio?.muffle?.(k),
    eyes: (open, seconds) => overlay.eyes(open, seconds),
    black: (on, seconds) => overlay.black(on, seconds),
  };

  function film() {
    const { shots } = scene.script, t = scene.t;
    let shot = shots[0];
    for (const s of shots) if (t >= s.at) shot = s;
    const u = (t - shot.at) / shot.seconds, k = shot.linear ? Math.min(1, u) : ease(u), cam = ctx.camera, [a, b = a] = shot.from, [c, d = c] = shot.look;
    const mix = (p, q, i) => p[i] + (q[i] - p[i]) * k;
    toWorld(mix(a, b, 0), mix(a, b, 1), mix(a, b, 2), eye);
    toWorld(mix(c, d, 0), mix(c, d, 1), mix(c, d, 2), look);
    const w = shot.sway ?? 0.012; // a hand-held camera, or breathing
    eye.y += Math.sin(t * 1.5) * w; look.x += Math.sin(t * 0.9 + 1) * w * 2; look.y += Math.sin(t * 1.3) * w * 2;
    cam.position.copy(eye); cam.up.set(0, 1, 0); cam.lookAt(look);
    if (shot.roll) cam.rotateZ(shot.roll + Math.sin(t * 0.7) * 0.03);
    cam.fov = shot.fov || 50; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }

  function update(dt) {
    if (!scene || scene.over) return;
    try {
      const s = scene;
      s.t += dt;
      overlay.update(dt);
      if (!s.stage) { if (s.t < s.script.fade) return; build(); overlay.black(false, 0.7); ctx.fx?.audio?.duck?.(1); }
      const cues = s.script.cues;
      while (s.next < cues.length && cues[s.next][0] <= s.t) { const [, name, ...args] = cues[s.next++]; CUES[name](...args); }
      for (const man of s.cast.values()) if (!man.model.fallen) walk(man, dt);
      film();
      if (s.t >= s.script.seconds) finish();
    } catch (err) { fail(err); }
  }

  function fail(err) { console.error('[endings]', err); finish(); }

  function finish() {
    if (!scene || scene.over) return;
    scene.over = true;
    overlay.close();
    ctx.fx?.audio?.duck?.(0.5);
    scene.done();
  }

  // Also runs when a new battle starts or the player goes back to the menu.
  function clear() {
    if (!scene) return;
    scene.over = true; // the card that waited for this scene is no longer wanted
    overlay.close();
    for (const { model } of scene.cast.values()) model.dispose();
    for (const o of scene.hidden || []) o.visible = true;
    scene = null;
  }

  return { play, update, reset: clear, holds: (name) => !!scene && HELD.has(name), get running() { return !!scene && !scene.over; } };
}
