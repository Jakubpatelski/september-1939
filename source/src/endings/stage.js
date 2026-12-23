// Finds an open, level place near where the battle ended, and the best side to film it from.
const RINGS = [[1.6, 6], [3, 8], [4.4, 10]];

export function findStage(ctx) {
  const { THREE, map, player } = ctx;
  const UP = new THREE.Vector3(0, 1, 0), o = new THREE.Vector3(), d = new THREE.Vector3();
  const height = (x, z, near) => ctx.physics.supportAt(x, near + 0.1, z, 0.2, 0.45);
  const free = (x, y, z, h) => !ctx.physics.blocked(x, y, z, 0.35, h, 0.25);
  const sun = ctx.environment?.sunDir;

  function open(p) { // 0 to 1: how much of the ground around p is level and free
    const y = p.y; let good = 0, all = 0;
    if (!free(p.x, y, p.z, 1.9) || map.raycast?.(o.set(p.x, y + 1, p.z), UP, 14)) return 0;
    for (const [r, n] of RINGS) for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, h = height(x, z, y);
      all++; if (Math.abs(h - y) < 0.35 && free(x, h, z, 1.9)) good++;
    }
    return good / all;
  }
  function view(p, yaw) { // metres of clear view towards the camera, from both edges of the group
    d.set(Math.sin(yaw), 0.1, Math.cos(yaw)).normalize(); let clear = 9;
    for (const s of [-1.6, 0, 1.6]) { o.set(p.x + Math.cos(yaw) * s, p.y + 0.9, p.z - Math.sin(yaw) * s); clear = Math.min(clear, map.raycast?.(o, d, 9)?.distance ?? 9); }
    return clear;
  }

  // Things as tall as a man, such as tree trunks, standing among the men or between them and the camera.
  function inTheWay(p, yaw, near) {
    const sin = Math.sin(yaw), cos = Math.cos(yaw); let n = 0;
    for (const b of near) {
      const cx = (b.min.x + b.max.x) / 2 - p.x, cz = (b.min.z + b.max.z) / 2 - p.z, half = Math.min(1.2, Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / 2);
      const x = Math.abs(cx * cos - cz * sin) - half, z = cx * sin + cz * cos;
      if (z > -3.2 && z < 8.5 && x < (z < 1.5 ? 2.9 : 2.4)) n++;
    }
    return n;
  }
  const beside = (p) => map.colliders.filter((b) => b.max.y > p.y + 0.6 && b.min.y < p.y + 2.2 && b.min.x < p.x + 9 && b.max.x > p.x - 9 && b.min.z < p.z + 9 && b.max.z > p.z - 9);

  const zones = ctx.missions?.current?.zones || [], spots = [], edge = (map.bounds?.max ?? 99) - 11;
  const add = (x, z, cost, y = map.groundHeight(x, z)) => { if (Math.abs(x) < edge && Math.abs(z) < edge) spots.push({ p: new THREE.Vector3(x, y, z), cost }); };
  for (const v of map.endingSpots || []) add(v.x, v.z, player.position.distanceTo(v) * 0.002 - 0.5);
  const around = (c, from) => { for (let r = 0; r <= 24; r += 3) for (let i = 0, n = r ? Math.ceil(r * 1.6) : 1; i < n; i++) { const a = (i / n) * Math.PI * 2 + r; add(c.x + Math.cos(a) * r, c.z + Math.sin(a) * r, from + r * 0.012); } };
  around(player.position, 0);
  for (const z of zones) around(z.position, 0.2);

  let best = null;
  for (const { p, cost } of spots) {
    if (best && 1 - cost + 0.25 <= best.score) continue;
    const room = open(p); if (room < 0.5) continue;
    const near = beside(p);
    for (let i = 0; i < 12; i++) {
      const yaw = (i / 12) * Math.PI * 2, clear = view(p, yaw), lit = sun ? (sun.x * Math.sin(yaw) + sun.z * Math.cos(yaw)) * 0.12 : 0; // light on the faces
      const score = room - cost + lit - (9 - clear) * 0.12 - Math.min(4, inTheWay(p, yaw, near)) * 0.3;
      if (!best || score > best.score) best = { score, p, yaw, room, clear };
    }
  }
  best ||= { p: player.position.clone(), yaw: player.yaw, room: 0, clear: 0 };
  const { p, yaw } = best, c = Math.cos(yaw), s = Math.sin(yaw);
  return {
    origin: p, yaw, room: best.room, clear: best.clear,
    // y counts from the ground there, but a camera (y > 0) keeps to the level of the stage.
    toWorld(x, y, z, out) {
      const wx = p.x + c * x + s * z, wz = p.z - s * x + c * z;
      return out.set(wx, y > 0 ? Math.max(p.y + y, map.groundHeight(wx, wz) + 0.25) : height(wx, wz, p.y), wz);
    },
  };
}
