// The body of one soldier: the shared Actor fields, walking, turning, animation and damage.
import { BODY, HANDLING, LYING, SIDES, clamp } from './config.js';

let nextId = 1;

export function createSoldier(ctx, world, side, position, opts, weaponId) {
  const { THREE } = ctx;
  const model = ctx.models?.soldier?.(side) ?? placeholder(THREE, side);
  const s = {
    id: `${side}-${nextId++}`, side, isAI: true,
    position: new THREE.Vector3().copy(position), velocity: new THREE.Vector3(),
    health: opts.health ?? 100, alive: true, crouching: false, prone: false, object3D: model.object3D,

    weaponId, handling: HANDLING[weaponId] ?? HANDLING.kar98k,
    grenades: opts.grenades ?? (Math.random() < 0.6 ? 1 : 2), grenadeId: SIDES[side].grenade,
    order: null, skill: null,

    // mind
    known: new Map(), target: null, targetTime: 0, suppression: 0, state: 'idle',
    cover: null, badCover: null, atCover: false, peeking: false, phaseLeft: 0, coverTime: 0, advanceIn: 5, nextInspect: 0,
    danger: null, think: Math.random() * 0.25,
    // weapon handling
    ammo: 0, reloadLeft: 0, burst: 0, shotIn: 0, reaction: 0, throwLeft: 0,
    // movement
    goal: null, path: null, waypoint: 0, pace: 'run', stuck: 0, stuckCount: 0, lastX: position.x, lastZ: position.z,
    yaw: opts.yaw ?? (side === (ctx.attacker || 'germany') ? 0 : Math.PI), lookYaw: null, scan: Math.random() * 6, step: null,
    stride: 0.94 + Math.random() * 0.12, caution: 1, peeks: 0, fellBack: false,
    deadFor: 0, anim: '', animHold: 0, flinchIn: 0,
  };
  s.ammo = s.handling.mag;
  s.position.y = world.ground(position.x, position.z);
  s.object3D.position.copy(s.position);
  s.object3D.rotation.y = s.yaw;
  s.object3D.userData.actor = s;

  s.play = (name, hold = 0) => {
    if (!s.alive && name !== 'die') return;
    if (hold) { s.animHold = hold; s.anim = name; model.play?.(name); return; }
    if ((s.animHold > 0 && name !== 'die') || s.anim === name) return;
    s.anim = name; model.play?.(name);
  };

  s.takeDamage = (amount, info = {}) => {
    if (!s.alive || !(amount > 0)) return;
    const from = info.from ?? null;
    if (from && from !== s && from.side === s.side) return; // no friendly fire
    s.health = Math.max(0, s.health - amount);
    s.suppression = clamp(s.suppression + 0.4, 0, 1);
    s.onHurt?.(from);
    ctx.events?.emit('actor:damaged', { actor: s, amount, from });
    if (s.health > 0) { // he staggers and loses his aim for a moment, but not again and again under automatic fire
      if (s.flinchIn > 0) return;
      s.flinchIn = 0.8; s.shotIn = Math.max(s.shotIn, 0.35); s.targetTime = 0;
      const at = info.at || from?.position; if (at) model.flinch?.(s.position.x - at.x, s.position.z - at.z, clamp(amount / 60, 0.4, 1));
      return;
    }
    s.alive = false;
    s.velocity.set(0, 0, 0);
    s.target = null; s.goal = null; s.path = null;
    s.play('die');
    world.release(s);
    ctx.events?.emit('actor:killed', { actor: s, by: from, headshot: !!info.headshot, weaponId: info.weaponId });
  };
  return s;
}

export function moveTo(s, pos, pace = 'run', slack = 0.5) {
  if (s.goal && Math.hypot(s.goal.x - pos.x, s.goal.z - pos.z) < slack) { s.pace = pace; return; }
  s.goal = pos.clone(); s.path = null; s.waypoint = 0; s.pace = pace; s.stuck = 0; s.stuckCount = 0;
}
export function halt(s) { s.goal = null; s.path = null; }

// New enemies along the way? Then look for a better one, but keep walking until it is found.
function reconsider(s, dt, world, danger) {
  if (!danger || (s.pathAge = (s.pathAge ?? 0) + dt) < 2.5 || Math.hypot(s.goal.x - s.position.x, s.goal.z - s.position.z) < 10) return;
  const risk = danger.along(s.side, [s.position, ...s.path.slice(s.waypoint)]);
  if (risk < 8 || risk < (s.pathRisk ?? 0) * 1.5) { s.pathAge = 1; return; }
  const p = world.path(s.position, s.goal, s);
  if (p) { s.path = p; s.waypoint = 0; }
}

