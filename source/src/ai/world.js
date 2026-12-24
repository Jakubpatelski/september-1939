// Everything the AI asks of the map: line of sight, collision, paths and cover.
import { BODY, dist2D } from './config.js';

const CELL = 8;

export function createWorld(ctx) {
  let danger = null;
  const { THREE } = ctx;
  const o = new THREE.Vector3(), d = new THREE.Vector3();
  let grid = null, gridSource = null, gridCount = -1;
  let pathBudget = 0;
  const reserved = new Map(); // cover point -> actor

  function buildGrid(colliders) {
    grid = new Map(); gridSource = colliders; gridCount = colliders.length;
    for (const b of colliders) {
      if (!b?.min) continue;
      const x1 = Math.floor((b.max.x + 1) / CELL), z1 = Math.floor((b.max.z + 1) / CELL);
      for (let x = Math.floor((b.min.x - 1) / CELL); x <= x1; x++)
        for (let z = Math.floor((b.min.z - 1) / CELL); z <= z1; z++) {
          const k = x * 4096 + z;
          if (!grid.has(k)) grid.set(k, []);
          grid.get(k).push(b);
        }
    }
  }

  /** Is this place in front of the player's gun? */
  function inLane(at) {
    const p = ctx.player, dx = at.x - p.position.x, dz = at.z - p.position.z, sin = Math.sin(p.yaw), cos = Math.cos(p.yaw), along = -sin * dx - cos * dz;
    return along > 0.5 && along < 16 && Math.abs(dx * cos - dz * sin) < 1.2;
  }

  const world = {
    inLane,
    useDanger(d) { danger = d; },
    dangerAt: (side, x, z) => (danger ? danger.at(side, x, z) : 0),
    beginFrame() { pathBudget = 1; },

    ground(x, z) {
      const y = ctx.map?.groundHeight?.(x, z);
      return Number.isFinite(y) ? y : 0;
    },

    /** Distance to the first obstacle between two points, or Infinity when the line is clear. */
    blockedAt(ax, ay, az, bx, by, bz) {
      if (!ctx.map?.raycast) return Infinity;
      d.set(bx - ax, by - ay, bz - az);
      const len = d.length();
      if (len < 0.05) return Infinity;
      d.divideScalar(len); o.set(ax, ay, az);
      const hit = ctx.map.raycast(o, d, len);
      return hit && hit.distance < len - 0.05 ? hit.distance : Infinity;
    },
    clear(ax, ay, az, bx, by, bz) { return world.blockedAt(ax, ay, az, bx, by, bz) === Infinity; },

    /** Pushes a standing body out of walls. Changes pos. */
    collide(pos) {
      const colliders = ctx.map?.colliders;
      if (!colliders) return;
      if (colliders !== gridSource || colliders.length !== gridCount) buildGrid(colliders);
      const near = grid.get(Math.floor(pos.x / CELL) * 4096 + Math.floor(pos.z / CELL));
      if (!near) return;
      const r = BODY.radius;
      for (const b of near) {
        if (b.max.y < pos.y + BODY.step || b.min.y > pos.y + BODY.height.stand) continue;
        const cx = Math.max(b.min.x, Math.min(pos.x, b.max.x)), cz = Math.max(b.min.z, Math.min(pos.z, b.max.z));
        const dx = pos.x - cx, dz = pos.z - cz, dd = dx * dx + dz * dz;
        if (dd >= r * r) continue;
        if (dd > 1e-8) {
          const l = Math.sqrt(dd), push = (r - l) / l;
          pos.x += dx * push; pos.z += dz * push;
        } else { // centre is inside the box: leave by the nearest face
          const left = pos.x - b.min.x, right = b.max.x - pos.x, back = pos.z - b.min.z, front = b.max.z - pos.z;
          const m = Math.min(left, right, back, front);
          if (m === left) pos.x = b.min.x - r; else if (m === right) pos.x = b.max.x + r;
          else if (m === back) pos.z = b.min.z - r; else pos.z = b.max.z + r;
        }
      }
    },

    moveBody(s, dt) {
      const p = s.position, v = s.velocity;
      if (ctx.physics?.moveBody) {
        ctx.physics.moveBody(p, v, dt, { radius: BODY.radius, height: BODY.height[s.prone ? 'prone' : s.crouching ? 'crouch' : 'stand'], step: BODY.step });
        return;
      }
      p.x += v.x * dt; p.z += v.z * dt;
      world.collide(p);
      p.y += (world.ground(p.x, p.z) - p.y) * (1 - Math.exp(-14 * dt));
    },

    /** Is there room for a man lying here with his head towards (dx, dz), and does he see `target` over the ground? */
    canLie(s, dx, dz, target = null) {
      const p = s.position, l = Math.hypot(dx, dz) || 1, x = dx / l, z = dz / l, flat = (a, b) => Math.abs(a - b) < 0.4;
      if (!flat(p.y, world.ground(p.x, p.z))) return false; // not upstairs, on steps or on a wall
      let last = p.y;
      for (const back of [-0.4, 0.5, 1.2]) {
        const bx = p.x - x * back, bz = p.z - z * back, y = world.ground(bx, bz);
        if (Math.abs(y - p.y) > (back > 1 ? 0.65 : 0.4) || Math.abs(y - last) > 0.45 || (ctx.map?.isWalkable && !ctx.map.isWalkable(bx, bz))) return false;
        if (ctx.physics?.blocked?.(bx, y, bz, 0.2, BODY.height.prone, 0.15)) return false;
        if (back > 0) last = y; // the ground may rise or fall evenly under him
      }
      if (!target) return true;
      const e = target.position, y = p.y + BODY.eye.prone - 0.08, pose = target.prone ? 'prone' : target.crouching ? 'crouch' : 'stand';
      return world.clear(p.x, y, p.z, e.x, e.y + BODY.chest[pose], e.z);
    },

    /** Returns waypoints, or null when this frame's path budget is spent (ask again next frame). */
    path(from, to, s) {
      if (!ctx.map?.findPath) return [to.clone()];
      if (pathBudget <= 0) return null;
      pathBudget--;
      const caution = s?.caution ?? 1, p = ctx.map.findPath(from, to, s && danger ? danger.cost(s.side, caution) : null);
      if (!p?.length) return [to.clone()];
      if (s && danger) { const way = [from, ...p]; danger.use(s.side, way); s.pathRisk = danger.along(s.side, way); s.pathAge = 0; }
      return p;
    },

    // --- cover ---
    release(actor) { if (actor.cover) { reserved.delete(actor.cover.point); actor.cover = null; } },
    claim(actor, cover) { world.release(actor); reserved.set(cover.point, actor); actor.cover = cover; },
    clearReservations() { reserved.clear(); gridSource = null; },

    /**
     * Does this point protect a crouching man from the threat, and how can he shoot back?
     * peek: {x,z} is the side step needed to see the threat ({0,0} means just stand up), null when he cannot.
     */
    inspect(point, threat, only = false) {
      const y = world.ground(point.x, point.z), ty = threat.y + 1.4;
      const shield = world.blockedAt(point.x, y + 0.65, point.z, threat.x, ty, threat.z);
      const hidden = shield < 4;
      if (only) return { hidden, peek: null };
      let peek = null;
      const eye = y + BODY.eye.stand;
      if (world.clear(point.x, eye, point.z, threat.x, ty, threat.z)) peek = { x: 0, z: 0 };
      else {
        const l = dist2D(point, threat) || 1, px = -(threat.z - point.z) / l, pz = (threat.x - point.x) / l;
        for (const s of [1.1, -1.1]) {
          const x = point.x + px * s, z = point.z + pz * s;
          if (world.clear(point.x, eye, point.z, x, eye, z) && world.clear(x, eye, z, threat.x, ty, threat.z)) { peek = { x: px * s, z: pz * s }; break; }
        }
      }
      return { hidden, peek };
    },

    /** Best free cover near an actor. opts: threat, goal (move towards it), centre + leash (stay near), reach, minGain */
    findCover(actor, { threat, goal, centre, leash = Infinity, reach = 24, minGain = -Infinity, range = 60, others = null }) {
      const points = ctx.map?.coverPoints;
      if (!points?.length) return null;
      const p = actor.position, own = goal ? dist2D(p, goal) : 0;
      const friendly = ctx.player?.alive && actor.side === ctx.side;
      const list = [], grenades = ctx.weapons?.liveGrenades ?? [];
      for (const c of points) {
        const holder = reserved.get(c);
        if (holder && holder !== actor && holder.alive) continue;
        if (actor.badCover === c || c.gone) continue;
        if (grenades.some(g => dist2D(g.position, c) < (g.radius ?? 6) + 1)) continue;
        if (friendly && dist2D(ctx.player.position, c) < 1.7) continue; // that one is the player's
        const away = dist2D(p, c);
        if (away > reach || (centre && dist2D(c, centre) > leash)) continue;
        let cost = away;
        if (goal) {
          const gain = own - dist2D(c, goal);
          if (gain < minGain) continue;
          cost -= gain * 0.9;
        }
        if (threat) {
          const t = dist2D(c, threat);
          if (t < 7) cost += (7 - t) * 5;
          if (t > range * 0.8) cost += (t - range * 0.8) * 0.8;
        }
        if (friendly && inLane(c)) cost += 9; // not in front of the player's gun
        if (threat && danger) { // the way there matters as much as the place
          for (const t of [0.35, 0.7, 1]) cost += Math.min(2, danger.at(actor.side, p.x + (c.x - p.x) * t, p.z + (c.z - p.z) * t)) * (t === 1 ? 2.5 : away * 0.32);
        }
        list.push({ point: c, cost: cost + Math.random() * 3 });
      }
      for (const c of list) for (const q of reserved.keys()) if (q !== c.point && reserved.get(q) !== actor && reserved.get(q).alive && dist2D(q, c.point) < 2.2) { c.cost += 6; break; } // not on top of each other
      list.sort((a, b) => a.cost - b.cost);
      if (!threat) return list.length ? { point: list[0].point, peek: { x: 0, z: 0 }, hidden: false } : null;
      let best = null;
      for (const c of list.slice(0, 7)) {
        const look = world.inspect(c.point, threat);
        let cost = c.cost + (look.hidden ? 0 : 16) + (look.peek ? 0 : 12);
        if (look.hidden && others) for (const e of others) if (!world.inspect(c.point, e, true).hidden) cost += 9; // a second enemy looks in from the side
        if (!best || cost < best.cost) best = { point: c.point, peek: look.peek, hidden: look.hidden, cost };
      }
      return best && (best.hidden || best.peek) ? best : null;
    },
  };
  return world;
}
