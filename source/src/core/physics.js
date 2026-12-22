// Upright-box bodies against axis-aligned boxes and a height field.
const CELL = 4;
const GRAVITY = 17;
const EPS = 1e-4;

export function createPhysics(ctx) {
  let grid = new Map();
  let source = null;
  let count = -1;
  let stamp = 0;
  const seen = new WeakMap();
  const near = [];
  const key = (x, z) => (x + 512) * 4096 + (z + 512);

  function refresh() {
    grid = new Map();
    source = ctx.map?.colliders || [];
    count = source.length;
    for (const b of source) {
      if (!b || b.isEmpty?.()) continue;
      const x1 = Math.floor(b.max.x / CELL), z1 = Math.floor(b.max.z / CELL);
      for (let x = Math.floor(b.min.x / CELL); x <= x1; x++) {
        for (let z = Math.floor(b.min.z / CELL); z <= z1; z++) {
          const k = key(x, z);
          const list = grid.get(k);
          if (list) list.push(b); else grid.set(k, [b]);
        }
      }
    }
  }

  function query(x, z, r) {
    if (source !== (ctx.map?.colliders || source) || count !== source?.length) refresh();
    near.length = 0;
    stamp++;
    const x1 = Math.floor((x + r) / CELL), z1 = Math.floor((z + r) / CELL);
    for (let cx = Math.floor((x - r) / CELL); cx <= x1; cx++) {
      for (let cz = Math.floor((z - r) / CELL); cz <= z1; cz++) {
        const list = grid.get(key(cx, cz));
        if (!list) continue;
        for (const b of list) {
          if (seen.get(b) === stamp) continue;
          seen.set(b, stamp);
          near.push(b);
        }
      }
    }
    return near;
  }

  const groundAt = (x, z) => {
    const h = ctx.map?.groundHeight?.(x, z);
    return Number.isFinite(h) ? h : 0;
  };
  const overlapsXZ = (b, x, z, r) => x + r > b.min.x + EPS && x - r < b.max.x - EPS && z + r > b.min.z + EPS && z - r < b.max.z - EPS;

  // Highest surface a body at (x, y, z) can stand on without climbing more than `step`.
  function supportAt(x, y, z, r, step) {
    let h = groundAt(x, z);
    for (const b of query(x, z, r)) {
      if (b.max.y > h && b.max.y <= y + step + EPS && overlapsXZ(b, x, z, r)) h = b.max.y;
    }
    return h;
  }

  function blocked(x, y, z, r, height, step = 0) {
    for (const b of query(x, z, r)) {
      if (overlapsXZ(b, x, z, r) && b.max.y > y + step + EPS && b.min.y < y + height) return true;
    }
    return false;
  }

  function moveBody(pos, vel, dt, { radius = 0.35, height = 1.8, step = 0.45, gravity = GRAVITY } = {}) {
    let onGround = false;
    let hitWall = false;
    const dist = Math.hypot(vel.x, vel.y, vel.z) * dt;
    const n = Math.min(12, Math.max(1, Math.ceil(dist / 0.2)));
    const h = dt / n;
    const startSupport = supportAt(pos.x, pos.y, pos.z, radius, step);
    let grounded = pos.y <= startSupport + 0.03 && vel.y <= 0.01;
    const solid = (b) => b.max.y > pos.y + step + EPS && b.min.y < pos.y + height;

    // Push out of anything already overlapped, along the shortest way.
    for (const b of query(pos.x, pos.z, radius)) {
      if (!solid(b) || !overlapsXZ(b, pos.x, pos.z, radius)) continue;
      const l = pos.x + radius - b.min.x, r = b.max.x - pos.x + radius;
      const f = pos.z + radius - b.min.z, k = b.max.z - pos.z + radius;
      const m = Math.min(l, r, f, k);
      if (m === l) pos.x -= l; else if (m === r) pos.x += r; else if (m === f) pos.z -= f; else pos.z += k;
      hitWall = true;
    }

    for (let i = 0; i < n; i++) {
      for (const axis of ['x', 'z']) {
        const d = vel[axis] * h;
        if (!d) continue;
        pos[axis] += d;
        for (const b of query(pos.x, pos.z, radius)) {
          if (!solid(b) || !overlapsXZ(b, pos.x, pos.z, radius)) continue;
          pos[axis] = d > 0 ? b.min[axis] - radius : b.max[axis] + radius;
          vel[axis] = 0;
          hitWall = true;
        }
      }
      if (!grounded) vel.y -= gravity * h;
      const oldY = pos.y;
      pos.y += vel.y * h;
      if (vel.y > 0) {
        for (const b of query(pos.x, pos.z, radius)) {
          if (overlapsXZ(b, pos.x, pos.z, radius) && b.min.y >= oldY + height - 0.05 && b.min.y < pos.y + height) {
            pos.y = b.min.y - height;
            vel.y = 0;
          }
        }
      }
      const s = supportAt(pos.x, Math.max(oldY, pos.y), pos.z, radius, step);
      // Stay glued when walking down slopes and small steps.
      if (vel.y <= 0 && (pos.y <= s + EPS || (grounded && pos.y - s < step))) {
        pos.y = s;
        vel.y = 0;
        grounded = true;
      } else {
        grounded = false;
      }
      onGround = grounded;
    }
    return { onGround, hitWall };
  }

  return { moveBody, refresh, supportAt, blocked };
}
