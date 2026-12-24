// The people of the city. They hide in yards, doorways and cellars, run when shells land near them, and can be killed
// by anyone's bullets and explosions. No soldier aims at them. Only maps with `civilians` have any.
//   ctx.civilians.actors                    everyone who is outside
//   event civilian:voice { kind, voice, position, object3D }   kind: scream | run | hide | plane | soldier | plead | death, voice: woman | man
// The missions part decides what it costs to kill one.
const COUNT = { high: 10, medium: 9, low: 7 };
const RADIUS = 0.3, RUN = 4.1, CROUCHED = 0.45; // metres, metres per second, speed left when wounded
const VOICE_GAP = 4, VOICE_RANGE = 30;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[(Math.random() * list.length) | 0];
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function create(ctx) {
  const { THREE, events } = ctx;
  const actors = [], bystanders = (ctx.bystanders ||= []);
  let spots = [], waiting = [], quiet = 0, cry = 6, pathFree = true, serial = 0;

  // ---------- who and where ----------

  function begin() {
    clear();
    spots = (ctx.map?.civilians?.spots || []).map(([kind, x, z]) => ({ kind, position: new THREE.Vector3(x, ctx.map.groundHeight(x, z), z), taken: null }));
    if (!spots.length) return;
    // Most of them near where the battle starts, so that they are met and heard.
    const p = ctx.player?.position || { x: 0, z: 0 }, open = spots.filter((s) => s.kind !== 'cellar').map((s) => [flat(s.position, p) + rand(0, 45), s]).sort((a, b) => a[0] - b[0]).map((e) => e[1]);
    for (const s of open.slice(0, COUNT[ctx.settings?.quality] ?? COUNT.high)) person(s, s);
  }

  function clear() {
    for (const c of actors) remove(c, false);
    actors.length = 0; waiting = []; spots = []; quiet = 0;
  }

  function remove(c, splice = true) {
    if (c.spot) c.spot.taken = null;
    c.model?.dispose?.(); c.object3D.removeFromParent();
    const i = bystanders.indexOf(c); if (i >= 0) bystanders.splice(i, 1);
    if (splice) actors.splice(actors.indexOf(c), 1);
  }

  function person(at, spot, variant = serial % 4) {
    const model = ctx.models?.civilian?.({ variant });
    if (!model) return null;
    const c = {
      id: `civilian-${++serial}`, name: 'Civilian', side: 'civilian', voice: variant % 2 ? 'woman' : 'man', variant, model, object3D: model.object3D,
      position: at.position.clone(), velocity: new THREE.Vector3(), health: 55, alive: true, crouching: false,
      spot: null, path: null, step: 0, wantsPath: false, delay: 0, yaw: rand(-3, 3), fear: rand(0, 0.4), rest: rand(20, 60), look: rand(0, 0.5), stuck: 0, dead: 0,
      takeDamage(amount, info = {}) { hurt(c, amount, info); },
    };
    c.object3D.userData.actor = c;
    actors.push(c); bystanders.push(c); ctx.scene.add(c.object3D);
    settle(c, spot);
    return c;
  }

  function settle(c, spot) {
    if (c.spot && c.spot !== spot) c.spot.taken = null;
    c.spot = spot; spot.taken = c;
    c.path = null; c.velocity.set(0, 0, 0); c.rest = rand(25, 70);
  }

  // ---------- harm and fear ----------

  function hurt(c, amount, info) {
    if (!c.alive || !(amount > 0)) return;
    c.health -= amount;
    events.emit('actor:damaged', { actor: c, amount, from: info.from || null });
    if (c.health > 0) { flee(c, info.point || c.position, 0.1); return; }
    c.alive = false; c.velocity.set(0, 0, 0); c.path = null;
    if (c.spot) { c.spot.taken = null; c.spot = null; }
    speak(c, 'death', true);
    c.model.play('die');
    events.emit('actor:killed', { actor: c, by: info.from || null, headshot: !!info.headshot });
    for (const o of actors) if (o !== c && o.alive && flat(o.position, c.position) < 14) flee(o, c.position, rand(0.2, 0.8));
  }

  // Look for another place to hide, away from the danger. The path is worked out later, one a frame.
  function flee(c, from, delay = 0) {
    c.fear = 1;
    if (c.path || c.wantsPath) return;
    if (c.spot) c.spot.taken = null;
    const free = spots.filter((s) => s !== c.spot).filter((s) => !s.taken && flat(s.position, c.position) > 4 && flat(s.position, c.position) < 60);
    if (!free.length) { if (c.spot) c.spot.taken = c; return; }
    const cost = (s) => flat(s.position, c.position) - flat(s.position, from) * 1.3 + (s.kind === 'cellar' ? 4 : 0) + (s.position.x * c.position.x < 0 ? 35 : 0) + soldiersNear(s.position, 9) * 10 + Math.random() * 14;
    const spot = free.reduce((a, b) => (cost(b) < cost(a) ? b : a));
    c.spot = spot; spot.taken = c; c.wantsPath = true; c.delay = delay;
    speak(c, delay > 0.15 ? 'scream' : 'run');
  }

  function soldiersNear(p, r, side) {
    let n = 0;
    for (const a of ctx.ai?.actors || []) if (a.alive && (!side || a.side === side) && flat(a.position, p) < r) n++;
    if (ctx.player?.alive && (!side || ctx.side === side) && flat(ctx.player.position, p) < r) n++;
    return n;
  }

  function speak(c, kind, now = false) {
    const ear = ctx.player?.position;
    if (!ear || (!now && quiet > 0) || flat(c.position, ear) > VOICE_RANGE) return;
    quiet = VOICE_GAP;
    events.emit('civilian:voice', { kind, voice: c.voice, position: c.position.clone().setY(c.position.y + (c.crouching ? 0.9 : 1.6)), object3D: c.object3D });
  }

  const playing = () => ctx.state === 'playing' && actors.length > 0;
  events.on('grenade:exploded', ({ position, radius = 7 }) => {
    if (!playing()) return;
    for (const c of actors) {
      if (!c.alive) continue;
      const d = flat(c.position, position);
      if (d < radius + 9) flee(c, position, rand(0.15, 0.7)); else if (d < 40) c.fear = Math.max(c.fear, 0.8);
    }
  });
  events.on('weapon:fired', ({ origin, end }) => {
    if (!playing() || !end) return;
    for (const c of actors) {
      if (!c.alive || c.path) continue;
      if (flat(c.position, end) < 3.5 || flat(c.position, origin) < 7) { if (c.fear < 0.5) speak(c, 'hide'); c.fear = 1; }
    }
  });
  events.on('scene:start', ({ kind }) => {
    if (!playing() || kind !== 'bombers' || !ctx.player) return;
    const c = actors.filter((a) => a.alive).sort((a, b) => flat(a.position, ctx.player.position) - flat(b.position, ctx.player.position))[0];
    if (c) speak(c, 'plane', true);
  });

  // ---------- every frame ----------

  const to = new THREE.Vector3();
  function walk(c, dt) {
    while (c.step < c.path.length && flat(c.path[c.step], c.position) < (c.step === c.path.length - 1 ? 0.3 : 0.6)) c.step++;
    if (c.step >= c.path.length) return arrive(c);
    to.copy(c.path[c.step]).sub(c.position).setY(0).normalize();
    const speed = RUN * (c.health < 35 ? CROUCHED + 0.2 : 1), k = 1 - Math.exp(-9 * dt), x = c.position.x, z = c.position.z;
    let sx = 0, sz = 0; // round whoever is in the way
    for (const a of [ctx.player, ...(ctx.ai?.actors || []), ...actors]) {
      if (!a?.alive || a === c) continue;
      const dx = x - a.position.x, dz = z - a.position.z, l = Math.hypot(dx, dz); if (l > 2.4 || l < 0.01) continue;
      const ahead = -(dx * to.x + dz * to.z), side = dz * to.x - dx * to.z; if (ahead < 0 || Math.abs(side) > 0.85) continue;
      const push = (Math.abs(side) < 0.12 ? 1 : Math.sign(side)) * (0.95 - Math.abs(side)) * 2.6 * (1 - ahead / 2.8);
      sx -= to.z * push; sz += to.x * push;
    }
    c.velocity.x += (to.x * speed + sx - c.velocity.x) * k; c.velocity.z += (to.z * speed + sz - c.velocity.z) * k;
    ctx.physics.moveBody(c.position, c.velocity, dt, { radius: RADIUS, height: 1.7, step: 0.45 });
    turn(c, Math.atan2(-to.x, -to.z), dt, 9);
    // Held up by something new, such as a wreck: try to reach another place.
    c.stuck = Math.hypot(c.position.x - x, c.position.z - z) < speed * dt * 0.25 ? c.stuck + dt : 0;
    if (c.stuck > 1.2) { c.stuck = 0; c.path = null; c.velocity.set(0, 0, 0); flee(c, c.position, 0.3); }
  }

  function arrive(c) {
    c.path = null; c.velocity.set(0, 0, 0); c.rest = rand(25, 70); c.yaw += Math.PI; // back to the wall
    if (c.spot?.kind !== 'cellar') { speak(c, 'hide'); return; }
    waiting.push({ spot: c.spot, variant: c.variant, left: rand(25, 50) }); // down into the shelter, back up later
    remove(c);
  }

  const inStreet = (p) => !spots.some((s) => flat(s.position, p) < 2.5);

  function turn(c, yaw, dt, rate) { const d = Math.atan2(Math.sin(yaw - c.yaw), Math.cos(yaw - c.yaw)); c.yaw += Math.max(-rate * dt, Math.min(rate * dt, d)); }

  // Make room for a soldier who comes to the same place.
  function giveWay(c, dt) {
    c.velocity.set(0, 0, 0);
    for (const a of [ctx.player, ...(ctx.ai?.actors || [])]) {
      if (!a?.alive) continue;
      const dx = c.position.x - a.position.x, dz = c.position.z - a.position.z, d = Math.hypot(dx, dz);
      if (d < 0.8 && d > 0.01) { c.velocity.x += (dx / d) * 1.4; c.velocity.z += (dz / d) * 1.4; }
    }
    if (c.velocity.lengthSq() > 0.01) ctx.physics.moveBody(c.position, c.velocity, dt, { radius: RADIUS, height: 1.2, step: 0.45 });
  }

  function hide(c, dt) {
    giveWay(c, dt);
    if ((c.look -= dt) <= 0) {
      c.look = 0.5;
      const p = ctx.player, near = p?.alive && flat(p.position, c.position) < 6 && Math.abs(p.position.y - c.position.y) < 2;
      const german = soldiersNear(c.position, 6, 'germany') > 0;
      if (near && !c.met) speak(c, ctx.side === 'germany' ? 'plead' : 'soldier');
      c.met = near; c.surrender = german;
      if (near) c.faces = Math.atan2(c.position.x - p.position.x, c.position.z - p.position.z);
    }
    if (c.met) turn(c, c.faces, dt, 3);
    c.fear = Math.max(0, c.fear - dt * 0.07);
    if ((c.rest -= dt) <= 0) { c.rest = rand(25, 70); if (inStreet(c.position) || Math.random() < 0.5) flee(c, c.position, 0.05); }
    c.crouching = c.fear > 0.15 || c.spot?.kind !== 'stand';
    c.model.play(c.crouching ? 'crouch' : 'idle');
    c.model.hands(c.surrender && c.met ? 'up' : c.fear > 0.15 ? 'head' : 'chest');
  }

  function update(dt) {
    if (!actors.length && !waiting.length) return;
    quiet -= dt; pathFree = true;
    if ((cry -= dt) <= 0) { // someone close by cannot keep quiet
      cry = rand(8, 14);
      const p = ctx.player?.position, c = p && actors.filter((a) => a.alive && a.fear > 0.1).sort((a, b) => flat(a.position, p) - flat(b.position, p))[0];
      if (c) speak(c, flat(c.position, p) < 13 && Math.random() < 0.5 ? 'hide' : 'scream');
    }
    for (const c of [...actors]) {
      if (!c.alive) { c.dead += dt; if (c.dead > 60) remove(c); continue; }
      if (c.wantsPath && (c.delay -= dt) <= 0 && pathFree) {
        pathFree = false; c.wantsPath = false;
        c.path = ctx.map.findPath(c.position, c.spot.position, ctx.ai?.crossfire?.()); c.step = 0; c.stuck = 0; // round the shooting
        if (!c.path?.length) { c.path = null; c.rest = 1; }
      }
      if (c.path) { c.crouching = false; c.model.play('run'); c.model.hands(c.fear > 0.6 ? 'head' : 'down'); walk(c, dt); } else hide(c, dt);
      c.object3D.position.copy(c.position); c.object3D.rotation.y = c.yaw;
    }
    for (let i = waiting.length - 1; i >= 0; i--) {
      const w = waiting[i];
      if ((w.left -= dt) > 0 || w.spot.taken || !ctx.player || flat(ctx.player.position, w.spot.position) < 25) continue;
      waiting.splice(i, 1);
      const c = person(w.spot, w.spot, w.variant); if (c) flee(c, c.position, 0.05);
    }
  }

  return { actors, update, reset: clear, begin };
}
