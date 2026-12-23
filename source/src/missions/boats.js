// The river crossing at Wizna: rubber boats that bring men over, and the floating bridge that is built later.
// Reads ctx.map.scene: `trucks` with boat: true (where they land), `bridge` {x, from, to, y, w} and `far` (vehicles on the other bank).
const rand = (a, b) => a + Math.random() * (b - a);
const LENGTH = 5.4, WIDTH = 1.9, MAN = 65; // one man falls for every MAN points of damage
const SEATS = [[-0.42, -1.75], [0.42, -1.45], [-0.42, -0.75], [0.42, -0.45], [-0.42, 0.25], [0.42, 0.55], [0, 1.7]]; // the last one steers and stays

export function createRiver(ctx, { route, cleanup, bystanders, arrivals }) {
  const { THREE } = ctx, boats = [], parked = [];
  let looks = null, span = null, built = 0, building = false;
  const scene = () => ctx.map?.scene || {}, water = () => scene().water ?? -1e9;

  // ---------- what a boat looks like ----------

  // A crouching soldier frozen into plain geometry, so that a whole crew is drawn at once.
  function crew() {
    const s = ctx.models?.soldier?.('germany', { variant: 0 }), box = new THREE.Group(), mesh = s?.object3D.getObjectByName('body-far') || s?.object3D.getObjectByName('body'); if (!mesh) return null;
    box.add(s.object3D); s.play('crouch'); for (let i = 0; i < 20; i++) s.update(0.05); box.updateMatrixWorld(true);
    const geo = mesh.geometry.clone(), at = geo.attributes.position, v = new THREE.Vector3(), out = new Float32Array(at.count * 3);
    for (let i = 0; i < at.count; i++) mesh.getVertexPosition(i, v).toArray(out, i * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(out, 3)); geo.deleteAttribute('skinIndex'); geo.deleteAttribute('skinWeight'); geo.computeVertexNormals(); geo.computeBoundingSphere();
    const material = s.object3D.getObjectByName('body').material; s.dispose?.();
    return { geo, material };
  }
  function hull() { // a rubber tube bent into a pointed ring, with a floor
    const pts = []; for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), w = WIDTH / 2 - 0.22; pts.push(new THREE.Vector3(Math.sign(s) * Math.abs(s) ** 0.55 * w, c < -0.7 ? (-c - 0.7) * 0.5 : 0, c * (LENGTH / 2 - 0.25))); }
    const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 56, 0.24, 9, true); tube.translate(0, 0.16, 0); return tube;
  }
  function make() {
    looks ||= { crew: crew(), hull: hull(), rubber: ctx.gfx ? ctx.gfx.material('paint', { color: 0x4d5148 }) : new THREE.MeshStandardMaterial({ color: 0x4d5148, roughness: 0.8 }), wood: new THREE.MeshStandardMaterial({ color: 0x8a6d49, roughness: 0.8 }), box: new THREE.BoxGeometry(1, 1, 1) };
    const g = new THREE.Group(); g.userData.moves = true; g.name = 'boat';
    const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    add(looks.hull, looks.rubber); add(looks.box, looks.rubber).scale.set(WIDTH - 0.5, 0.08, LENGTH - 0.8);
    const oars = new THREE.InstancedMesh(looks.box, looks.wood, 8), o = new THREE.Object3D(); oars.frustumCulled = false; g.add(oars);
    let men = null; if (looks.crew) { men = new THREE.InstancedMesh(looks.crew.geo, looks.crew.material, SEATS.length); men.castShadow = men.receiveShadow = true; men.frustumCulled = false; g.add(men); }
    const paddle = (t, seats) => { // four men paddle, two on each side
      for (let i = 0; i < 4; i++) {
        const s = i % 2 ? 1 : -1, swing = seats > i ? Math.sin(t * 3.4) : 1, z = -1.3 + (i >> 1) * 1.6;
        for (const k of [0, 1]) { o.position.set(s * (k ? 1.24 : 1.02), k ? 0.02 : 0.5, z + swing * (k ? 0.42 : 0.1)); o.rotation.set(swing * 0.32, 0, s * 0.42); o.scale.set(k ? 0.05 : 0.035, k ? 0.42 : 1.1, k ? 0.17 : 0.035); if (seats <= i) o.scale.setScalar(0); o.updateMatrix(); oars.setMatrixAt(i * 2 + k, o.matrix); }
      }
      oars.instanceMatrix.needsUpdate = true;
    };
    const seat = (n) => { if (!men) return; const list = [SEATS.at(-1), ...SEATS.slice(0, -1).reverse().slice(0, n).reverse()]; list.forEach(([x, z], i) => { o.position.set(x, -0.02, z); o.rotation.set(0, ((i * 7) % 5 - 2) * 0.09, 0); o.scale.setScalar(1); o.updateMatrix(); men.setMatrixAt(i, o.matrix); }); men.count = list.length; men.instanceMatrix.needsUpdate = true; };
    return { g, seat, paddle };
  }

  // ---------- a boat crosses ----------

  // Same handle as a lorry in events.js: the mission takes men from it while `ready`. Every man aboard can be shot.
  function boat({ road, seats = 6, parked: landed = false, stay = 5, onLost }) {
    const look = boats.find((b) => !b.g.parent) || boats[boats.push(make()) - 1], { g } = look, p = g.position, way = route(road.path, 9);
    let gone = landed ? way.length : 0, speed = landed ? 0 : 1.5, state = landed ? 'stop' : 'come', idle = 0, hurt = 0, sink = 0, clock = Math.random() * 9;
    const self = {
      id: 'boat', name: 'German boat', side: 'germany', alive: true, health: 100, position: p, hitBox: new THREE.Box3(), road, seats,
      get ready() { return self.alive && state === 'stop' && self.seats > 0; },
      door() { const x = p.x + rand(-1.6, 1.6), z = p.z - LENGTH / 2 - rand(0.5, 1.3); return new THREE.Vector3(x, ctx.map.groundHeight(x, z), z); }, // over the bow on to the sand
      takeDamage(amount, info = {}) {
        if (!self.alive || info.from?.side === 'germany') return;
        const mine = info.from === ctx.player;
        if (info.explosion && amount > 45) { const men = self.seats; self.seats = 0; self.alive = false; look.seat(0); ctx.fx?.burst?.('water', p.clone()); return onLost?.(men, mine, 'boat'); }
        if (!self.seats) return;
        for (hurt += amount; hurt >= MAN && self.seats; hurt -= MAN) { self.seats--; onLost?.(1, mine, self.seats ? 'man' : 'crew'); }
      },
    };
    let shown = -1;
    const drop = () => { for (const list of [bystanders, arrivals]) { const i = list.indexOf(self); if (i >= 0) list.splice(i, 1); } };
    const leave = () => { drop(); g.removeFromParent(); };
    const place = () => {
      const q = way.at(gone), afloat = water() + 0.1, land = ctx.map.groundHeight(q.x, q.z) + 0.12, swell = land < afloat - 0.2 ? 1 : 0.15;
      p.set(q.x, Math.max(afloat, land) + Math.sin(clock * 1.7) * 0.035 * swell - sink, q.z); g.rotation.set(Math.sin(clock * 1.3) * 0.025 * swell + sink * 0.25, q.yaw, Math.sin(clock * 1.9 + 1) * 0.03 * swell + sink * 0.3);
      const t = Math.abs(Math.sin(q.yaw)), hx = (WIDTH + (LENGTH - WIDTH) * t) / 2 * 0.85, hz = (LENGTH + (WIDTH - LENGTH) * t) / 2 * 0.85; self.hitBox.min.set(p.x - hx, p.y, p.z - hz); self.hitBox.max.set(p.x + hx, p.y + 1.15, p.z + hz);
      if (shown !== self.seats) look.seat(shown = self.seats);
    };
    ctx.scene.add(g); place(); look.paddle(clock, 0); bystanders.push(self); arrivals.push(self); cleanup.push(leave);
    return (dt) => {
      clock += dt;
      if (!self.alive) { sink += dt * 0.35; if (sink > 1.6) { leave(); return false; } place(); return true; }
      if (state === 'come') {
        const left = way.length - gone; speed += (Math.min(self.seats ? 4.2 : 0.7, Math.max(0.5, left * 0.6)) - speed) * Math.min(1, dt * 1.5); gone = Math.min(way.length, gone + speed * dt);
        if (left < 0.05) state = 'stop'; if (!self.seats) { state = 'go'; speed = 0; } look.paddle(clock, self.seats);
      } else if (state === 'stop') {
        idle += dt; if ((self.seats > 0 && idle < 40) || idle < stay) { place(); return true; }
        state = 'go'; self.seats = 0; speed = 0;
      } else { speed = Math.min(3, speed + dt); gone -= speed * dt; look.paddle(-clock, 1); if (gone <= 0) { leave(); return false; } }
      place(); return true;
    };
  }

  // ---------- the floating bridge ----------

  const section = 4;
  function bridge() {
    const at = scene().bridge; if (!at) return null;
    if (span) return span;
    const n = Math.ceil((at.from - at.to) / section), g = new THREE.Group(), o = new THREE.Object3D(); g.userData.moves = true; g.name = 'bridge';
    const mat = (name, color) => (ctx.gfx ? ctx.gfx.material(name, { color }) : new THREE.MeshStandardMaterial({ color, roughness: 0.85 })), box = new THREE.BoxGeometry(1, 1, 1);
    const shape = new THREE.Shape(); shape.moveTo(-3.6, 0.9); shape.lineTo(-2.7, 0); shape.lineTo(2.7, 0); shape.lineTo(3.6, 0.9); shape.closePath(); const float = new THREE.ExtrudeGeometry(shape, { depth: 1.5, bevelEnabled: false }).translate(0, 0, -0.75);
    const rows = [[float, mat('paint', 0x5a605c), 1, () => [0, water() - at.y - 0.42, 0, 1, 1, 1]], [box, mat('wood', 0x9b8463), 1, () => [0, -0.06, 0, at.w * 2, 0.12, section - 0.04]], [box, mat('wood', 0x6e5a42), 2, (i) => [(i ? 1 : -1) * at.w, 0.09, 0, 0.16, 0.18, section]], [box, mat('wood', 0x5f4d39), 2, (i) => [(i ? 1 : -1) * at.w * 0.6, -0.22, 0, 0.18, 0.2, section]]];
    const parts = rows.map(([geo, m, each, put]) => {
      const mesh = new THREE.InstancedMesh(geo, m, n * each); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.userData.each = each;
      for (let k = 0; k < n; k++) for (let i = 0; i < each; i++) { const [x, y, z, sx, sy, sz] = put(i); o.position.set(x, y, at.from - section * (k + 0.5) + z); o.scale.set(sx, sy, sz); o.updateMatrix(); mesh.setMatrixAt(k * each + i, o.matrix); }
      g.add(mesh); return mesh;
    });
    g.position.set(at.x, at.y, 0);
    return (span = { g, n, show(k) { built = k; for (const m of parts) m.count = Math.floor(k) * m.userData.each; if (k >= 1 && !g.parent) ctx.scene.add(g); else if (k < 1) g.removeFromParent(); } });
  }
  // From bank to bank in `seconds`, section by section from the German side.
  function build({ seconds = 16 } = {}) {
    const b = bridge(); if (!b || built >= b.n) return () => false;
    building = true; cleanup.push(() => { building = false; b.show(0); });
    return (dt) => { if (built >= b.n) return (building = false); const old = Math.floor(built); b.show(Math.min(b.n, built + (dt * b.n) / seconds)); if (Math.floor(built) > old) ctx.fx?.play?.('impact_wood', new THREE.Vector3(b.g.position.x, b.g.position.y, scene().bridge.from - built * section), { gain: 1.2, rate: 0.6 }); return true; };
  }

  return {
    boat, build,
    // Vehicles need the whole bridge. If the battle moved on faster than the engineers, it simply stands.
    ready() { const b = bridge(); if (!b || (built >= b.n && !building)) return; if (!built) cleanup.push(() => b.show(0)); building = false; b.show(b.n); },
    // What a vehicle stands on: the ground, or the bridge above the river.
    floor(x, z) { const y = ctx.map.groundHeight(x, z), at = scene().bridge; return at && built && Math.abs(x - at.x) < 3 && z > at.to - 1.5 && z < at.from + 3 ? Math.max(y, at.y) : y; },
    // Lorries that stand on the far bank from the start.
    far() {
      for (const [id, x, z, turn] of scene().far || []) {
        const v = parked.find((q) => q.userData.kind === id && !q.parent) || ctx.models?.vehicle?.(id); if (!v) continue;
        if (!parked.includes(v)) { v.userData.kind = id; parked.push(v); }
        v.position.set(x, ctx.map.groundHeight(x, z), z); v.rotation.y = turn; ctx.scene.add(v); cleanup.push(() => v.removeFromParent());
      }
    },
  };
}
