// The body of one soldier: the shared Actor fields, walking, turning, animation and damage.
import { BODY, HANDLING, SIDES, clamp } from './config.js';

let nextId = 1;

export function createSoldier(ctx, world, side, position, opts, weaponId) {
  const { THREE } = ctx;
  const model = ctx.models?.soldier?.(side) ?? placeholder(THREE, side);
  const s = {
    id: `${side}-${nextId++}`, side, isAI: true,
    position: new THREE.Vector3().copy(position), velocity: new THREE.Vector3(),
    health: opts.health ?? 100, alive: true, crouching: false, object3D: model.object3D,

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
    yaw: opts.yaw ?? (side === 'poland' ? Math.PI : 0), lookYaw: null, scan: Math.random() * 6, step: null,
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

export function moveTo(s, pos, pace = 'run') {
  if (s.goal && Math.hypot(s.goal.x - pos.x, s.goal.z - pos.z) < 0.5) { s.pace = pace; return; }
  s.goal = pos.clone(); s.path = null; s.waypoint = 0; s.pace = pace; s.stuck = 0; s.stuckCount = 0;
}
export function halt(s) { s.goal = null; s.path = null; }

/** Walks the path, avoids walls and comrades, turns and animates. */
export function moveSoldier(s, dt, world, neighbours) {
  const p = s.position;
  let wx = 0, wz = 0, want = 0;
  if (s.goal && s.throwLeft <= 0) {
    if (!s.path) { s.path = world.path(p, s.goal); s.waypoint = 0; }
    if (s.path) {
      while (s.waypoint < s.path.length) {
        const w = s.path[s.waypoint], last = s.waypoint === s.path.length - 1;
        if (Math.hypot(w.x - p.x, w.z - p.z) > (last ? 0.35 : 0.8)) break;
        s.waypoint++;
      }
      if (s.waypoint >= s.path.length) halt(s);
      else {
        const w = s.path[s.waypoint], l = Math.hypot(w.x - p.x, w.z - p.z);
        wx = (w.x - p.x) / l; wz = (w.z - p.z) / l;
        want = BODY.speed[s.crouching ? 'crouch' : s.pace];
      }
    }
  } else if (s.step) { // small side step when peeking round a corner
    const dx = s.step.x - p.x, dz = s.step.z - p.z, l = Math.hypot(dx, dz);
    if (l > 0.08) { wx = dx / l; wz = dz / l; want = Math.min(2.4, l / Math.max(dt, 0.01)); }
  }
  s.moving = want > 0.5;

  // keep a little space between men
  let sx = 0, sz = 0;
  for (const n of neighbours) {
    if (n === s || !n.alive) continue;
    const dx = p.x - n.position.x, dz = p.z - n.position.z, dd = dx * dx + dz * dz;
    if (dd < 0.81 && dd > 1e-6) { const l = Math.sqrt(dd), k = (0.9 - l) * 3 / l; sx += dx * k; sz += dz * k; }
  }
  const blend = 1 - Math.exp(-10 * dt);
  s.velocity.x += (wx * want + sx - s.velocity.x) * blend;
  s.velocity.z += (wz * want + sz - s.velocity.z) * blend;
  world.moveBody(s, dt);

  if (s.goal) {
    s.stuck += dt;
    if (s.stuck > 0.9) {
      if (Math.hypot(p.x - s.lastX, p.z - s.lastZ) < 0.5) {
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
  s.yaw += clamp(diff, -7 * dt, 7 * dt);
  s.yawError = Math.abs(diff);

  s.flinchIn = Math.max(0, s.flinchIn - dt);
  s.animHold = Math.max(0, s.animHold - dt);
  s.play(s.moving && !s.crouching ? 'run' : s.crouching ? 'crouch' : 'idle');
  s.object3D.position.copy(p);
  s.object3D.rotation.y = s.yaw;
}

function placeholder(THREE, side) {
  const object3D = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.1, 4, 8), new THREE.MeshLambertMaterial({ color: side === 'poland' ? 0x8a7a4a : 0x59645a }));
  mesh.position.y = 0.87; object3D.add(mesh);
  return { object3D, play() {} };
}