/** Walks the path, avoids walls and comrades, turns and animates. */
export function moveSoldier(s, dt, world, neighbours, danger) {
  const p = s.position;
  if (!s.crouching) s.prone = false; // whatever makes him stand up also gets him off the ground
  if (s.prone !== s.wasProne) { s.wasProne = s.prone; s.changing = LYING.change; s.shotIn = Math.max(s.shotIn, LYING.change + 0.2); s.targetTime = 0; }
  s.changing = Math.max(0, (s.changing ?? 0) - dt);
  let wx = 0, wz = 0, want = 0;
  if (s.goal && s.throwLeft <= 0) {
    if (!s.path) { s.path = world.path(p, s.goal, s); s.waypoint = 0; } else reconsider(s, dt, world, danger);
    if (s.path) {
      while (s.waypoint < s.path.length) {
        const w = s.path[s.waypoint], last = s.waypoint === s.path.length - 1;
        if (Math.hypot(w.x - p.x, w.z - p.z) > (last ? 0.35 : 0.7)) break;
        s.waypoint++;
      }
      if (s.waypoint >= s.path.length) halt(s);
      else {
        const w = s.path[s.waypoint], next = s.path[s.waypoint + 1], l = Math.hypot(w.x - p.x, w.z - p.z);
        wx = (w.x - p.x) / l; wz = (w.z - p.z) / l;
        want = BODY.speed[s.prone ? 'crawl' : s.crouching ? 'crouch' : s.pace] * s.stride;
        if (!next) want *= Math.min(1, 0.45 + l * 0.45); // slows down to stop
        else if (l < 1.6) { // and a little for a sharp corner
          const nl = Math.hypot(next.x - w.x, next.z - w.z) || 1, along = (wx * (next.x - w.x) + wz * (next.z - w.z)) / nl;
          want *= 1 - 0.35 * clamp(0.6 - along, 0, 1);
        }
      }
    }
  } else if (s.step) { // small side step when peeking round a corner
    const dx = s.step.x - p.x, dz = s.step.z - p.z, l = Math.hypot(dx, dz);
    if (l > 0.08) { wx = dx / l; wz = dz / l; want = Math.min(2.4, l / Math.max(dt, 0.01)); }
  }
  if (s.changing > 0) want *= 0.3;
  s.moving = want > (s.prone ? 0.2 : 0.5);

  // keep a little space between men, and go round whoever stands or comes in the way
  let sx = 0, sz = 0;
  for (const n of neighbours) {
    if (n === s || !n.alive) continue;
    const dx = p.x - n.position.x, dz = p.z - n.position.z, dd = dx * dx + dz * dz;
    if (dd < 1e-6 || dd > 20) continue;
    const l = Math.sqrt(dd);
    if (l < 1) { const k = (1 - l) * 3 / l; sx += dx * k; sz += dz * k; }
    if (!s.goal || want < 1) continue;
    const ahead = -(dx * wx + dz * wz), side = dx * -wz + dz * wx; // side: how far to his right he himself passes
    if (ahead < 0.2 || Math.abs(side) > 0.85) continue;
    const pace = (n.velocity?.x ?? 0) * wx + (n.velocity?.z ?? 0) * wz;
    const reach = pace < -1 ? 4.5 : 2.6; // whoever comes towards him needs more room
    if (ahead > reach) continue;
    if (pace > want * 0.6) { if (l < 1.7) want = Math.min(want, Math.max(1.5, pace)); continue; } // same way: fall in behind
    const push = (Math.abs(side) < 0.12 ? 1 : Math.sign(side)) * (0.95 - Math.abs(side)) * 2.4 * (1.1 - ahead / reach);
    sx += -wz * push; sz += wx * push;
  }
  const blend = 1 - Math.exp(-(s.pace === 'sprint' ? 8 : 6.5) * dt);
  s.velocity.x += (wx * want + sx - s.velocity.x) * blend;
  s.velocity.z += (wz * want + sz - s.velocity.z) * blend;
  world.moveBody(s, dt);

  if (s.goal && !s.changing) {
    s.stuck += dt;
    if (s.stuck > 0.9) {
      if (Math.hypot(p.x - s.lastX, p.z - s.lastZ) < (s.prone ? 0.2 : 0.5)) {
        s.path = null;
        if (++s.stuckCount > 2) { s.badCover = s.cover?.point ?? null; world.release(s); halt(s); s.atCover = false; s.gaveUp = true; }
        else { const a = Math.random() * 6.283; s.velocity.x += Math.cos(a) * 3; s.velocity.z += Math.sin(a) * 3; }
      } else s.stuckCount = 0;
      s.stuck = 0; s.lastX = p.x; s.lastZ = p.z;
    }
  }

  // turning: towards what he aims at, else where he walks, else slowly looking around
  let yaw = s.lookYaw;
  if (yaw === null) {
    if (s.moving) yaw = Math.atan2(-wx, -wz);
    else { s.scan += dt; yaw = (s.restYaw ?? s.yaw) + Math.sin(s.scan * 0.5) * 0.6; }
  }
  const diff = Math.atan2(Math.sin(yaw - s.yaw), Math.cos(yaw - s.yaw));
  const turn = (s.prone ? 1.8 : 7) * dt;
  s.yaw += clamp(diff, -turn, turn);
  s.yawError = Math.abs(diff);

  s.flinchIn = Math.max(0, s.flinchIn - dt);
  s.animHold = Math.max(0, s.animHold - dt);
  s.play(s.prone ? 'prone' : s.moving && !s.crouching ? 'run' : s.crouching ? 'crouch' : 'idle');
  s.object3D.position.copy(p);
  s.object3D.rotation.y = s.yaw;
}

function placeholder(THREE, side) {
  const object3D = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.1, 4, 8), new THREE.MeshLambertMaterial({ color: side === 'poland' ? 0x8a7a4a : 0x59645a }));
  mesh.position.y = 0.87; object3D.add(mesh);
  return { object3D, play() {} };
}
