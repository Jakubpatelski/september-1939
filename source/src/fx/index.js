import { createAudio, SOUNDS, soundName } from './audio.js';
import { createVisuals, surfaceOf } from './visuals.js';
import { createShouts } from './shouts.js';

const BOLT = new Set(['kar98k', 'wz29', 'kar98k_scope', 'wz29_scope']), BELT = new Set(['mg34']), THROWN = new Set(['stielhandgranate', 'wz33']);
const FLASH = { kar98k: 1.15, wz29: 1.15, kar98k_scope: 1.2, wz29_scope: 1.2, mg34: 1.25, wz28: 1.2, mp38: 0.75, mors: 0.8, p08: 0.65, vis35: 0.65 };
const TRACER_EVERY = { mg34: 3, wz28: 3, mp38: 6, mors: 6 };
const pick = (list) => list[(Math.random() * list.length) | 0];

export async function create(ctx) {
  const { THREE, events } = ctx;
  const audio = createAudio(ctx), visuals = await createVisuals(ctx);
  const shouts = createShouts(ctx, audio);
  const later = [];
  let walkers = new WeakMap(), tracks = new WeakMap(), rounds = new WeakMap();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0);
  let now = 0, nextDistant = 2, nextBeat = 0, nextRicochet = 0, nextTick = 0, front = null;

  // Runs on game time, so a pause holds it.
  const after = (seconds, fn) => later.push({ at: now + seconds, fn });
  const isPlayer = (s) => !!s && (s === ctx.player || s.isPlayer);
  const chest = (s) => a.copy(s.position).setY(s.position.y + 1.1);
  // The player's own noises have no direction; everyone else's come from where they stand.
  const from = (s, name, opts) => { if (s) audio.play(name, isPlayer(s) || !s.position ? undefined : chest(s), opts); };

  function startAmbience() {
    front = [audio.loop('wind', null), audio.loop('front', null)];
  }

  events.on('weapon:fired', ({ shooter, weaponId, origin, dir, muzzle, end }) => {
    if (THROWN.has(weaponId)) return;
    const mine = isPlayer(shooter), start = muzzle || b.copy(origin).addScaledVector(dir, 0.8);
    visuals.muzzle(start, dir, { size: FLASH[weaponId] ?? 1, sprite: !mine });
    audio.play(weaponId, mine ? undefined : start, { gain: mine ? 0.85 : 0.75 });
    const n = (rounds.get(shooter) || 0) + 1;
    rounds.set(shooter, n);
    const stop = end || a.copy(origin).addScaledVector(dir, ctx.map?.raycast?.(origin, dir, 250)?.distance ?? 250);
    visuals.tracer(start, stop, { bright: n % (TRACER_EVERY[weaponId] || Infinity) === 0 });
    if (mine && !BOLT.has(weaponId)) after(0.45 + Math.random() * 0.15, () => audio.play('casing'));
  });

  events.on('weapon:bolt', ({ shooter }) => {
    from(shooter, 'bolt');
    if (isPlayer(shooter)) after(0.65, () => audio.play('casing'));
  });
  events.on('weapon:empty', ({ shooter }) => from(shooter, 'empty'));
  events.on('weapon:reload', ({ shooter, weaponId, stage = 'start' }) => {
    const belt = BELT.has(weaponId), bolt = BOLT.has(weaponId);
    const name = { start: 'reload_start', magout: 'mag_out', magin: belt ? 'belt_in' : 'mag_in', round: 'round_in', done: bolt ? null : 'charge' }[stage];
    if (name) from(shooter, name);
  });
  events.on('weapon:whiz', ({ position }) => audio.play('whizz', position));
  events.on('weapon:hit', ({ point, normal, material, target, shooter, killed, headshot }) => {
    // A sound without direction tells the player that the shot has landed, however far away.
    if (target && isPlayer(shooter) && !isPlayer(target) && target.side !== 'civilian' && !target.armored && (killed || now >= nextTick)) {
      nextTick = now + 0.07; if (headshot) audio.play('hit_head'); if (killed) audio.play('hit_kill'); else if (!headshot) audio.play('hit_tick');
    }
    const surface = surfaceOf(material);
    visuals.impact(target ? surface : material, point, normal, { decal: !target });
    audio.play(SOUNDS['impact_' + surface] ? 'impact_' + surface : 'impact_dirt', point);
    if ((surface === 'stone' || surface === 'metal') && now > nextRicochet && Math.random() < 0.3) { audio.play('ricochet', point); nextRicochet = now + 0.35; }
  });

  events.on('weapon:melee', ({ shooter }) => from(shooter, 'throw'));
  events.on('weapon:ammo', () => audio.play('ammo_pickup'));
  events.on('weapon:pickup', () => audio.play('gun_pickup'));

  events.on('grenade:pin', ({ shooter }) => from(shooter, 'pin'));
  events.on('grenade:throw', ({ shooter }) => from(shooter, 'throw'));
  events.on('grenade:bounce', ({ position, speed = 5 }) => audio.play('bounce', position, { gain: Math.min(1, speed / 7) }));
  events.on('grenade:exploded', ({ position, radius }) => explode(position, radius));

  function explode(position, radius = 7) {
    const floor = ctx.map?.groundHeight?.(position.x, position.z) ?? 0;
    visuals.explosion(position, { radius, ground: Math.abs(position.y - floor) < 1 });
    audio.play('explosion', position);
    const d = audio.listener.distanceTo(position);
    if (ctx.state === 'playing' && ctx.player?.alive !== false && d < radius * 1.3) {
      audio.muffle(1 - d / (radius * 1.7));
      if (d < radius * 0.8) audio.play('ear_ring', undefined, { gain: 1 - d / (radius * 1.2) });
    }
  }

  events.on('actor:damaged', ({ actor }) => { if (isPlayer(actor)) audio.play('hurt'); });
  events.on('actor:killed', ({ actor }) => { if (actor?.position) { const p = actor.position.clone(); after(0.45, () => audio.play('body_fall', isPlayer(actor) ? undefined : p)); } });
  events.on('objective:updated', ({ objective }) => { if (objective?.done) audio.play('objective'); });

  events.on('game:start', () => { audio.unlock(); audio.duck(1); });
  events.on('game:resume', () => { audio.unlock(); audio.duck(1); });
  events.on('game:pause', () => audio.duck(0.12));
  events.on('game:end', () => audio.duck(0.5));
  events.on('game:quit', () => audio.duck(0.25));
  events.on('settings:changed', () => audio.setVolume(ctx.settings?.volume ?? 0.8));
  audio.setVolume(ctx.settings?.volume ?? 0.8);

  // Footsteps come from how far each person has moved, so nobody has to send an event.
  function walk(actor, dt) {
    if (actor.vehicle) return;
    const p = actor.position;
    let w = walkers.get(actor);
    if (!w) walkers.set(actor, (w = { x: p.x, y: p.y, z: p.z, travelled: 0, speed: 0 }));
    const d = Math.hypot(p.x - w.x, p.z - w.z), airborne = Math.abs(p.y - w.y) > 0.12;
    w.x = p.x; w.y = p.y; w.z = p.z;
    if (!actor.alive || d > 1.5) { w.travelled = 0; return; } // over 1.5 m in a frame is a respawn
    if (actor.onGround === false || airborne) { w.air = true; return; }
    const mine = isPlayer(actor);
    if (w.air && mine) step(actor, 1.3);
    w.air = false;
    w.travelled += d; w.speed += (d / Math.max(dt, 0.001) - w.speed) * 0.2;
    const running = w.speed > 4.9 || actor.sprinting; // metres a second
    if (w.travelled < (running ? 1.25 : actor.prone ? 0.6 : actor.crouching ? 0.75 : 0.95)) return;
    w.travelled = 0;
    if (!mine && audio.listener.distanceToSquared(p) > 900) return;
    if (running && !mine && audio.listener.distanceToSquared(p) < 625) visuals.dust(p, { strength: 0.6, size: 0.45 });
    step(actor, (actor.prone ? 0.2 : actor.crouching ? 0.35 : running ? 1.15 : 0.75) * (mine ? 0.7 : 1));
  }
  // Lorries and tanks trail dust from both sides of the tail, more the faster they go.
  function trail(v, dt) {
    const p = v.position, box = v.hitBox; let t = tracks.get(v); if (!t) return void tracks.set(v, { x: p.x, z: p.z, gone: 0 });
    const dx = p.x - t.x, dz = p.z - t.z, d = Math.hypot(dx, dz), speed = d / Math.max(dt, 0.001); t.x = p.x; t.z = p.z; if (d < 0.001 || d > 2 || speed < 1.2 || (t.gone += d) < 0.9) return;
    t.gone = 0; const far = audio.listener.distanceTo(p); if (far > 130) return; const x = dx / d, z = dz / d, long = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2, wide = Math.min(box.max.x - box.min.x, box.max.z - box.min.z) / 2;
    for (const side of [-1, 1]) { a.set(p.x - x * long * 0.85 - z * side * wide * 0.75, 0, p.z - z * long * 0.85 + x * side * wide * 0.75); a.y = ctx.map?.groundHeight?.(a.x, a.z) ?? p.y; visuals.dust(a, { strength: Math.min(1.1, 0.35 + speed / 9), size: 1.5 + speed * 0.08, vx: x * speed * 0.25, vz: z * speed * 0.25 }); }
  }
  function step(actor, gain) {
    a.copy(actor.position).setY(actor.position.y + 0.4);
    const surface = surfaceOf(ctx.map?.raycast?.(a, DOWN, 1.2)?.material);
    audio.play(SOUNDS['step_' + surface] ? 'step_' + surface : surface === 'sack' ? 'step_dirt' : 'step_stone', isPlayer(actor) ? undefined : actor.position, { gain });
  }

  // Fighting beyond the edge of the map: single guns, bursts, shells, now and then an aircraft.
  function distantBattle() {
    const ang = Math.random() * 6.283, r = 170 + Math.random() * 220;
    const p = new THREE.Vector3(Math.cos(ang) * r, 4, Math.sin(ang) * r), roll = Math.random();
    if (roll < 0.4) { const n = 4 + ((Math.random() * 9) | 0), gap = pick([0.068, 0.1]); for (let i = 0; i < n; i++) after(i * gap, () => audio.play('far_light', p, { gain: 0.9 })); }
    else if (roll < 0.7) { for (let i = 0; i < 3; i++) after(i * (0.4 + Math.random()), () => audio.play('far_rifle', p, { gain: 0.8 })); }
    else if (roll < 0.95) audio.play('far_explosion', p, { gain: 0.9 });
    else flyover();
    nextDistant = now + 1.5 + Math.random() * 5;
  }
  let plane = null;
  function flyover() {
    if (plane) return;
    const dir = new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5).normalize();
    const pos = dir.clone().multiplyScalar(-520).setY(150);
    pos.x += (Math.random() - 0.5) * 160;
    plane = { pos, dir, left: 13, sound: audio.loop('plane', pos, { gain: 0.8 }) };
  }

  const fx = {
    // Sound by name (see SOUNDS in audio.js, or any weapon id). Leave position out for a sound with no direction.
    play(name, position, opts) {
      if (!soundName(name)) return void console.warn(`[fx] unknown sound "${name}"`);
      audio.play(name, position ?? undefined, opts);
    },
    // Visual by name: muzzle, explosion, smoke, dust, or any surface (dirt, stone, wood, metal, glass, water, grass, flesh).
    // For muzzle, normal is the firing direction. explosion here is visual only; fx.explode adds the sound.
    burst(type, position, normal) {
      if (type === 'muzzle') visuals.muzzle(position, normal || DOWN);
      else if (type === 'explosion') visuals.explosion(position);
      else if (type === 'smoke') visuals.puff(position);
      else if (type === 'dust') visuals.puff(position, { color: [0.22, 0.17, 0.11], life: 1.8, size: 2 });
      else visuals.impact({ impact: 'dirt', blood: 'flesh', sparks: 'metal' }[type] || type, position, normal, { decal: false });
    },
    explode,
    // Lasting effects; each returns a handle with stop(), and reset() stops them all.
    emitter: (type, at, opts) => visuals.emitter(type, at, opts), // 'fire' or 'smoke'
    loop: (name, target, opts) => audio.loop(name, target, opts), // 'engine', 'fire', 'plane', 'wind'
    audio, visuals, shouts, say: shouts.say,

    update(dt) {
      now += dt;
      audio.update(dt);
      for (let i = later.length - 1; i >= 0; i--) if (later[i].at <= now) later.splice(i, 1)[0].fn();
      if (ctx.state === 'playing') {
        if (!front) startAmbience();
        if (ctx.player?.position) walk(ctx.player, dt);
        for (const s of ctx.ai?.actors || []) walk(s, dt);
        for (const v of ctx.bystanders || []) if (v.hitBox && v.id !== 'boat') trail(v, dt);
        if (now > nextDistant) distantBattle();
        const hp = ctx.player?.alive ? ctx.player.health : 100;
        if (hp < 35 && now > nextBeat) { audio.play('heartbeat', undefined, { gain: 1.2 - hp / 50 }); nextBeat = now + 0.65 + hp / 90; }
      }
      if (plane) {
        plane.pos.addScaledVector(plane.dir, 80 * dt);
        if ((plane.left -= dt) < 0) { plane.sound.stop(2); plane = null; }
      }
      shouts.update(dt);
      visuals.update(dt);
    },

    tidy() { visuals.tidy(); }, // takes away the pieces lying about
    reset() {
      later.length = 0; walkers = new WeakMap(); tracks = new WeakMap(); rounds = new WeakMap(); nextTick = 0;
      front = null; plane = null; nextDistant = now + 2; nextBeat = nextRicochet = 0;
      shouts.reset(); audio.reset(); visuals.reset();
    },
  };
  await audio.prepare();
  return fx;
}
