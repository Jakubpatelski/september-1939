// The player's guns: firing, aiming, recoil, reloading, switching, grenades and picking guns up.
import { DEFS, KITS } from './defs.js';

const LOWER = 0.22, BOLT_DELAY = 0.12, PIN = 0.45, THROW = 0.5, RELEASE = 0.12;
const MELEE = { time: 0.62, lands: 0.16, reach: 2.2, damage: 150 }; // a blow with the rifle butt
const SNAP = { time: 0.16, cone: 0.075, reach: 90 }; // zooming in turns onto an enemy this close to the sights (radians, metres)
const STEADY = 0.6; // how far into the aim the gun is on target
const move = (v, to, step) => (v < to ? Math.min(to, v + step) : Math.max(to, v - step));

export function createPlayerWeapons(ctx, ballistics, grenades, view, pickups) {
  const { THREE } = ctx;
  const emit = (n, d) => ctx.events.emit(n, d);
  const state = {
    id: null, name: '', slot: 'primary', ammo: 0, magSize: 0, reserve: 0, reloading: false, reloadProgress: 0,
    aiming: false, aimProgress: 0, aimFov: 50, spread: 0, grenades: 0, grenadeId: null, cooking: 0, prompt: null, pickup: null,
    scoped: false, lookScale: 1,
  };
  let kit = 'rifleman', side = null, slots = {}, slot = 'primary';
  let raise = 0, swapTo = null, cooldown = 0, boltT = null, boltDone = true;
  let reload = null, ads = 0, sprint = 0, bloom = 0, buffered = 0, nade = null, sinceShot = 9;
  let backPitch = 0, backYaw = 0, duePitch = 0, dueYaw = 0, lastPitch = null, lastYaw = 0;
  let helpIn = 0, ownYaw = 0, ownPitch = 0;
  let ready = false, autoReload = false, melee = null, snap = null, wasAiming = false;
  ctx.events.on('game:resume', () => { if (nade && !nade.thrown) nade.again = true; });
  const tmp = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3();

  const gun = () => slots[slot];
  const def = () => DEFS[gun().id];
  const fresh = (id) => ({ id, ammo: DEFS[id].mag, reserve: DEFS[id].reserve });

  function setup() {
    side = ctx.side === 'germany' ? 'germany' : 'poland';
    const k = KITS[side].find((x) => x.id === kit) || KITS[side][0];
    slots = { primary: fresh(k.weapons[0]), secondary: fresh(k.weapons[1]) };
    state.grenadeId = k.weapons[2]; state.grenades = DEFS[k.weapons[2]].count;
    slot = 'primary'; swapTo = null; reload = null; nade = null; melee = snap = null; boltT = null; boltDone = true;
    cooldown = ads = sprint = bloom = buffered = 0; sinceShot = 9;
    backPitch = backYaw = duePitch = dueYaw = 0; lastPitch = null; state.lookScale = 1;
    raise = 1; ready = true;
    view.clear(); view.dress(side); view.show(gun().id);
    sync();
  }

  function sync() {
    const g = gun(), d = def();
    state.id = g.id; state.name = d.name; state.slot = nade ? 'grenade' : slot;
    state.ammo = g.ammo; state.reserve = g.reserve; state.magSize = d.mag;
    state.reloading = !!reload; state.reloadProgress = reload ? Math.min(1, reload.t / reload.total) : 0;
    state.aimProgress = ads; state.aimFov = d.aimFov;
    state.cooking = nade && nade.phase === 'hold' ? 1 - nade.fuse / DEFS[state.grenadeId].fuse : 0;
  }

  // ---- reload, as a list of timed steps
  function startReload() {
    const g = gun(), d = def();
    if (reload || nade || melee || swapTo || g.ammo >= d.mag || g.reserve <= 0 || (d.bolt && !boltDone)) return;
    const need = Math.min(d.mag - g.ammo, g.reserve), empty = g.ammo === 0, steps = [];
    const take = (n) => { n = Math.min(n, g.reserve, d.mag - g.ammo); g.ammo += n; g.reserve -= n; };
    const say = (stage) => emit('weapon:reload', { shooter: ctx.player, weaponId: g.id, stage });
    if (d.bolt) {
      steps.push({ dur: 0.5, kind: 'open', end: () => say('magout') });
      if (need === d.mag && !d.scope) steps.push({ dur: d.reloadTime - 0.95, kind: 'feed', end: () => { take(d.mag); say('magin'); } });
      else for (let i = 0; i < need; i++) steps.push({ dur: d.roundTime, kind: 'feed', end: () => { take(1); say('round'); } });
      steps.push({ dur: 0.45, kind: 'close' });
    } else {
      const T = empty ? d.emptyTime : d.reloadTime, inAt = empty ? 0.62 : 0.78;
      steps.push({ dur: T * 0.3, end: () => say('magout') });
      steps.push({ dur: T * (inAt - 0.3), end: () => { take(need); say('magin'); } });
      steps.push({ dur: T * (1 - inAt) });
    }
    reload = { steps, i: 0, st: 0, t: 0, total: steps.reduce((s, x) => s + x.dur, 0), empty, bolt: d.bolt, say };
    say('start');
  }
  function tickReload(dt) {
    if (!reload) return;
    reload.t += dt; reload.st += dt;
    while (reload && reload.st >= reload.steps[reload.i].dur) {
      const s = reload.steps[reload.i];
      reload.st -= s.dur; s.end?.();
      if (++reload.i >= reload.steps.length) { const r = reload; reload = null; r.say('done'); }
    }
  }
  // Firing part-way through loading single rounds closes the bolt early.
  function hurryReload() {
    if (!reload?.bolt || gun().ammo === 0) return;
    const last = reload.steps.length - 1;
    if (reload.i > 0 && reload.i < last) { reload.i = last; reload.st = 0; }
  }

  function switchTo(s) {
    if (nade || melee || swapTo || s === slot || !slots[s]) return;
    reload = null; swapTo = s;
  }

  function spreadNow() {
    const d = def(), p = ctx.player;
    const speed = p.velocity ? Math.hypot(p.velocity.x, p.velocity.z) : 0;
    let hip = d.hipSpread * (1 + d.moveSpread * Math.min(1, speed / 5));
    hip *= p.prone ? 0.5 : p.crouching ? 0.7 : 1;
    if (p.onGround === false) hip *= 1.8;
    const aimed = d.adsSpread * (1 + Math.min(1, speed / 5)) * (p.onGround === false ? 6 : 1);
    const k = Math.min(1, ads / STEADY);
    return hip + (aimed - hip) * k * k + bloom * (1 - 0.55 * ads);
  }

  function shoot() {
    const g = gun(), d = def(), p = ctx.player;
    g.ammo--; cooldown += 60 / d.rpm; sinceShot = 0; buffered = 0; autoReload = g.ammo === 0;
    const aim = p.getAim ? p.getAim() : { origin: ctx.camera.getWorldPosition(new THREE.Vector3()), dir: ctx.camera.getWorldDirection(new THREE.Vector3()) };
    const dir = helpAim(aim.origin, aim.dir.clone().normalize());
    right.set(0, 1, 0).cross(dir).normalize(); up.crossVectors(dir, right);
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * Math.tan(spreadNow());
    dir.addScaledVector(right, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r).normalize();
    view.fired();
    ballistics.shoot(p, g.id, aim.origin, dir, view.muzzleWorld(new THREE.Vector3()));
    if (d.bolt) { boltT = -BOLT_DELAY; boltDone = false; } else view.eject();

    bloom = Math.min(d.bloom * 6, bloom + d.bloom);
    const k = (p.prone ? 0.6 : p.crouching ? 0.8 : 1) * (1 - 0.15 * ads);
    const kp = d.recoil[0] * k * (0.85 + Math.random() * 0.3), ky = d.recoil[1] * k * (Math.random() * 2 - 1);
    p.addRecoil?.(kp, ky);
    duePitch += kp; dueYaw += ky; backPitch += kp; backYaw += ky;
  }

  // Core eases the climb in. Between shots the view settles back to where it was aimed.
  // Whatever the player has already pulled back by hand is taken off, so it never dips below the target.
  function trackRecoil(dt) { // before any shot this frame: core has applied last frame's share only
    const p = ctx.player, take = 1 - Math.exp(-22 * dt);
    const upNow = duePitch * take, sideNow = dueYaw * take;
    duePitch -= upNow; dueYaw -= sideNow;
    if (lastPitch !== null) {
      const own = p.pitch - lastPitch - upNow, turn = Math.atan2(Math.sin(p.yaw - lastYaw), Math.cos(p.yaw - lastYaw)) - sideNow;
      backPitch = settle(backPitch, own); backYaw = settle(backYaw, turn); ownPitch = own; ownYaw = turn;
    }
    lastPitch = p.pitch; lastYaw = p.yaw;
  }
  function returnRecoil(dt) {
    if (sinceShot <= 0.13 || Math.abs(backPitch) + Math.abs(backYaw) < 1e-6) return;
    const b = 1 - Math.exp(-dt * 8), rp = backPitch * b, ry = backYaw * b;
    backPitch -= rp; backYaw -= ry; duePitch -= rp; dueYaw -= ry;
    ctx.player.addRecoil?.(-rp, -ry);
  }
  const settle = (owed, own) => (owed * own >= 0 ? owed : owed > 0 ? Math.max(0, owed + own) : Math.min(0, owed + own));

  // ---- light aim help, for touchpads. Settings can turn it off.
  const helping = () => ctx.settings?.aimHelp !== false;
  // A shot that would pass just beside a man in view bends onto him: about a hand's width plus a third of a degree.
  function helpAim(origin, dir) {
    if (!helping()) return dir;
    const fine = def().scope && ads > STEADY;
    const near = ballistics.nearest(side, origin, dir, 180, (t) => (fine ? 0.04 + t * 0.0012 : 0.1 + t * 0.006));
    if (!near || near.miss <= 0) return dir;
    return near.point.clone().sub(origin).normalize();
  }
  // Turning slows while the sights are on an enemy.
  function tickHelp(dt) {
    helpIn -= dt;
    if (helpIn > 0) return;
    helpIn = 0.05;
    let scale = 1;
    if (helping() && ads > 0.5) {
      const aim = ctx.player.getAim?.();
      if (aim && ballistics.nearest(side, aim.origin, aim.dir, 180, (t) => 0.1 + t * 0.006)) scale = 0.6;
    }
    state.lookScale = scale;
  }

  // Zooming in close beside an enemy brings the sights onto him, quickly but not at once. Turning away calls it off.
  function startSnap() {
    snap = null;
    if (!helping() || def().scope) return;
    const aim = ctx.player.getAim?.(); if (!aim) return;
    const near = ballistics.nearest(side, aim.origin, aim.dir, SNAP.reach, (t) => t * SNAP.cone);
    if (near) snap = { actor: near.actor, lift: near.point.y - near.actor.position.y, left: SNAP.time, away: 0 };
  }
  const turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  function tickSnap(dt) {
    if (!snap) return;
    const p = ctx.player, a = snap.actor;
    if (!a.alive || !state.aiming || snap.left <= 0 || sinceShot < 0.1) { snap = null; return; }
    const eye = p.getAim().origin, x = a.position.x - eye.x, y = a.position.y + snap.lift - eye.y, z = a.position.z - eye.z;
    const dy = turnTo(p.yaw, Math.atan2(-x, -z)), dp = Math.atan2(y, Math.hypot(x, z)) - p.pitch;
    if (ownYaw * dy + ownPitch * dp < 0 && (snap.away += Math.hypot(ownYaw, ownPitch)) > 0.03) { snap = null; return; }
    const k = Math.min(1, dt / snap.left); snap.left -= dt;
    p.yaw += dy * k; p.pitch += dp * k;
    lastYaw = p.yaw; lastPitch = p.pitch; // not the player's own turning
  }

  // ---- a blow at arm's length
  function tickMelee(dt) {
    if (!melee) {
      if (!ctx.input.wasPressed('melee') || nade || swapTo) return;
      reload = null; snap = null; melee = { t: 0, done: false };
      emit('weapon:melee', { shooter: ctx.player });
    }
    melee.t += dt;
    if (!melee.done && melee.t >= MELEE.lands) { melee.done = true; strike(); }
    if (melee.t >= MELEE.time) melee = null;
  }
  function strike() {
    const p = ctx.player, { origin, dir } = p.getAim(), flat = Math.hypot(dir.x, dir.z) || 1;
    let best = null, nearest = MELEE.reach;
    for (const a of ctx.ai?.actors || []) {
      if (!a.alive || a.side === p.side || a.armored) continue;
      const x = a.position.x - p.position.x, z = a.position.z - p.position.z, d = Math.hypot(x, z);
      if (d > nearest || Math.abs(a.position.y - p.position.y) > 1.3) continue;
      if (d > 0.6 && (x * dir.x + z * dir.z) / (d * flat) < 0.6) continue; // in front, about 50 degrees either way
      const at = a.position.clone().setY(a.position.y + (a.prone ? 0.25 : a.crouching ? 0.7 : 1.3)), way = at.clone().sub(origin), len = way.length();
      if (ballistics.wall(origin, way.divideScalar(len), len - 0.2)) continue;
      best = { a, at, way }; nearest = d;
    }
    if (!best) return;
    best.a.takeDamage(MELEE.damage, { from: p, point: best.at, headshot: false, weaponId: 'melee' });
    emit('weapon:hit', { point: best.at, normal: best.way.negate(), material: 'flesh', target: best.a, shooter: p, weaponId: 'melee', headshot: false, killed: !best.a.alive, distance: nearest, melee: true });
    p.shake?.(0.12);
  }

  // ---- grenades
  function release() {
    const p = ctx.player, aim = p.getAim ? p.getAim() : { origin: ctx.camera.getWorldPosition(new THREE.Vector3()), dir: ctx.camera.getWorldDirection(new THREE.Vector3()) };
    const d = DEFS[state.grenadeId];
    const vel = aim.dir.clone().multiplyScalar(d.throwSpeed); vel.y += 3;
    if (p.velocity) vel.addScaledVector(p.velocity, 0.5);
    let from = aim.origin.clone().addScaledVector(aim.dir, 0.4);
    const w = ballistics.wall(aim.origin, aim.dir, 0.5);
    if (w) from = aim.origin.clone();
    grenades.launch(p, state.grenadeId, from, vel, nade.fuse);
    nade.thrown = true;
  }
  function tickGrenade(dt) {
    const { input } = ctx;
    if (!nade) {
      if (input.wasPressed('grenade') && state.grenades > 0 && !swapTo && !melee) {
        reload = null; state.grenades--;
        nade = { phase: 'pin', t: 0, fuse: DEFS[state.grenadeId].fuse, thrown: false };
        view.showGrenade(state.grenadeId);
      }
      return;
    }
    // After a pause the key is no longer held. Wait until it is pressed again, instead of throwing at once.
    if (nade.again && !nade.thrown) { if (input.wasPressed('grenade')) nade.again = false; else return; }
    nade.t += dt;
    if (nade.phase === 'pin' && nade.t >= PIN) { nade.phase = 'hold'; nade.t = 0; emit('grenade:pin', { shooter: ctx.player, weaponId: state.grenadeId }); }
    if (nade.phase !== 'pin' && !nade.thrown) nade.fuse -= dt;
    if (nade.phase === 'hold') {
      if (nade.fuse <= 0) { // held too long
        const d = DEFS[state.grenadeId], at = ctx.player.position.clone(); at.y += ctx.player.prone ? 0.3 : 1.2;
        endGrenade();
        ballistics.explode(at, { radius: d.radius, damage: d.damage, shooter: ctx.player, weaponId: state.grenadeId });
        return;
      }
      if (!input.isDown('grenade')) { nade.phase = 'throw'; nade.t = 0; }
    }
    if (nade.phase === 'throw') {
      if (!nade.thrown && nade.t >= RELEASE) release();
      if (nade.t >= THROW) endGrenade();
    }
  }
  function endGrenade() { nade = null; view.showGrenade(null); raise = 1; }

  // ---- what dead soldiers leave behind
  const maxReserve = (id) => Math.round(DEFS[id].reserve * 1.5);
  const share = (id) => (DEFS[id].bolt ? 10 : DEFS[id].slot === 'secondary' ? 8 : DEFS[id].mag);
  function give(g, n) { const k = Math.max(0, Math.min(n, maxReserve(g.id) - g.reserve)); g.reserve += k; return k; }

  // Walking over a pouch fills up whatever guns the player carries. A full player leaves it lying.
  function takePacks() {
    for (const pack of pickups.packNear(ctx.player.position)) {
      const first = give(slots.primary, share(slots.primary.id)), second = give(slots.secondary, share(slots.secondary.id));
      const nades = pack.grenade && state.grenades < DEFS[state.grenadeId].count ? 1 : 0;
      state.grenades += nades;
      if (!first && !second && !nades) continue;
      pickups.removePack(pack);
      const main = first ? 'primary' : 'secondary';
      emit('weapon:ammo', { weaponId: slots[main].id, rounds: first || second, grenades: nades });
    }
  }

  function tickPickups() {
    const p = ctx.player; state.prompt = null; state.pickup = null;
    takePacks();
    if (p.board && !nade && !swapTo) { state.prompt = 'Get into the tank'; return; }
    let best = null, score = Infinity;
    for (let i = pickups.guns.length - 1; i >= 0; i--) {
      const d = pickups.guns[i];
      if (!pickups.gunNear(d, p.position)) continue;
      const mine = Object.values(slots).find((g) => g.id === d.id);
      if (mine) { // same gun: only its rounds are worth having
        const got = give(mine, d.ammo + DEFS[d.id].mag);
        if (got) { pickups.removeGun(i); emit('weapon:ammo', { weaponId: d.id, rounds: got, grenades: 0 }); }
        continue;
      }
      // the nearest one, with a preference for the one being looked at
      const dx = d.position.x - p.position.x, dz = d.position.z - p.position.z, l = Math.hypot(dx, dz);
      const k = l - (l > 0.1 ? (-Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz) / l : 1);
      if (k < score) { score = k; best = d; }
    }
    if (!best || nade || melee || swapTo) return;
    const { id, ammo, reserve } = best;
    state.prompt = `Pick up ${DEFS[id].name}`;
    state.pickup = { key: 'E', id, name: DEFS[id].name, rounds: ammo + reserve };
    if (!ctx.input.wasPressed('use')) return;
    const s = DEFS[id].slot, old = slots[s];
    pickups.removeGun(pickups.guns.indexOf(best));
    pickups.dropGun(old.id, p.position, old.ammo, old.reserve);
    slots[s] = { id, ammo, reserve };
    reload = null; boltT = null; boltDone = true; slot = s; view.show(id); raise = 1; cooldown = 0; state.lookScale = 1;
    state.prompt = state.pickup = null; emit('weapon:pickup', { weaponId: id });
  }

  function update(dt) {
    if (!ready) setup();
    const p = ctx.player, { input } = ctx;
    const active = !!p?.alive && ctx.state === 'playing' && !p.vehicle;
    view.root.visible = active;
    if (!active) { ads = 0; state.scoped = false; state.lookScale = 1; lastPitch = null; state.aiming = false; state.aimProgress = 0; state.prompt = state.pickup = null; if (nade) endGrenade(); melee = snap = null; wasAiming = false; return; }
    tickHelp(dt); trackRecoil(dt);
    sinceShot += dt; cooldown = Math.max(cooldown - dt, -dt);

    tickGrenade(dt); tickMelee(dt);
    if (input.wasPressed('slot1')) switchTo('primary');
    if (input.wasPressed('slot2')) switchTo('secondary');
    if (input.wasPressed('reload')) startReload();

    // raise and lower
    if (swapTo) {
      raise = Math.min(1, raise + dt / LOWER);
      if (raise >= 1) { slot = swapTo; swapTo = null; view.show(gun().id); boltT = null; cooldown = 0; if (!boltDone) boltT = 0; }
    } else if (nade) raise = Math.min(1, raise + dt / 0.18);
    else raise = Math.max(0, raise - dt / def().raiseTime);

    const d = def();
    // a rifle's bolt is worked once the shot settles; switching away mid-way means doing it again
    if (boltT !== null && !swapTo && !nade) {
      const before = boltT; boltT += dt;
      const dur = 60 / d.rpm - BOLT_DELAY;
      if (before < 0 && boltT >= 0) emit('weapon:bolt', { shooter: p, weaponId: d.id });
      if (before < dur * 0.45 && boltT >= dur * 0.45) view.eject();
      if (boltT >= dur) { boltT = null; boltDone = true; }
    }

    tickReload(dt);

    const wantFire = input.isDown('fire');
    if (input.wasPressed('fire')) buffered = 0.25; else buffered = Math.max(0, buffered - dt);
    const free = !swapTo && !nade && !melee && raise < 0.12;
    state.aiming = input.isDown('aim') && !swapTo && !nade && !melee && !reload && raise < 0.5;
    if (state.aiming && !wasAiming) startSnap();
    wasAiming = state.aiming; tickSnap(dt);
    ads = move(ads, state.aiming ? 1 : 0, dt / d.adsTime);
    const running = !!p.sprinting && !state.aiming && !wantFire && !reload && !nade;
    sprint = move(sprint, running ? 1 : 0, dt / (running ? 0.22 : 0.16));

    if (reload && buffered > 0) hurryReload();
    else if (d.bolt && state.aiming && ads < STEADY && buffered > 0) buffered = 0.18; // zoom then fire: wait for the sights
    else if (free && !reload && boltDone && sprint < 0.35 && cooldown <= 0) {
      if (gun().ammo > 0) {
        if (d.auto ? wantFire || buffered > 0 : buffered > 0) shoot();
      } else if (buffered > 0) { buffered = 0; emit('weapon:empty', { shooter: p, weaponId: d.id }); startReload(); }
      else if (autoReload && sinceShot > 0.3) { autoReload = false; startReload(); }
    }

    returnRecoil(dt);
    bloom *= Math.exp(-dt * (wantFire && d.auto ? 2.5 : 9));
    tickPickups();
    state.spread = spreadNow();
    state.scoped = !!d.scope && ads > 0.85;
    sync();

    let rl = null;
    if (reload) {
      const s = reload.steps[reload.i], k = reload.st / s.dur;
      rl = reload.bolt
        ? { mode: 'bolt', open: s.kind === 'open' ? k : s.kind === 'close' ? 1 - k : 1, feed: s.kind === 'feed' ? k : 0, empty: reload.empty }
        : { mode: 'mag', t: reload.t / reload.total, empty: reload.empty };
    }
    view.update(dt, {
      ads, sprint, lower: raise, reload: rl, empty: gun().ammo === 0, scoped: state.scoped,
      bolt: boltT !== null && boltT >= 0 ? Math.min(1, boltT / (60 / def().rpm - BOLT_DELAY)) : null,
      melee: melee ? melee.t / MELEE.time : null,
      grenade: nade ? { phase: nade.phase, t: nade.t / (nade.phase === 'pin' ? PIN : THROW) } : null,
    });
  }

  function refill() { for (const g of Object.values(slots)) { g.ammo = DEFS[g.id].mag; g.reserve = DEFS[g.id].reserve; } state.grenades = DEFS[state.grenadeId].count; sync(); }

  return { state, update, setup, refill, setKit(id) { kit = id; ready = false; }, get kit() { return kit; } };
}
