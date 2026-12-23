// How a soldier perceives and decides. think() runs about 4 times a second, fight() every frame.
import { ATTACK_RADIUS, BODY, DEFEND_RADIUS, GRENADE, MEMORY_SECONDS, between, clamp, dist2D, gauss } from './config.js';
import { moveTo, halt } from './soldier.js';

const eyeOf = a => a.position.y + (a.crouching ? BODY.eye.crouch : BODY.eye.stand);
const speedOf = a => (a.velocity ? Math.hypot(a.velocity.x, a.velocity.z) : 0);
const chestOf = a => a.position.y + (a.crouching ? BODY.chest.crouch : BODY.chest.stand);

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
      if (d > s.skill.sight) continue;
      const a = Math.atan2(-(e.position.x - s.position.x), -(e.position.z - s.position.z)) - s.yaw;
      const off = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
      if (off > 1.25 && d > 6 && !s.known.has(e)) continue;
      near.push([d, e, off]);
    }
    near.sort((a, b) => a[0] - b[0]);
    for (const [d, e, off] of near.slice(0, 6)) {
      if (!canSee(s, e)) continue;
      let rate = 3.2 * clamp(1.15 - d / s.skill.sight, 0.12, 1) * (off > 0.6 ? 0.6 : 1) * (e.crouching ? 0.6 : 1);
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
    s.atCover = false; s.peeking = false; s.crouching = false; s.gaveUp = false; s.state = 'toCover';
    moveTo(s, cover.point, pace);
  }
  function leaveCover(s) { world.release(s); s.atCover = false; s.peeking = false; s.step = null; s.crouching = false; }

  function think(s, dt) {
    sense(s, dt);
    s.suppression = Math.max(0, s.suppression - dt * 0.22);
    s.badTime = (s.badTime ?? 0) + dt;
    if (s.badTime > 15) { s.badTime = 0; s.badCover = null; }
    chooseTarget(s);

    if (flee(s)) return;
    const order = team.orderOf(s);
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

  function flee(s) {
    for (const g of ctx.weapons?.liveGrenades ?? []) {
      const safe = (g.radius ?? 6) + 2;
      if (dist2D(g.position, s.position) > safe) continue;
      s.noticed ??= new WeakMap();
      if (!s.noticed.has(g)) s.noticed.set(g, Math.random() < s.skill.dodge);
      if (!s.noticed.get(g)) continue;
      if (s.state === 'flee' && s.goal) return true;
      const a = Math.atan2(s.position.z - g.position.z, s.position.x - g.position.x) + gauss() * 0.3;
      leaveCover(s); s.state = 'flee'; s.throwLeft = 0;
      moveTo(s, new THREE.Vector3(g.position.x + Math.cos(a) * (safe + 2), 0, g.position.z + Math.sin(a) * (safe + 2)), 'sprint');
      return true;
    }
    if (s.state === 'flee') { if (s.goal) return true; s.state = 'idle'; }
    return false;
  }

  function contact(s, order, dt) {
    const threat = s.target.pos, d = dist2D(s.position, threat), post = order.position;
    const toPost = post ? dist2D(s.position, post) : 0;
    const hold = Math.max(DEFEND_RADIUS + 3, order.radius ?? 0);
    // a defender still far from his post fights his way to it like an attacker
    const attacking = order.type !== 'defend' || toPost > hold + 6;
    const leash = attacking ? Infinity : hold;

    if (tryGrenade(s, d)) return;

    // Going round the side: he keeps moving unless he is under heavy fire or somebody is close.
    if (order.flank && s.suppression < 0.6 && !(s.target.visible && d < 16)) {
      if (s.state !== 'flank' || !s.goal) { leaveCover(s); s.state = 'flank'; moveTo(s, post, 'run'); }
      return;
    }

    if (s.state === 'toCover') {
      if (s.goal) { // caught in the open at close range: stop and fight
        if (s.target.visible && d < 9) { halt(s); leaveCover(s); s.state = 'open'; }
        return;
      }
      if (s.cover && dist2D(s.position, s.cover.point) < 1) {
        s.state = 'cover'; s.atCover = true; s.coverTime = 0; s.advanceIn = between(s.skill.advance);
        s.nextInspect = 0; duck(s, 0.5);
      } else { leaveCover(s); s.state = 'open'; }
    }

    if (s.state === 'cover' && s.cover) {
      s.coverTime += dt;
      if ((s.nextInspect -= dt) <= 0) { // still protected? enemies move
        s.nextInspect = 1.2;
        const look = world.inspect(s.cover.point, threat);
        s.cover.peek = look.peek; s.cover.hidden = look.hidden;
        if (!look.hidden && (d < 25 || s.suppression > 0.3) || (!look.peek && s.coverTime > 5)) {
          const other = world.findCover(s, { threat, centre: attacking ? null : post, leash, reach: 16, goal: attacking ? post : null, range: s.handling.range });
          if (other && other.point !== s.cover.point && other.hidden) return takeCover(s, other);
        }
      }
      const patience = s.suppression > 0.6 ? 14 : 0; // pinned men wait longer, but not forever
      if (attacking && post && toPost > (order.radius ?? ATTACK_RADIUS) * 0.6 && s.coverTime > s.advanceIn + patience && team.mayAdvance(s)) {
        const next = world.findCover(s, { threat, goal: post, minGain: 4, reach: 26, range: s.handling.range });
        if (next) return takeCover(s, next, 'sprint');
        leaveCover(s); s.state = 'rush'; s.rushLeft = 3; moveTo(s, team.slot(s, order), 'sprint'); return;
      }
      return;
    }

    if (s.state === 'rush') {
      s.rushLeft = (s.rushLeft ?? 3) - dt;
      if (s.goal && s.rushLeft > 0 && !(s.target.visible && d < 10)) return;
      s.state = 'open';
    }

    // in the open: find cover, otherwise crouch and shoot
    if (s.state !== 'open' || !(s.recheck > 0)) {
      s.recheck = 2.5;
      const cover = world.findCover(s, { threat, centre: attacking ? null : post, leash, reach: d < 14 ? 9 : 24, goal: attacking ? post : null, range: s.handling.range });
      if (cover) return takeCover(s, cover, 'sprint');
    }
    s.recheck -= dt; s.state = 'open';
    // no cover to be had: attackers still go forward in short rushes while others fire
    s.openTime = (s.openTime ?? 0) + dt;
    if (attacking && post && toPost > (order.radius ?? ATTACK_RADIUS) * 0.6 && s.openTime > s.advanceIn * 0.6 && team.mayAdvance(s)) {
      s.openTime = 0; s.advanceIn = between(s.skill.advance);
      s.crouching = false; s.state = 'rush'; s.rushLeft = 2.5 + Math.random();
      moveTo(s, team.slot(s, order), 'sprint');
      return;
    }
    if (s.target.visible && d < s.handling.range) { halt(s); s.crouching = d > 12; }
    else { s.crouching = false; moveTo(s, attacking ? (post && Math.random() < 0.7 ? team.slot(s, order) : threat) : team.slot(s, order)); }
  }

  function quiet(s, order) {
    const post = order.position;
    s.lookYaw = null;
    if (!post) { halt(s); s.state = 'idle'; return; }
    const radius = order.type === 'defend' ? DEFEND_RADIUS : (order.radius ?? ATTACK_RADIUS);
    const away = dist2D(s.position, post);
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
      leaveCover(s);
      if (away > 7) { s.state = 'follow'; moveTo(s, team.slot(s, order), away > 14 ? 'sprint' : 'run'); }
      else if (!s.goal) { s.state = 'follow'; s.crouching = !!ctx.player?.crouching; }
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
          s.peeking = true; s.phaseLeft = between(s.skill.peek) * (s.handling.role === 'mg' ? 1.8 : 1);
          s.reaction = Math.max(s.reaction, 0.25);
        }
      } else s.peeking = false;
      const side = s.cover.peek ?? { x: 0, z: 0 }, c = s.cover.point;
      s.crouching = !s.peeking;
      s.step ??= new THREE.Vector3();
      s.step.set(c.x + (s.peeking ? side.x : 0), 0, c.z + (s.peeking ? side.z : 0));
    } else s.step = null;
    if (!k) return;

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
    if (s.crouching || s.atCover) error *= 0.85;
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
      const x = s.position.x - from.x, y = s.position.y + 1 - from.y, z = s.position.z - from.z;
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
