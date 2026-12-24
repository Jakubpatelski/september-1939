// Where it is dangerous to walk, for each side: ground the known enemies can see, places where comrades have just
// fallen, and ground many comrades are already using. Paths go round it when the way round is not too long.
import { DANGER, HANDLING } from './config.js';

const CELL = 3; // metres

export function createDanger(ctx, world, team) {
  let n = 0, half = 0, map = null, now = 0, debt = 0;
  const sides = {};
  let fire = null, fireAt = null, civil = null; // where bullets fly

  function resize() {
    map = ctx.map; half = map?.bounds ? map.bounds.max + 1 : 100; n = Math.ceil((2 * half) / CELL);
    fire = new Float32Array(n * n); fireAt = new Float32Array(n * n).fill(-1e4); civil = { cell: CELL, n, half, data: new Float32Array(n * n) };
    for (const side of ['poland', 'germany']) sides[side] = {
      seen: new Float32Array(n * n), at: new Float32Array(n * n).fill(-1e4),
      loss: new Float32Array(n * n), lossAt: new Float32Array(n * n).fill(-1e4),
      used: new Float32Array(n * n), usedAt: new Float32Array(n * n).fill(-1e4),
      foes: [], cost: { cell: CELL, n, half, data: new Float32Array(n * n) },
    };
  }
  const index = (x, z) => {
    const i = Math.floor((x + half) / CELL), j = Math.floor((z + half) / CELL);
    return i < 0 || j < 0 || i >= n || j >= n ? -1 : j * n + i;
  };
  // A value that fades with time, and adding to it.
  const faded = (v, at, k, life) => v[k] * Math.max(0, 1 - (now - at[k]) / life);
  function stamp(v, at, k, amount, life, most) { v[k] = Math.min(most, faded(v, at, k, life) + amount); at[k] = now; }

  /** What a side knows of the enemy, from all its men together. */
  function gather(side) {
    const best = new Map();
    for (const s of team.soldiers(side)) if (s.alive) for (const k of s.known.values()) {
      if (k.awareness < 0.6 || !k.actor.alive) continue;
      const b = best.get(k.actor); if (!b || k.age < b.age) best.set(k.actor, k);
    }
    sides[side].foes = [...best.values()].slice(0, 12).map((k) => ({ x: k.pos.x, y: k.pos.y + 1.5, z: k.pos.z, weight: HANDLING[k.actor.weaponId]?.role === 'mg' ? 1.7 : 1 }));
  }

  function look(side) {
    const S = sides[side], men = team.soldiers(side).filter((s) => s.alive);
    if (!men.length) return;
    const s = men[(Math.random() * men.length) | 0], r = Math.sqrt(Math.random()) * DANGER.look, a = Math.random() * 6.283;
    let x = s.position.x + Math.cos(a) * r, z = s.position.z + Math.sin(a) * r;
    const k = index(x, z); if (k < 0 || now - S.at[k] < 1.5) return;
    x = ((k % n) + 0.5) * CELL - half; z = (((k / n) | 0) + 0.5) * CELL - half;
    let sum = 0, rays = 0; const y = world.ground(x, z) + 1.15;
    for (const f of S.foes) {
      const d = Math.hypot(f.x - x, f.z - z); if (d > DANGER.range) continue;
      if (++rays > 5) break;
      if (world.clear(f.x, f.y, f.z, x, y, z)) sum += f.weight * (1.25 - d / DANGER.range);
    }
    S.seen[k] = now - S.at[k] < 6 ? (S.seen[k] + sum) / 2 : sum; S.at[k] = now;
  }

  let gatherIn = 0;
  const api = {
    update(dt) {
      if (map !== ctx.map || (ctx.map?.bounds && ctx.map.bounds.max + 1 !== half)) resize();
      now += dt;
      if ((gatherIn -= dt) <= 0) { gatherIn = 0.5; gather('poland'); gather('germany'); }
      debt = Math.min(12, debt + dt * DANGER.cellsPerSecond);
      for (; debt >= 1; debt--) { const side = (debt | 0) % 2 ? 'poland' : 'germany'; if (sides[side].foes.length) look(side); }
    },
    fallen(side, p) {
      if (!n) return;
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) { const k = index(p.x + dx * CELL, p.z + dz * CELL); if (k >= 0) stamp(sides[side].loss, sides[side].lossAt, k, dx || dz ? 0.6 : 1.2, DANGER.lossSeconds, 3); }
    },
    /** How exposed a place is for this side, 0 = nobody is known to see it. */
    at(side, x, z) {
      if (!n) return 0;
      const k = index(x, z), S = sides[side]; return k < 0 ? 0 : faded(S.seen, S.at, k, DANGER.seenSeconds) + faded(S.loss, S.lossAt, k, DANGER.lossSeconds) * 0.5;
    },
    along(side, path, from = 0, metres = 25) {
      let sum = 0, left = metres;
      for (let i = Math.max(1, from); i < path.length && left > 0; i++) {
        const a = path[i - 1], b = path[i], l = Math.hypot(b.x - a.x, b.z - a.z), m = Math.max(1, Math.ceil(l / CELL));
        for (let q = 0; q < m; q++) sum += api.at(side, a.x + (b.x - a.x) * (q + 0.5) / m, a.z + (b.z - a.z) * (q + 0.5) / m) * (l / m);
        left -= l;
      }
      return sum;
    },
    /** Extra cost per metre for the path search. caution: 0 = does not care, 1 = normal. */
    cost(side, caution) {
      if (!n) return null;
      const S = sides[side], c = S.cost.data;
      for (let k = 0; k < c.length; k++) c[k] = caution * (faded(S.seen, S.at, k, DANGER.seenSeconds) * DANGER.seenCost + faded(S.loss, S.lossAt, k, DANGER.lossSeconds) * DANGER.lossCost) + faded(S.used, S.usedAt, k, DANGER.usedSeconds) * DANGER.usedCost;
      return S.cost;
    },
    use(side, path) {
      if (!n) return;
      const S = sides[side]; let left = 30;
      for (let i = 1; i < path.length && left > 0; i++) {
        const a = path[i - 1], b = path[i], l = Math.hypot(b.x - a.x, b.z - a.z), m = Math.max(1, Math.round(l / CELL));
        for (let q = 0; q < m; q++) { const k = index(a.x + (b.x - a.x) * (q + 0.5) / m, a.z + (b.z - a.z) * (q + 0.5) / m); if (k >= 0) stamp(S.used, S.usedAt, k, 1, DANGER.usedSeconds, 3); }
        left -= l;
      }
    },
    shot({ origin: a, end: b }) {
      if (!n || !ctx.map?.civilians || !a || !b) return;
      const l = Math.hypot(b.x - a.x, b.z - a.z), m = Math.min(40, Math.ceil(l / CELL));
      for (let q = 0; q <= m; q++) { const k = index(a.x + (b.x - a.x) * q / m, a.z + (b.z - a.z) * q / m); if (k >= 0) stamp(fire, fireAt, k, 0.5, 12, 3); }
    },
    /** For people who fight nobody: go round lines of fire and round soldiers. */
    crossfire(actors, player) {
      if (!n) return null;
      const c = civil.data;
      for (let k = 0; k < c.length; k++) c[k] = faded(fire, fireAt, k, 12) * 2;
      for (const a of [...actors, player]) if (a?.alive) for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) { const k = index(a.position.x + dx * CELL, a.position.z + dz * CELL); if (k >= 0) c[k] += dx || dz ? 1.2 : 3; }
      return civil;
    },
    clear() { map = null; n = 0; },
  };
  return api;
}
