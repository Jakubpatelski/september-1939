// How a soldier perceives and decides. think() runs about 4 times a second, fight() every frame.
import { ATTACK_RADIUS, BODY, DEFEND_RADIUS, FOLLOW, GRENADE, LYING, MEMORY_SECONDS, PEEKS, WOUNDED, between, clamp, dist2D, gauss } from './config.js';
import { moveTo, halt } from './soldier.js';

const poseOf = a => (a.prone ? 'prone' : a.crouching ? 'crouch' : 'stand');
const eyeOf = a => a.position.y + BODY.eye[poseOf(a)];
const speedOf = a => (a.velocity ? Math.hypot(a.velocity.x, a.velocity.z) : 0);
const chestOf = a => a.position.y + BODY.chest[poseOf(a)];

export function createBrain(ctx, world, team) {
  const { THREE } = ctx;
  const origin = new THREE.Vector3(), dir = new THREE.Vector3();

  // ---------- perception ----------
  function canSee(s, e) {
    // a man behind cover peeks over it, so he sees from standing height at his peek spot
    let x = s.position.x, z = s.position.z, y = eyeOf(s);
    if (s.atCover && s.cover?.peek) {
      x = s.cover.point.x + s.cover.peek.x; z = s.cover.point.z + s.cover.peek.z; y = s.position.y + BODY.eye.stand;
    }
    const p = e.position;
    return world.clear(x, y, z, p.x, chestOf(e), p.z) || world.clear(x, y, z, p.x, eyeOf(e), p.z);
  }

  function learn(s, e, awareness, exact) {
    let k = s.known.get(e);
    if (!k) s.known.set(e, k = { actor: e, pos: e.position.clone(), age: 0, visible: false, awareness: 0 });
    if (k.visible && !exact) return k;
    k.awareness = Math.max(k.awareness, awareness);
    k.pos.copy(e.position); k.age = 0;
    if (!exact) { k.pos.x += gauss() * 2; k.pos.z += gauss() * 2; }
    k.position = (k.position ?? k.pos.clone()).copy(k.pos).setY(chestOf(e)); // models tilt the gun towards target.position
    return k;
  }

  function sense(s, dt) {
    for (const [e, k] of s.known) { k.age += dt; k.visible = false; if (!e.alive || k.age > MEMORY_SECONDS) s.known.delete(e); }
    const near = [];
    for (const e of team.enemiesOf(s.side)) {
      if (!e.alive) continue;
      const d = dist2D(s.position, e.position);
      const sight = s.skill.sight * (ctx.weather?.seen(e) ?? 1); // darkness, rain and snow hide people
      if (d > sight) continue;
      const a = Math.atan2(-(e.position.x - s.position.x), -(e.position.z - s.position.z)) - s.yaw;
      const off = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
      if (off > 1.25 && d > 6 && !s.known.has(e)) continue;
      near.push([d, e, off, sight]);
    }
    near.sort((a, b) => a[0] - b[0]);
    for (const [d, e, off, sight] of near.slice(0, 6)) {
      if (!canSee(s, e)) continue;
      let rate = 3.2 * clamp(1.15 - d / sight, 0.12, 1) * (off > 0.6 ? 0.6 : 1) * (e.prone ? LYING.noticed : e.crouching ? 0.6 : 1);
      if (speedOf(e) > 3) rate *= 1.5;
      if (d < 8) rate = 8;
      const before = s.known.get(e)?.awareness ?? 0;
      const k = learn(s, e, Math.min(1, before + rate * dt), true);
      k.visible = k.awareness >= 1;
      if (k.visible && before < 1) for (const m of team.soldiers(s.side)) // shout to those nearby
        if (m !== s && m.alive && dist2D(m.position, s.position) < 22) learn(m, e, 0.6, false);
    }
  }

  function chooseTarget(s) {
    let best = null, bestScore = Infinity;
    for (const k of s.known.values()) {
      if (k.awareness < 0.6) continue;
      let score = dist2D(s.position, k.pos) + (k.visible ? 0 : 60 + k.age * 5);
      if (k.actor.armored) score += 80;
      if (k.actor === s.target?.actor) score -= 12;
      if (k.actor === s.lastAttacker) score -= 15;
      if (k.actor === ctx.player && !team.playerSlot(s)) score += 25;
      if (score < bestScore) { best = k; bestScore = score; }
    }
    if (best?.actor !== s.target?.actor) { s.reaction = between(s.skill.reaction); s.targetTime = 0; s.burst = 0; }
    s.target = best;
  }

  // ---------- decisions ----------
  function takeCover(s, cover, pace = 'run') {
    world.claim(s, cover);
    s.atCover = false; s.peeking = false; s.crouching = s.prone = pace === 'crawl'; s.gaveUp = false; s.state = 'toCover'; s.peeks = 0; s.moveOn = Math.round(between(PEEKS));
    moveTo(s, cover.point, pace);
  }
  function leaveCover(s) { world.release(s); s.atCover = false; s.peeking = false; s.step = null; s.crouching = s.prone = false; }

  /** Can he lie down here with his head towards that place? */
  const lies = (s, at) => world.canLie(s, at.x - s.position.x, at.z - s.position.z);

  /** Other enemies in plain view, besides the one he is fighting. */
  function others(s) {
    const list = [];
    for (const k of s.known.values()) if (k !== s.target && k.visible && list.length < 2) list.push(k.pos);
    return list;
  }

  /** Hurt: once, he gets out of the fight to a place further back. */
  function fallBack(s, threat, post, leash) {
    if (s.fellBack || s.health > WOUNDED || s.handling.role === 'mg') return false;
    s.fellBack = true;
    const d = dist2D(s.position, threat) || 1, back = new THREE.Vector3(s.position.x + (s.position.x - threat.x) / d * 18, 0, s.position.z + (s.position.z - threat.z) / d * 18);
    const cover = world.findCover(s, { threat, goal: back, minGain: 3, reach: 20, centre: leash < Infinity ? post : null, leash: leash * 1.6, others: others(s) });
    if (!cover?.hidden) return false;
    s.caution = 1.6; takeCover(s, cover, 'sprint');
    s.restLeft = 9; // no going forward for a while
    return true;
  }

  function think(s, dt) {
    sense(s, dt);
    s.suppression = Math.max(0, s.suppression - dt * 0.22);
    s.badTime = (s.badTime ?? 0) + dt;
    if (s.badTime > 15) { s.badTime = 0; s.badCover = null; }
    chooseTarget(s);

    s.restLeft = Math.max(0, (s.restLeft ?? 0) - dt); s.stayUp = Math.max(0, (s.stayUp ?? 0) - dt);
    if (s.target) { s.lastThreat = s.target.pos; s.lastThreatAt = 0; } else s.lastThreatAt = (s.lastThreatAt ?? 99) + dt;
    if (flee(s)) return;
    const order = team.orderOf(s);
    s.caution = order.flank ? 1.7 : order.type === 'follow' ? 0.4 : 1;
    if (order.type === 'retreat') { // beaten: no more fighting, only away from here
      if (s.state !== 'retreat') { leaveCover(s); halt(s); s.state = 'retreat'; s.throwLeft = 0; }
      s.target = null; s.lookYaw = null; s.crouching = false;
      if (!s.goal && order.position) moveTo(s, order.position, 'sprint');
      return;
    }
    if (s.cover?.point.gone) { leaveCover(s); halt(s); s.state = 'idle'; } // it has been shot to pieces
    if (s.throwLeft > 0) return;
    if (s.target) contact(s, order, dt); else quiet(s, order);
  }

  /** Where to run from a grenade: near, away from it, on open ground, and best of all behind something solid. */
  function shelter(s, g, safe) {
    const p = s.position, away = Math.atan2(p.z - g.position.z, p.x - g.position.x), order = team.orderOf(s).position;
    let best = null, bestCost = Infinity;
    for (let i = 0; i < 9; i++) {
      const a = away + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.55;
      for (const r of [4, 8]) {
        const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, d = Math.hypot(x - g.position.x, z - g.position.z);
        if (ctx.map?.isWalkable && !ctx.map.isWalkable(x, z)) continue;
        const y = world.ground(x, z), walled = d > 2.5 && !world.clear(g.position.x, g.position.y + 0.4, g.position.z, x, y + 0.6, z);
        if (d < safe && !walled) continue;
        if (!world.clear(p.x, p.y + 0.9, p.z, x, y + 0.9, z)) continue; // must be able to run straight there
        const cost = r + Math.abs(a - away) * 2 - (walled ? 4 : 0) + Math.min(3, world.dangerAt(s.side, x, z)) * 2 + (order ? Math.hypot(x - order.x, z - order.z) * 0.1 : 0);
        if (cost < bestCost) { bestCost = cost; best = new THREE.Vector3(x, y, z); }
      }
    }
    return best ?? new THREE.Vector3(g.position.x + Math.cos(away) * (safe + 2), 0, g.position.z + Math.sin(away) * (safe + 2));
  }

  function flee(s) {
    for (const g of ctx.weapons?.liveGrenades ?? []) {
      const safe = (g.radius ?? 6) + 2, d = dist2D(g.position, s.position);
      if (d > safe + (s.fleeFrom === g ? 6 : 0)) continue;
      s.noticed ??= new WeakMap();
      if (!s.noticed.has(g)) s.noticed.set(g, Math.random() < s.skill.dodge);
      if (!s.noticed.get(g)) continue;
      if (s.state === 'flee' && s.fleeFrom === g) { // there already: stays down until it has gone off
        if (!s.goal && !s.prone) { s.crouching = true; s.prone = world.canLie(s, -Math.sin(s.yaw), -Math.cos(s.yaw)); }
        return true;
      }
      const to = shelter(s, g, safe);
      leaveCover(s); s.state = 'flee'; s.fleeFrom = g; s.throwLeft = 0; s.caution = 0;
      moveTo(s, to, 'sprint');
      return true;
    }
    if (s.state === 'flee') { s.fleeFrom = null; if (s.goal) return true; s.state = 'idle'; s.crouching = false; }
    return false;
  }

  function contact(s, order, dt) {
    const threat = s.target.pos, d = dist2D(s.position, threat), post = order.position;
    const toPost = post ? dist2D(s.position, post) : 0;
    const hold = Math.max(DEFEND_RADIUS + 3, order.radius ?? 0);
    // a defender still far from his post fights his way to it like an attacker
    const following = order.type === 'follow';
    const attacking = !following && (order.type !== 'defend' || toPost > hold + 6);
    const leash = attacking ? Infinity : following ? FOLLOW.leash : hold;

    if (following) { // the squad fights around the player and does not get left behind
      if (toPost > FOLLOW.far || (s.state === 'catchup' && toPost > FOLLOW.near)) {
        if (s.state !== 'catchup') { leaveCover(s); s.state = 'catchup'; }
        moveTo(s, team.slot(s, order), toPost > FOLLOW.far ? 'sprint' : 'run', 2.5);
        return;
      }
      if (s.state === 'catchup') { halt(s); s.state = 'idle'; }
    }
    if (tryGrenade(s, d)) return;

    // Going round the side: he keeps moving unless he is under heavy fire or somebody is close.
    if (order.flank && s.suppression < 0.6 && !(s.target.visible && d < 16)) {
      if (s.state !== 'flank' || !s.goal) { leaveCover(s); s.state = 'flank'; moveTo(s, post, 'run'); }
      return;
    }

    if (fallBack(s, threat, post, leash)) return;

    if (s.state === 'toCover') {
      if (s.goal) { // caught in the open at close range: stop and fight
        if (s.target.visible && d < 9) { halt(s); leaveCover(s); s.state = 'open'; }
        // too much fire to go on upright: down, and the rest of the way on his belly
        else if (!s.prone && s.suppression > 0.6 && d > LYING.from && s.cover && dist2D(s.position, s.cover.point) < 7 && dist2D(s.position, s.cover.point) > 2 && lies(s, s.cover.point)) { s.crouching = s.prone = true; s.pace = 'crawl'; }
        return;
      }
      if (s.cover && dist2D(s.position, s.cover.point) < 1) {
        s.state = 'cover'; s.atCover = true; s.prone = false; s.coverTime = 0; s.advanceIn = between(s.skill.advance);
        s.nextInspect = 0; duck(s, 0.5);
      } else { leaveCover(s); s.state = 'open'; }
    }

    if (s.state === 'cover' && s.cover) {
      s.coverTime += dt;
      if ((s.nextInspect -= dt) <= 0) { // still protected? enemies move
        s.nextInspect = 1.2;
        const look = world.inspect(s.cover.point, threat), side = others(s);
        s.cover.peek = look.peek; s.cover.hidden = look.hidden;
        const outflanked = side.some((e) => dist2D(e, s.position) < 35 && !world.inspect(s.cover.point, e, true).hidden);
        if (outflanked || !look.hidden && (d < 25 || s.suppression > 0.3) || (!look.peek && s.coverTime > 5)) {
          const other = world.findCover(s, { threat, centre: attacking ? null : post, leash, reach: 16, goal: attacking ? post : null, range: s.handling.range, others: side });
          if (other && other.point !== s.cover.point && other.hidden) return takeCover(s, other);
        }
      }
      // Always looking out at the same place gets a man shot: after a few times he moves along a little.
      if (s.peeks >= s.moveOn && !s.peeking && s.suppression < 0.6 && s.reloadLeft <= 0 && d > 14) {
        s.peeks = 0; s.moveOn = Math.round(between(PEEKS)) + 1;
        const old = s.badCover; s.badCover = s.cover.point;
        const next = world.findCover(s, { threat, centre: attacking ? null : post, leash, reach: 10, goal: attacking ? post : null, minGain: attacking ? -4 : -Infinity, range: s.handling.range, others: others(s) });
        if (next?.hidden && next.peek) return takeCover(s, next); // he does not come straight back
        s.badCover = old;
      }
      const patience = (s.suppression > 0.6 ? 14 : 0) + (s.restLeft > 0 ? 9 : 0); // pinned and hurt men wait longer, but not forever
      if (attacking && post && toPost > (order.radius ?? ATTACK_RADIUS) * 0.6 && s.coverTime > s.advanceIn + patience && team.mayAdvance(s)) {
        const next = world.findCover(s, { threat, goal: post, minGain: 4, reach: 26, range: s.handling.range, others: others(s) });
        if (next) return takeCover(s, next, d > LYING.from && dist2D(s.position, next.point) < LYING.reach && (s.suppression > LYING.pinned || Math.random() < LYING.creep) && lies(s, next.point) ? 'crawl' : 'sprint');
        if (d > LYING.from && s.suppression > LYING.pinned && lies(s, post)) { leaveCover(s); s.crouching = s.prone = true; s.state = 'crawl'; s.crawlLeft = between(LYING.crawl); moveTo(s, team.slot(s, order), 'crawl'); return; }
        leaveCover(s); s.state = 'rush'; s.rushLeft = 3; moveTo(s, team.slot(s, order), 'sprint'); return;
      }
      return;
    }

    if (s.state === 'rush') {
      s.rushLeft = (s.rushLeft ?? 3) - dt;
      if (s.goal && s.rushLeft > 0 && !(s.target.visible && d < 10)) return;
      s.state = 'open';
    }

    if (s.state === 'crawl') { // forward on his belly, then he fires again
      s.crawlLeft -= dt;
      if (s.goal && s.crawlLeft > 0 && !(s.target.visible && d < 14)) return;
      halt(s); s.state = 'open'; s.recheck = 1;
    }

    // Fired at from afar in the open, many throw themselves down and shoot back before they look for anything better.
    if (s.state !== 'open' && s.state !== 'down' && s.target.visible && d > LYING.from + 4 && d < s.handling.range && !(s.stayUp > 0) && Math.random() < (s.handling.role === 'mg' ? LYING.dropMg : LYING.drop)
      && world.canLie(s, threat.x - s.position.x, threat.z - s.position.z, s.target.actor)) {
      leaveCover(s); halt(s); s.state = 'down'; s.crouching = s.prone = true; s.downLeft = between(LYING.stay);
    }
    if (s.state === 'down') {
      s.downLeft -= dt;
      if (s.downLeft > 0 && s.target.visible && d > LYING.from * 0.7) return;
      s.state = 'open'; s.recheck = 0; s.stayUp = 8;
    }

    // in the open: find cover, otherwise lie down or crouch and shoot
    if (s.state !== 'open' || !(s.recheck > 0)) {
      s.recheck = 2.5;
      const cover = world.findCover(s, { threat, centre: attacking ? null : post, leash, reach: d < 14 ? 9 : 24, goal: attacking ? post : null, range: s.handling.range, others: others(s) });
      const c = cover?.point; // lying under heavy fire with something solid close by, he crawls there
      if (cover) return takeCover(s, cover, s.prone && s.suppression > LYING.pinned && cover.hidden && dist2D(s.position, c) < 8 && lies(s, c) ? 'crawl' : 'sprint');
    }
    s.recheck -= dt; s.state = 'open';
    // no cover to be had: attackers still go forward in short rushes while others fire
    s.openTime = (s.openTime ?? 0) + dt;
    if (attacking && post && toPost > (order.radius ?? ATTACK_RADIUS) * 0.6 && s.openTime > s.advanceIn * 0.6 && team.mayAdvance(s)) {
      s.openTime = 0; s.advanceIn = between(s.skill.advance);
      const to = team.slot(s, order);
      if (s.prone && (s.suppression > LYING.pinned || Math.random() < 0.25) && lies(s, to)) { s.state = 'crawl'; s.crawlLeft = between(LYING.crawl); moveTo(s, to, 'crawl'); return; }
      s.crouching = false; s.state = 'rush'; s.rushLeft = 2.5 + Math.random();
      moveTo(s, team.slot(s, order), 'sprint');
      return;
    }
    if (s.target.visible && d < s.handling.range) {
      halt(s); s.crouching = d > 12;
      if (s.prone) s.prone = d > LYING.from * 0.7;
      else if (d > LYING.from && !(s.stayUp > 0) && world.canLie(s, threat.x - s.position.x, threat.z - s.position.z, s.target.actor)) s.prone = true;
    } else if (!s.goal || s.crouching) {
      if (s.prone) s.stayUp = 5; // he could not see enough from down there
      s.crouching = false; moveTo(s, attacking ? (post && Math.random() < 0.7 ? team.slot(s, order) : threat) : team.slot(s, order)); }
  }

  function quiet(s, order) {
    const post = order.position;
    s.lookYaw = null;
    if (!post) { halt(s); s.state = 'idle'; return; }
    const radius = order.type === 'defend' ? DEFEND_RADIUS : (order.radius ?? ATTACK_RADIUS);
    const away = dist2D(s.position, post);
    if (s.lastThreat && s.lastThreatAt < 25) s.restYaw = Math.atan2(s.position.x - s.lastThreat.x, s.position.z - s.lastThreat.z); // keeps watching where the enemy was
    if (s.state === 'hold') {
      if (away < radius + 4) { s.atCover = !!s.cover && !s.goal; if (s.atCover) s.crouching = true; return; }
    }
    if (away < radius * 0.8 && order.type !== 'follow') { // arrived: settle into a position facing the enemy
      leaveCover(s);
      const spot = world.findCover(s, { centre: post, leash: radius, reach: radius * 2 });
      s.state = 'hold'; s.restYaw = team.frontYaw(s.side);
      if (spot) { world.claim(s, spot); moveTo(s, spot.point, 'run'); } else moveTo(s, team.slot(s, order), 'walk');
      return;
    }
    if (order.type === 'follow') {
      const lay = s.prone; leaveCover(s); s.state = 'follow';
      const slot = team.slot(s, order), off = dist2D(s.position, slot);
      // The player crawls: whoever is close enough crawls along.
      const crawl = !!ctx.player?.prone && away < 13 && off > (s.goal ? 1 : 2.5) && (lay || lies(s, slot));
      if (crawl) { s.crouching = s.prone = true; moveTo(s, slot, 'crawl', 1.5); return; }
      // small steps of the player do not set the whole squad moving
      if (off > (s.goal ? 1 : 3) || team.inLane(s) || (away < 1.5 && off > 0.6)) moveTo(s, slot, away > 13 ? 'sprint' : off > 5 || (ctx.player.velocity?.length?.() ?? 0) > 3 ? 'run' : 'walk', 1.5);
      else if (!s.goal) { s.crouching = !!ctx.player?.crouching; s.prone = !!ctx.player?.prone && (lay || world.canLie(s, -Math.sin(s.yaw), -Math.cos(s.yaw))); s.restYaw = team.watchYaw(s); }
      return;
    }
    if (s.state !== 'march' || !s.goal) { leaveCover(s); s.state = 'march'; moveTo(s, team.slot(s, order)); }
  }

  // ---------- grenades ----------
  function tryGrenade(s, d) {
    const k = s.target;
    if (s.grenades <= 0 || !ctx.weapons?.throwAt || d < GRENADE.min || d > GRENADE.max || k.age > 5) return false;
    if (k.visible && !k.actor.armored && !k.actor.crouching && Math.random() > 0.03) return false; // rather shoot
    if (!team.grenadeReady(s.side)) return false;
    for (const f of team.friendsOf(s.side)) if (f.alive && dist2D(f.position, k.pos) < GRENADE.safe) return false;
    const p = s.position, y = p.y + 1.9; // needs open sky just in front
    const fx = (k.pos.x - p.x) / d * 2.5, fz = (k.pos.z - p.z) / d * 2.5;
    if (!world.clear(p.x, y, p.z, p.x + fx, y + 1.8, p.z + fz)) return false;
    team.grenadeThrown(s.side, s.skill.grenadeGap);
    s.throwLeft = 0.9; s.throwAt = k.pos.clone(); s.crouching = false; s.step = null;
    s.lookYaw = Math.atan2(-fx, -fz);
    return true;
  }

  // ---------- fighting, every frame ----------
  function duck(s, scale = 1) { s.peeking = false; s.phaseLeft = between(s.skill.duck) * scale * (1 + s.suppression); }

  function fight(s, dt) {
    s.reaction -= dt; s.shotIn -= dt;
    if (s.throwLeft > 0) {
      s.throwLeft -= dt;
      if (s.throwLeft <= 0) {
        s.grenades--;
        origin.set(s.position.x, s.position.y + 1.8, s.position.z);
        ctx.weapons?.throwAt?.(s, s.grenadeId, origin, s.throwAt);
      }
      return;
    }
    if (s.reloadLeft > 0) { s.reloadLeft -= dt; if (s.reloadLeft <= 0) s.ammo = s.mag; }
    else if (s.ammo <= 0 || (!s.target && s.ammo < s.mag * 0.4)) {
      s.reloadLeft = s.reloadTime; s.burst = 0;
      s.play('reload', s.reloadTime);
      ctx.events?.emit('weapon:reload', { shooter: s, weaponId: s.weaponId });
      if (s.atCover) duck(s);
    }

    const k = s.target;
    if (s.atCover && s.cover) { // duck, peek, shoot, duck
      if (k) {
        s.phaseLeft -= dt;
        if (s.peeking && (s.phaseLeft <= 0 || s.suppression > 0.85)) duck(s);
        else if (!s.peeking && s.phaseLeft <= 0 && s.reloadLeft <= 0 && s.cover.peek) {
          s.peeking = true; s.peeks++; s.phaseLeft = between(s.skill.peek) * (s.handling.role === 'mg' ? 1.8 : 1);
          s.reaction = Math.max(s.reaction, 0.25);
        }
      } else s.peeking = false;
      const side = s.cover.peek ?? { x: 0, z: 0 }, c = s.cover.point;
      s.crouching = !s.peeking;
      s.step ??= new THREE.Vector3();
      s.step.set(c.x + (s.peeking ? side.x : 0), 0, c.z + (s.peeking ? side.z : 0));
    } else s.step = null;
    if (!k) return;

    if (s.prone && s.moving) { s.lookYaw = null; return; } // both hands are busy
    const running = s.moving && !s.atCover;
    const aimAt = k.visible ? k.actor.position : k.pos;
    const d = dist2D(s.position, aimAt);
    if (!running || (k.visible && d < 25 && s.pace !== 'sprint')) s.lookYaw = Math.atan2(-(aimAt.x - s.position.x), -(aimAt.z - s.position.z));
    else { s.lookYaw = null; return; }

    s.targetTime = k.visible ? s.targetTime + dt : 0;
    if (s.reloadLeft > 0 || s.reaction > 0 || s.shotIn > 0 || s.yawError > 0.2 || d > s.handling.range || (s.atCover && !s.peeking)) return;
    if (k.actor.armored) return; // bullets only bounce off
    if (!k.visible && !(k.age < (s.order?.support ? 9 : 5) && s.handling.role === 'mg')) return; // machine gunners keep heads down
    shoot(s, k, d, running);
  }

  function shoot(s, k, d, running) {
    const e = k.actor, p = s.position, y = eyeOf(s) - 0.08;
    const t = k.visible ? e.position : k.pos;
    let ty = chestOf(e);
    if (s.burst <= 0) { // new trigger pull: check the lane once per burst
      const wall = world.blockedAt(p.x, y, p.z, t.x, ty, t.z);
      if (wall < Infinity) {
        s.aimHead = k.visible && world.clear(p.x, y, p.z, t.x, eyeOf(e), t.z);
        if (!s.aimHead && (k.visible || wall < 6)) { s.shotIn = 0.3; return; }
      } else s.aimHead = false;
      s.burst = Math.round(between(s.handling.burst));
    }
    if (friendInLane(s, t, d)) { s.burst = 0; s.shotIn = 0.35; return; }
    if (s.aimHead) ty = eyeOf(e);

    let error = s.skill.aimError * s.handling.spread * (1 + 2 * Math.exp(-s.targetTime / s.skill.settle)) * (1 + s.suppression);
    if (running) error *= 2;
    if (speedOf(e) > 3) error *= 1.5;
    if (s.prone) error *= LYING.error; else if (s.crouching || s.atCover) error *= 0.85;
    if (!k.visible) error *= 1.6;
    if (e === ctx.player) error *= s.skill.playerError * (team.playerSlot(s) ? 1 : 2.5);
    error *= Math.PI / 180;

    origin.set(p.x, y, p.z);
    const yaw = Math.atan2(t.x - p.x, t.z - p.z) + gauss() * error, pitch = Math.atan2(ty - y, d) + gauss() * error * 0.7;
    dir.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    s.ammo--; s.burst--;
    s.shotIn = s.interval + (s.burst <= 0 ? between(s.handling.pause) * (d > 60 ? 1.4 : 1) : 0);
    s.play('fire', Math.min(0.3, s.interval));
    ctx.weapons?.fire?.(s, s.weaponId, origin.clone(), dir.clone());
  }

  function friendInLane(s, t, d) {
    const ux = (t.x - s.position.x) / d, uz = (t.z - s.position.z) / d;
    for (const f of team.friendsOf(s.side)) {
      if (f === s || !f.alive) continue;
      const fx = f.position.x - s.position.x, fz = f.position.z - s.position.z, along = fx * ux + fz * uz;
      if (along > 0.3 && along < Math.min(d, 14) && Math.abs(fx * uz - fz * ux) < 0.45) return true;
    }
    return false;
  }

  /** A shot was fired: enemies hear it, and those it passes close to keep their heads down. */
  function hearShot({ shooter, origin: from, dir: way }) {
    if (!shooter?.position || !shooter.side) return;
    for (const s of team.soldiers(shooter.side === 'poland' ? 'germany' : 'poland')) {
      if (!s.alive) continue;
      const d = dist2D(s.position, shooter.position);
      if (d < 65 && Math.random() < 0.35) learn(s, shooter, 0.6, false);
      if (!from || !way) continue;
      const x = s.position.x - from.x, y = s.position.y + (s.prone ? 0.3 : 1) - from.y, z = s.position.z - from.z;
      const along = x * way.x + y * way.y + z * way.z;
      if (along < 1 || along > 150) continue;
      if (x * x + y * y + z * z - along * along >= 2.6) continue;
      // Only if the shot gets as far as him, or hits what he is hiding behind.
      if (world.blockedAt(from.x, from.y, from.z, from.x + way.x * along, from.y + way.y * along, from.z + way.z * along) > along - 1.8) s.suppression = clamp(s.suppression + 0.12, 0, 1);
    }
  }

  function hurt(s, from) {
    if (!from?.position || !from.side || from.side === s.side) return;
    s.lastAttacker = from;
    learn(s, from, 0.8, false);
    if (s.peeking) duck(s, 0.8);
    s.think = Math.min(s.think, 0.08);
  }

  return { think, fight, hearShot, hurt };
}
