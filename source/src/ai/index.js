// Computer-controlled soldiers for both sides.
//   ai.spawn(side, position, { weaponId, order, health, grenades, yaw }) -> Actor
//   ai.setOrder(actor, { type: 'attack' | 'defend' | 'follow' | 'retreat', position, radius?, via?, support? })   via: attack round this point; support: keep firing at where the enemy was; follow keeps near the player, retreat runs without fighting
//   ai.actors, ai.clear(), ai.count(side)
// Without an order, Poland defends and Germany attacks the nearest objective still in play.
import { ATTACK_RADIUS, CORPSES, FLANK_SECONDS, HANDLING, SIDES, SKILL, dist2D } from './config.js';
import { createWorld } from './world.js';
import { createSoldier, moveSoldier } from './soldier.js';
import { createBrain } from './brain.js';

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
      if (s.order?.type === 'follow' && ctx.player) return { type: 'follow', position: ctx.player.position, radius: 6 };
      if (s.order?.via) { // first round the side, then at the place itself
        if (now < s.order.until && dist2D(s.position, s.order.via) > 6) return s.viaOrder;
        s.order.via = null; if (s.state === 'march' || s.state === 'flank') { s.goal = null; s.state = 'idle'; }
      }
      if (s.order?.position) return s.order;
      let best = null;
      for (const o of ctx.map?.objectives ?? []) if (!best || dist2D(o.position, s.position) < dist2D(best.position, s.position)) best = o;
      return { type: s.side === 'poland' ? 'defend' : 'attack', position: best?.position ?? (s.post ??= s.position.clone()), radius: best?.radius };
    },
    /** A personal spot around the ordered position, so men do not pile up on one point. */
    slot(s, order) {
      if (s.slotFor !== order.position || order.type === 'follow') {
        s.slotFor = order.position;
        s.slotAngle ??= Math.random() * 6.283;
        const r = order.type === 'follow' ? 4 : Math.min(order.radius ?? ATTACK_RADIUS, 12) * (0.25 + Math.random() * 0.5);
        s.slotPos = new THREE.Vector3(order.position.x + Math.cos(s.slotAngle) * r, order.position.y ?? 0, order.position.z + Math.sin(s.slotAngle) * r);
      }
      return s.slotPos;
    },
    /** Some of the squad must stay and fire while the rest move. */
    mayAdvance(s) {
      let near = 0, moving = 0;
      for (const a of actors) if (a !== s && a.isAI && a.alive && a.side === s.side && dist2D(a.position, s.position) < 28) { near++; if (a.goal) moving++; }
      return moving <= near * 0.45;
    },
    frontYaw: side => (side === 'poland' ? Math.PI : 0),
  };

  function withPlayer(side) {
    const list = actors.filter(a => a.side === side);
    const p = ctx.player;
    if (p && (p.side ?? ctx.side) === side) list.push(p);
    return list;
  }

  const brain = createBrain(ctx, world, team);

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
      moveSoldier(s, dt, world, bodies);
    }
    for (const s of [...actors]) if (s.isAI && !s.alive && (s.deadFor > CORPSES.seconds || dead > CORPSES.max)) { remove(s); dead--; }
  }

  ctx.events?.on('weapon:fired', brain.hearShot);

  return {
    actors, spawn, setOrder, remove, clear, update, reset: clear,
    count: side => actors.reduce((n, a) => n + (a.alive && a.side === side ? 1 : 0), 0),
  };
}
