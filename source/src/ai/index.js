// Computer-controlled soldiers for both sides.
//   ai.spawn(side, position, { weaponId, order, health, grenades, yaw }) -> Actor
//   ai.setOrder(actor, { type: 'attack' | 'defend' | 'follow' | 'retreat', position, radius?, via?, support? })   via: attack round this point; support: keep firing at where the enemy was; follow keeps near the player, retreat runs without fighting
//   ai.actors, ai.clear(), ai.count(side), ai.crossfire(): cost grid for map.findPath, for people who want to stay out of the fighting
// Without an order, Poland defends and Germany attacks the nearest objective still in play.
import { ATTACK_RADIUS, CORPSES, FLANK_SECONDS, FOLLOW, HANDLING, SIDES, SKILL, dist2D } from './config.js';
import { createWorld } from './world.js';
import { createSoldier, moveSoldier } from './soldier.js';
import { createBrain } from './brain.js';
import { createDanger } from './danger.js';

const other = side => (side === 'poland' ? 'germany' : 'poland');

export function create(ctx) {
  const { THREE } = ctx;
  const actors = [];
  const world = createWorld(ctx);
  const spawned = { poland: 0, germany: 0 };
  const grenadeWait = { poland: 8, germany: 8 };
  let now = 0;
  let shooters = []; // soldiers allowed to aim properly at the player

  const team = {
    soldiers: side => actors.filter(a => a.side === side && a.isAI),
    friendsOf: side => withPlayer(side),
    enemiesOf: side => withPlayer(other(side)),
    playerSlot: s => shooters.includes(s),
    grenadeReady: side => grenadeWait[side] <= 0,
    grenadeThrown: (side, gap) => { grenadeWait[side] = gap * (0.7 + Math.random() * 0.6); },

    orderOf(s) {
      if (s.order?.type === 'follow' && ctx.player) return { type: 'follow', position: ctx.player.position, radius: FOLLOW.near };
      if (s.order?.via) { // first round the side, then at the place itself
        if (now < s.order.until && dist2D(s.position, s.order.via) > 6) return s.viaOrder;
        s.order.via = null; if (s.state === 'march' || s.state === 'flank') { s.goal = null; s.state = 'idle'; }
      }
      if (s.order?.position) return s.order;
      let best = null;
      for (const o of ctx.map?.objectives ?? []) if (!best || dist2D(o.position, s.position) < dist2D(best.position, s.position)) best = o;
      return { type: s.side === (ctx.attacker || 'germany') ? 'attack' : 'defend', position: best?.position ?? (s.post ??= s.position.clone()), radius: best?.radius };
    },
    /** A personal spot around the ordered position, so men do not pile up on one point. */
    slot(s, order) {
      if (order.type === 'follow') return followSlot(s);
      if (s.slotFor !== order.position) {
        s.slotFor = order.position;
        s.slotAngle ??= Math.random() * 6.283;
        const r = Math.min(order.radius ?? ATTACK_RADIUS, 12) * (0.25 + Math.random() * 0.5);
        s.slotPos = new THREE.Vector3(order.position.x + Math.cos(s.slotAngle) * r, order.position.y ?? 0, order.position.z + Math.sin(s.slotAngle) * r);
      }
      return s.slotPos;
    },
    /** Some of the squad must stay and fire while the rest move. */
    mayAdvance(s) {
      let near = 0, moving = 0;
      for (const a of actors) if (a !== s && a.isAI && a.alive && a.side === s.side && dist2D(a.position, s.position) < 28) { near++; if (a.goal && !a.prone) moving++; } // a crawling man takes long and still counts as one who stays
      return moving <= near * 0.45;
    },
    /** Is he standing in front of the player's gun? */
    inLane: s => world.inLane(s.position),
    /** At rest the squad looks to different sides. */
    watchYaw: s => lead.yaw + [0.9, -0.9, Math.PI, 0][Math.max(0, squad().indexOf(s)) % 4],
    frontYaw: side => (side === (ctx.attacker || 'germany') ? 0 : Math.PI),
  };

  // The squad walks behind and beside the player, seen in the direction the player walks, never in front of the gun.
  const lead = { x: 0, z: 0, yaw: 0, set: false };
  const PLACES = [[-2.6, 2.4], [2.6, 2.6], [-0.6, 4.8], [2, 5.4]];
  function watchLeader() {
    const p = ctx.player?.position; if (!p) return;
    const dx = p.x - lead.x, dz = p.z - lead.z, l = Math.hypot(dx, dz);
    if (!lead.set || l > 12) { lead.x = p.x; lead.z = p.z; lead.yaw = ctx.player.yaw ?? 0; lead.set = true; }
    else if (l > 1.5) { const yaw = Math.atan2(-dx, -dz); lead.yaw += Math.atan2(Math.sin(yaw - lead.yaw), Math.cos(yaw - lead.yaw)) * 0.5; lead.x = p.x; lead.z = p.z; }
  }
  const squad = () => actors.filter(a => a.isAI && a.alive && a.order?.type === 'follow');
  /** His place in the squad. Where a wall is in the way, the nearest free one round the player that no comrade has. */
  function followSlot(s) {
    const men = squad(), p = ctx.player.position, me = Math.max(0, men.indexOf(s)), taken = [];
    const free = (x, z) => (!ctx.map?.isWalkable || ctx.map.isWalkable(x, z)) && world.clear(p.x, p.y + 1, p.z, x, world.ground(x, z) + 1, z)
      && taken.every(t => Math.hypot(t.x - x, t.z - z) > 1.4);
    for (let i = 0; i <= me; i++) {
      const [side, back] = PLACES[i % PLACES.length], r = Math.hypot(side, back), a = Math.atan2(side, back) + lead.yaw;
      let at = null;
      for (const [far, ahead] of [[r, false], [2.4, false], [r, true], [1.8, true]]) {
        for (let k = 0; k < 12 && !at; k++) { // 0, then a little further to each side in turn
          const b = a + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.5, x = p.x + Math.sin(b) * far, z = p.z + Math.cos(b) * far;
          if (free(x, z) && (ahead || !world.inLane({ x, z }))) at = new THREE.Vector3(x, p.y, z);
        }
        if (at) break;
      }
      if (i === me) return at ?? s.position.clone(); // no room at all: stays where he is
      if (at) taken.push(at);
    }
  }

  function withPlayer(side) {
    const list = actors.filter(a => a.side === side);
    const p = ctx.player;
    if (p && (p.side ?? ctx.side) === side) list.push(p);
    return list;
  }

  const brain = createBrain(ctx, world, team);
  const danger = createDanger(ctx, world, team);
  world.useDanger(danger);

  function applySkill(s) {
    // The player's own side always fights at the normal level; difficulty changes the enemy.
    s.skill = SKILL[s.side === ctx.side ? 'normal' : ctx.difficulty] ?? SKILL.normal;
  }

  function spawn(side, position, opts = {}) {
    const squad = SIDES[side].squad;
    const weaponId = HANDLING[opts.weaponId ?? opts.weapon] ? (opts.weaponId ?? opts.weapon) : squad[spawned[side]++ % squad.length];
    const s = createSoldier(ctx, world, side, position, opts, weaponId);
    const def = ctx.weapons?.DEFS?.[weaponId], h = s.handling;
    s.interval = def?.rpm ? Math.max(60 / def.rpm, h.role === 'rifle' ? h.interval : 0) : h.interval;
    s.mag = def?.mag ?? h.mag; s.ammo = s.mag;
    s.reloadTime = (def?.reloadTime ?? h.reload) * 1.15;
    s.onHurt = from => brain.hurt(s, from);
    applySkill(s);
    if (opts.order) setOrder(s, opts.order);
    actors.push(s);
    ctx.scene?.add(s.object3D);
    return s;
  }

  function setOrder(s, order) {
    s.order = order ? { ...order, position: order.position?.clone?.() ?? order.position } : null;
    if (order?.via) { s.order.until = now + FLANK_SECONDS; s.viaOrder = { type: 'attack', flank: true, position: order.via.clone(), radius: 7 }; }
    s.slotFor = undefined;
    if (!s.target && s.alive) { world.release(s); s.state = 'idle'; s.goal = null; s.path = null; s.atCover = false; s.step = null; s.crouching = false; }
  }

  function remove(s) {
    world.release(s);
    s.object3D?.parent?.remove(s.object3D);
    s.object3D?.userData.model?.dispose?.(); // frees the texture of his bones
    const i = actors.indexOf(s);
    if (i >= 0) actors.splice(i, 1);
  }

  function clear() {
    for (const s of actors.filter(a => a.isAI)) remove(s);
    actors.length = 0;
    world.clearReservations();
    danger.clear(); lead.set = false;
    shooters = [];
    grenadeWait.poland = grenadeWait.germany = 8;
  }

  function assignShooters() {
    const p = ctx.player;
    if (!p?.alive) { shooters = []; return; }
    const slots = (SKILL[ctx.difficulty] ?? SKILL.normal).playerSlots;
    shooters = actors.filter(a => a.isAI && a.alive && a.known.get(p)?.visible)
      .sort((a, b) => dist2D(a.position, p.position) - dist2D(b.position, p.position)).slice(0, slots);
  }

  let slotTimer = 0;
  function update(dt) {
    now += dt;
    world.beginFrame();
    danger.update(dt); watchLeader();
    grenadeWait.poland -= dt; grenadeWait.germany -= dt;
    if ((slotTimer -= dt) <= 0) { slotTimer = 0.5; assignShooters(); }

    const bodies = withPlayer('poland').concat(withPlayer('germany'));
    let dead = 0;
    for (const s of [...actors]) {
      if (!s.isAI) continue; // vehicles or others added by another part look after themselves
      if (!s.alive) { s.deadFor += dt; dead++; continue; }
      s.sinceThink = (s.sinceThink ?? 0) + dt;
      if ((s.think -= dt) <= 0) {
        s.think = 0.2 + Math.random() * 0.1;
        applySkill(s);
        brain.think(s, s.sinceThink);
        s.sinceThink = 0;
      }
      brain.fight(s, dt);
      moveSoldier(s, dt, world, bodies, danger);
    }
    for (const s of [...actors]) if (s.isAI && !s.alive && (s.deadFor > CORPSES.seconds || dead > CORPSES.max)) { remove(s); dead--; }
  }

  ctx.events?.on('weapon:fired', e => { brain.hearShot(e); danger.shot(e); });
  ctx.events?.on('actor:killed', ({ actor }) => { if (actor?.side === 'poland' || actor?.side === 'germany') danger.fallen(actor.side, actor.position); });

  return {
    actors, crossfire: () => danger.crossfire(actors, ctx.player), spawn, setOrder, remove, clear, update, reset: clear,
    count: side => actors.reduce((n, a) => n + (a.alive && a.side === side ? 1 : 0), 0),
  };
}
