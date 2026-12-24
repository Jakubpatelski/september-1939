// A tank whose crew has run. It stands empty until the player gets in (E) or, after a while, Polish soldiers take it over.
// Three more grenades destroy it. Only Poles can take one: for a German player it is something to blow up in time.
const rand = (a, b) => a + Math.random() * (b - a);
const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const HEALTH = 140, CREW_AFTER = 22, CREW_REACH = 16;
const GUN = { id: 'tank_gun', name: 'Tank gun', mag: 10, gap: 0.24, reload: 2.6, spread: 0.004 };
const MG = { id: 'mg34', name: 'Tank machine gun', mag: 50, gap: 0.075, reload: 3.2, spread: 0.012 };
const DRIVE = { ahead: 6.5, back: 3, gain: 1.6, turn: 0.95, turret: 1.9, radius: 1.5 };
const SLIP = [-0.16, 0.3]; // how far the gun can look down and up

export function createCaptured(ctx, { model, hitBox, place, onLeft, onWreck, miss = 1.5, name = 'Captured tank', crewAfter = CREW_AFTER }) {
  const { THREE } = ctx, p = model.position, [w, h, l] = model.userData.size.toArray();
  const turret = model.getObjectByName('turret'), gun = model.getObjectByName('gun'), muzzle = model.getObjectByName('muzzle');
  const from = new THREE.Vector3(), aim = new THREE.Vector3(), way = new THREE.Vector3(), eye = new THREE.Vector3();
  const velocity = new THREE.Vector3();
  let state = 'empty', told = false, idle = 0, free = null, sound = null, speed = 0, inside = 0, tipFor = 0, squash = 0;
  let foe = null, sure = 0, burst = 0, wait = 2, look = 0, facing = model.rotation.y;
  const arms = [GUN, MG].map((d) => ({ d, left: d.mag, wait: 0, load: 0 })); let chosen = 0;
  model.rotation.order = 'YXZ';

  const self = {
    id: 'captured', name, side: 'poland', armored: true, alive: true, health: ctx.side === 'poland' ? HEALTH : 90, position: p, hitBox, model,
    takeDamage(amount, info = {}) {
      if (!self.alive || !info.explosion || info.from?.side === 'poland') return;
      self.health -= amount;
      if (state === 'player') { ctx.player.shake?.(0.5); ctx.events.emit('actor:damaged', { actor: ctx.player, amount, from: info.from, at: info.at }); }
      if (self.health <= 0) wreck();
    },
    get hud() {
      const a = arms[chosen], first = tipFor < 9;
      return { id: a.d.id, name: a.d.name, ammo: a.left, reserve: '', magSize: a.d.mag, grenades: 0, spread: a.d.spread, reloading: a.load > 0, aimProgress: 0, prompt: first ? 'Get out.  1 gun, 2 machine gun' : null };
    },
    get share() { return Math.max(0, self.health / HEALTH); },
    drive, camera, out,
  };

  const block = () => { place(); free = ctx.map.addObstacle?.(hitBox.clone()); };
  const unblock = () => { free?.(); free = null; };
  const engine = (on) => { if (on) sound ||= ctx.fx?.loop?.('engine', model, { gain: 0.9 }); else { sound?.stop?.(0.5); sound = null; } };
  const world = () => model.rotation.y + (turret?.rotation.y || 0);
  const say = (title, text, tone) => ctx.events.emit('mission:message', { title, text, tone });

  function wreck() {
    self.alive = false; const mine = state === 'player'; if (mine) out();
    engine(false); unblock(); model.rotation.x = 0;
    onWreck();
    if (mine) say('The tank is burning', 'You got out just in time.', 'bad');
  }

  // ---------- the player inside ----------

  function board() {
    const q = ctx.player; state = 'player'; unblock(); engine(true); inside = 0; speed = 0;
    q.vehicle = self; q.crouching = q.prone = false; q.board = false; q.velocity.set(0, 0, 0); q.yaw = world(); q.pitch = 0; q.position.copy(p); onLeft();
    if (!told) say('You have taken the tank', 'Drive with W A S D. Fire as with any gun. E gets you out.', 'good');
    told = true;
  }
  // Beside the hull, else behind or in front of it, wherever a man can stand.
  function out() {
    const q = ctx.player; if (q.vehicle !== self) return;
    q.vehicle = null; speed = 0; state = 'empty'; idle = 0; engine(false);
    const s = Math.sin(model.rotation.y), c = Math.cos(model.rotation.y);
    let at = null;
    for (const [x, z] of [[-w / 2 - 0.7, 0], [w / 2 + 0.7, 0], [0, l / 2 + 0.8], [0, -l / 2 - 0.8], [-w / 2 - 1.5, 1.5], [w / 2 + 1.5, 1.5]]) {
      const X = p.x + x * c + z * s, Z = p.z - x * s + z * c, Y = ctx.map.groundHeight(X, Z);
      if (Math.abs(Y - p.y) < 1.5 && !ctx.physics.blocked(X, Y, Z, 0.36, 1.8, 0.45)) { at = [X, Y, Z]; break; }
    }
    if (at) q.position.set(...at); else q.position.set(p.x, p.y + h, p.z); // walled in: onto the roof
    q.velocity.set(0, 0, 0); q.pitch = 0;
    if (self.alive) block();
  }

  // Called by core instead of walking. A and D turn the hull, and the view with it.
  function drive(dt) {
    const { input, player: q } = ctx, on = (a) => (input.isDown(a) ? 1 : 0);
    inside += dt; tipFor += dt;
    if (inside > 0.4 && input.wasPressed('use')) { out(); return; }
    const go = on('forward') - on('back'), steer = on('left') - on('right');
    const want = go > 0 ? DRIVE.ahead : go < 0 ? -DRIVE.back : 0;
    speed += (want - speed) * (1 - Math.exp(-dt * (go ? DRIVE.gain : 3)));
    const swing = steer * DRIVE.turn * dt * (go < 0 ? -1 : 1); model.rotation.y += swing; q.yaw += swing;
    q.pitch = Math.max(SLIP[0], Math.min(SLIP[1], q.pitch));
    const s = Math.sin(model.rotation.y), c = Math.cos(model.rotation.y), x0 = p.x, z0 = p.z;
    velocity.set(-s * speed, velocity.y, -c * speed);
    ctx.physics.moveBody(p, velocity, dt, { radius: DRIVE.radius, height: 2, step: 0.55 });
    const edge = (ctx.map.bounds?.max ?? 99) - 3; p.x = Math.max(-edge, Math.min(edge, p.x)); p.z = Math.max(-edge, Math.min(edge, p.z));
    const went = Math.hypot(p.x - x0, p.z - z0) / Math.max(dt, 1e-3); if (went < Math.abs(speed) * 0.4) speed *= 1 - Math.min(1, dt * 6); // against a wall
    const nose = ctx.map.groundHeight(p.x - s * l * 0.4, p.z - c * l * 0.4), tail = ctx.map.groundHeight(p.x + s * l * 0.4, p.z + c * l * 0.4);
    model.rotation.x += (Math.max(-0.35, Math.min(0.35, Math.atan2(nose - tail, l * 0.8))) - model.rotation.x) * Math.min(1, dt * 5);
    place();
    q.position.copy(p); q.velocity.copy(velocity).setY(0); q.moving = !!go; q.sprinting = false; q.onGround = true;
    if ((squash -= dt) <= 0) { squash = 0.1; runOver(s, c); }

    turnTurret(q.yaw, dt, DRIVE.turret); if (gun) gun.rotation.x = q.pitch - model.rotation.x;
    if (input.wasPressed('slot1')) chosen = 0; if (input.wasPressed('slot2')) chosen = 1;
    for (const a of arms) { a.wait -= dt; if (a.load > 0 && (a.load -= dt) <= 0) a.left = a.d.mag; }
    const a = arms[chosen];
    if (input.wasPressed('reload') && a.left < a.d.mag && !a.load) a.load = a.d.reload;
    if (input.isDown('fire') && a.wait <= 0 && !(a.load > 0) && Math.abs(turn(world(), q.yaw)) < 0.09) shoot(a, q);
  }
  function runOver(s, c) {
    for (const a of [...(ctx.ai?.actors || []), ...(ctx.civilians?.actors || [])]) {
      if (!a.alive || Math.abs(a.position.y - p.y) > 1.5) continue;
      const dx = a.position.x - p.x, dz = a.position.z - p.z, x = dx * c - dz * s, z = dx * s + dz * c;
      if (Math.abs(x) > w / 2 + 0.25 || Math.abs(z) > l / 2 + 0.3) continue;
      if (a.side === 'germany' && Math.abs(speed) > 1.5) a.takeDamage(300, { from: ctx.player, at: p.clone(), weaponId: 'tank' });
      else { const k = (Math.sign(x) || 1) * (w / 2 + 0.35) - x; a.position.x += k * c; a.position.z -= k * s; } // his own side and civilians step aside
    }
  }
  function shoot(a, q) {
    a.wait = a.d.gap; if (--a.left <= 0) a.load = a.d.reload;
    // At whatever the middle of the view is on.
    const view = q.getAim(), hit = ctx.map.raycast(view.origin, view.dir, 260); let far = hit?.distance ?? 260;
    muzzle.getWorldPosition(from); aim.copy(view.origin).addScaledVector(view.dir, Math.max(8, far));
    way.copy(aim).sub(from).normalize(); way.x += rand(-1, 1) * a.d.spread; way.y += rand(-1, 1) * a.d.spread; way.z += rand(-1, 1) * a.d.spread; way.normalize();
    if (a.d === MG) ctx.weapons.fire(q, 'mg34', from.clone(), way.clone()); else { shell(q); q.shake?.(0.1); }
  }
  function shell(shooter) {
    // A shell also goes off against a man or a vehicle in its way, not only against walls.
    const hit = ctx.map.raycast(from, way, 200); let d = hit ? hit.distance : 200;
    for (const a of [...(ctx.ai?.actors || []), ...(ctx.bystanders || []), ...(shooter === ctx.player ? [] : [ctx.player])]) {
      if (!a?.alive || a === self || a.side === 'poland') continue;
      eye.copy(a.position).setY(a.position.y + (a.prone ? 0.3 : 1)).sub(from); const t = eye.dot(way); if (t < 2 || t > d) continue;
      if (eye.addScaledVector(way, -t).length() < (a.hitBox ? 1.6 : 0.7)) d = t;
    }
    ctx.fx?.visuals?.muzzle?.(from, way, { size: 2.2 }); ctx.fx?.play?.('cannon', from, { gain: 0.45, rate: 1.7 });
    if (!hit && d >= 200) return;
    const at = from.clone().addScaledVector(way, d);
    ctx.fx?.visuals?.tracer?.(from.clone(), at, { bright: true });
    ctx.weapons?.explode?.(at, { radius: 2.6, damage: shooter === ctx.player ? 75 : 55, shooter, weaponId: 'tank_gun' });
  }
  function turnTurret(to, dt, pace) { if (turret) { const d = turn(world(), to); turret.rotation.y += Math.max(-pace * dt, Math.min(pace * dt, d)); } }
  // The commander's head, out of the hatch: over the gun, with the front of the tank in view.
  function camera(out3) { const y = ctx.player.yaw; return out3.set(p.x + Math.sin(y) * 0.55, p.y + h + 0.62, p.z + Math.cos(y) * 0.55); }

  // ---------- Polish soldiers inside ----------

  function crewUp() {
    const men = (ctx.ai?.actors || []).filter((a) => a.alive && a.side === 'poland' && a.missionRole !== 'squad' && Math.hypot(a.position.x - p.x, a.position.z - p.z) < CREW_REACH);
    if (!men.length) return;
    const man = men.sort((a, b) => a.position.distanceTo(p) - b.position.distanceTo(p))[0];
    man.alive = false; ctx.ai.remove?.(man); // he is inside now, not dead: nobody is told that he fell
    state = 'crew'; engine(true); onLeft();
    say(ctx.side === 'poland' ? 'Our men have taken the tank' : 'The Poles have taken the tank', ctx.side === 'poland' ? 'They are turning its gun on the Germans.' : 'Destroy it with grenades, or stay out of its sight.', ctx.side === 'poland' ? 'good' : 'bad');
  }
  function sees(a) { eye.copy(p).setY(p.y + h); way.set(a.position.x, a.position.y + (a.prone ? 0.3 : 1), a.position.z).sub(eye); const d = way.length(); if (d < 5 || d > 75) return false; const hit = ctx.map.raycast(eye, way.divideScalar(d), d); return !hit || hit.distance > d - 0.4; }
  function crew(dt) {
    if ((look -= dt) <= 0) {
      look = 0.5; const men = (ctx.ai?.actors || []).filter((a) => a.alive && a.side === 'germany').concat((ctx.bystanders || []).filter((a) => a.alive && (a.id === 'tank' || a.id === 'sdkfz222'))), q = ctx.player; if (q?.alive && q.side === 'germany') men.push(q);
      const next = men.map((a) => [a.position.distanceTo(p) + (a === q ? 14 : 0) - (a === foe ? 10 : 0), a]).sort((a, b) => a[0] - b[0]).slice(0, 7).find(([, a]) => sees(a))?.[1] || null;
      if (next !== foe) { foe = next; sure = 0; }
    }
    if (foe) facing = Math.atan2(p.x - foe.position.x, p.z - foe.position.z);
    turnTurret(facing, dt, 1.2);
    if (!foe || (wait -= dt) > 0) return;
    if (!burst) { const off = foe === ctx.player ? [5.5, 3, 1.8][sure] ?? miss : 1.4, a = Math.random() * 6.28; sure++; aim.set(foe.position.x + Math.cos(a) * off, foe.position.y + 0.8, foe.position.z + Math.sin(a) * off); burst = 4; wait = 1; return; }
    if (Math.abs(turn(world(), facing)) > 0.12) { wait = 0.15; return; }
    burst--; wait = burst ? 0.24 : rand(3.5, 5); muzzle.getWorldPosition(from); way.copy(aim).sub(from).normalize(); shell(self);
  }

  block();
  return {
    self,
    get empty() { return self.alive && state === 'empty'; },
    update(dt) {
      const q = ctx.player;
      if (!self.alive) return;
      const near = ctx.side === 'poland' && state !== 'player' && (state === 'crew' || idle > 0.4) && q.alive && !q.vehicle && hitBox.distanceToPoint(q.position) < 1.7;
      if (q.board === self || near) q.board = near ? self : false;
      if (near && ctx.input.wasPressed('use')) return board();
      if (state === 'empty') { idle += dt; if (idle > crewAfter && (look -= dt) <= 0 && !(ctx.side === 'poland' && hitBox.distanceToPoint(q.position) < 12)) { look = 1; crewUp(); } } // the player goes first when he is close
      else if (state === 'crew') crew(dt);
    },
    leave() { if (ctx.player.vehicle === self) out(); if (ctx.player.board === self) ctx.player.board = false; self.alive = false; engine(false); unblock(); model.rotation.x = 0; },
  };
}
