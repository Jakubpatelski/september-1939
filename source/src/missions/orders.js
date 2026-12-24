// Small orders during the battle, on top of the main objectives. All are optional and each one helps:
//   supply   an ammunition crate: walk up to it for full ammunition and grenades
//   phone    a field telephone: stay beside it to call artillery fire on the enemy
//   wounded  a wounded comrade: stay with him and he joins the fight again
//   officer  the man leading the enemy: without him fewer of them come
//   nest     a machine gun in front of the next place to take
// `m` gives them what they need from the mission, see the end of index.js.
const REACH = 2.4;
const STAY = { phone: 6, wounded: 4 };
const LIMIT = { phone: 80, wounded: 80, supply: 75 };
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function createOrders(ctx, m) {
  const { THREE } = ctx;
  let list = [], serial = 0, last = '', props = null;

  // ---------- places ----------

  // An open spot between `near` and `far` metres from a place. `ahead` > 0 looks towards the enemy, < 0 behind the line.
  function spot(place, near, far, ahead, side) {
    const way = (side === (ctx.attacker || 'germany') ? -1 : 1) * Math.sign(ahead); // the attacker's side is at +Z
    const taken = list.map((o) => o.position).filter(Boolean);
    let fallback = null;
    for (let i = 0; i < 60; i++) {
      const r = near + Math.random() * (far - near), a = (Math.random() - 0.5) * 2.2, x = place.x + Math.sin(a) * r, z = place.z + Math.cos(a) * r * way;
      if (ctx.map?.isWalkable && !ctx.map.isWalkable(x, z)) continue;
      const y = ctx.map?.groundHeight?.(x, z) ?? 0, p = new THREE.Vector3(x, y, z);
      if (taken.some((t) => flat(t, p) < 5)) continue;
      fallback ||= p;
      if (level(p)) return p;
    }
    return fallback;
  }
  const level = ({ x, y, z }) => [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dz]) => (ctx.map?.isWalkable?.(x + dx, z + dz) ?? true) && Math.abs((ctx.map?.groundHeight?.(x + dx, z + dz) ?? y) - y) < 0.4);

  // ---------- things to see ----------

  function parts() {
    if (props) return props;
    const planks = (color) => { try { return ctx.gfx.material('wood', { color }); } catch { return std(color); } }, std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o });
    return (props = {
      wood: planks(0xa58a62), dark: planks(0x6b5238), metal: std(0x3b3d3a, { metalness: 0.5, roughness: 0.5 }), brass: std(0xc9a04a, { metalness: 0.7, roughness: 0.35 }), black: std(0x191a1a, { roughness: 0.45 }), leather: std(0x5a3820),
      box: new THREE.BoxGeometry(1, 1, 1), round: new THREE.CylinderGeometry(1, 1, 1, 10),
    });
  }
  function prop(kind) {
    const p = parts(), g = new THREE.Group();
    const add = (geo, mat, [w, h, l], [x, y, z], rz = 0, rx = 0) => { const mesh = new THREE.Mesh(geo, mat); mesh.scale.set(w, h, l); mesh.position.set(x, y, z); mesh.rotation.set(rx, 0, rz); mesh.castShadow = true; g.add(mesh); };
    if (kind === 'supply') {
      add(p.box, p.wood, [1, 0.42, 0.55], [0, 0.23, 0]); add(p.box, p.wood, [0.7, 0.3, 0.45], [0.75, 0.16, 0.35]);
      for (const x of [-0.36, 0.36]) add(p.box, p.dark, [0.07, 0.46, 0.59], [x, 0.23, 0]);
      add(p.box, p.wood, [1, 0.04, 0.55], [0, 0.6, -0.4], 0, 1.1); // the lid, leaning open
      for (let i = 0; i < 12; i++) add(p.round, p.brass, [0.02, 0.16, 0.02], [-0.3 + (i % 6) * 0.12, 0.48, i < 6 ? -0.1 : 0.1]);
    } else {
      add(p.box, p.leather, [0.34, 0.26, 0.24], [0, 0.55, 0]); add(p.box, p.wood, [0.7, 0.42, 0.5], [0, 0.21, 0]); // a telephone on a crate
      add(p.box, p.black, [0.26, 0.05, 0.06], [0, 0.73, 0]); for (const x of [-0.12, 0.12]) add(p.round, p.black, [0.04, 0.05, 0.04], [x, 0.69, 0]);
      add(p.round, p.metal, [0.018, 0.12, 0.018], [0.22, 0.57, 0], Math.PI / 2); add(p.round, p.dark, [0.2, 0.22, 0.2], [0.62, 0.21, 0.05], 0, Math.PI / 2); // crank and cable drum
    }
    return g;
  }

  // ---------- orders ----------

  function add(kind, text, name, position, extra = {}) {
    const o = { id: `order-${kind}-${++serial}`, kind, text, name, optional: true, done: false, failed: false, active: true, progress: 0, position, radius: REACH, left: LIMIT[kind] ?? Infinity, clear: null, linger: 0, ...extra };
    list.push(o);
    ctx.events.emit('objective:updated', { objective: o });
    return o;
  }
  function show(o, object) { object.position.copy(o.position); object.rotation.y = Math.random() * 6.28; ctx.scene.add(object); o.clear = () => object.removeFromParent(); return o; }

  const KINDS = {
    supply(place) {
      const at = spot(place, 6, 18, -1, m.side); if (!at) return null;
      return show(add('supply', 'Optional: fetch ammunition from the crate', 'Ammunition', at), prop('supply'));
    },
    phone(place) {
      const at = spot(place, 5, 17, Math.random() < 0.6 ? -1 : 1, m.side); if (!at) return null;
      m.say('Field telephone', 'Reach it and stay beside it to call for artillery.', 'info');
      return show(add('phone', 'Optional: call the artillery from the telephone', 'Telephone', at), prop('phone'));
    },
    wounded(place) {
      const at = spot(place, 8, 20, 1, m.side), man = at && ctx.models?.soldier?.(m.side, { variant: Math.floor(Math.random() * 3) }); if (!man) return null;
      man.lie?.(0, 0.5);
      m.say('A man is down', 'Reach the wounded soldier and help him.', 'info');
      const o = show(add('wounded', 'Optional: help the wounded soldier', 'Wounded', at), man.object3D);
      const hide = o.clear; o.clear = () => { hide(); man.dispose?.(); };
      return o;
    },
    officer() {
      const man = m.leader(); if (!man) return null;
      man.name = m.side === 'poland' ? 'German officer' : 'Polish officer';
      m.say('Enemy officer', 'He is leading them. Stop him and their attack will weaken.', 'info');
      return add('officer', 'Optional: stop the enemy officer', 'Officer', man.position.clone(), { men: [man], seen: 0 });
    },
    // A tank that is fighting: here only so that the player can find it. Knocking it out is its own reward.
    take(at, tank, token) { return add('take', 'Optional: take the empty tank', 'Empty tank', tank.position, { men: [token] }); },
    tank(at, self) { return add('tank', 'Optional: stop the tank with two grenades', 'Tank', self.position, { men: [self] }); },
    car(at, self) { return add('car', 'Optional: stop the armoured car with a grenade', 'Armoured car', self.position, { men: [self] }); },
    tankette(at, self) { return add('tankette', 'Optional: stop the Polish vehicle with grenades', self.name, self.position, { men: [self] }); },
    nest(place) {
      let at = null;
      for (let i = 0; i < 8 && !at; i++) { const p = spot(m.ahead || place, 13, 24, 1, m.enemy); if (p && m.hidden(p)) at = p; } // never where the player can see it appear
      if (!at) return null;
      const men = m.nest(at); if (!men.length) return null;
      m.say('Machine-gun post', 'It covers the way forward. Go round it or use grenades.', 'warning');
      return add('nest', 'Optional: silence the machine gun', 'Machine gun', at, { men });
    },
  };

  const REWARD = {
    supply() { ctx.weapons?.refill?.(); ctx.fx?.play?.('objective'); m.say('Ammunition restocked', 'Full magazines and grenades.', 'good'); },
    phone() { m.strike(); m.say('Artillery is on its way', 'Keep away from the enemy for a moment.', 'good'); },
    wounded(o) { m.join(o.position); m.say('He is back on his feet', 'Two more men have come up with him.', 'good'); },
    officer() { m.weaken(); m.say('Their officer is down', 'Part of their attack is falling apart.', 'good'); },
    tank() {}, take() {}, car() {}, tankette() {},
    nest() { m.weaken(); m.say('The machine gun is silent', 'The way forward is open.', 'good'); },
  };

  function finish(o) {
    o.done = true; o.active = false; o.progress = 1; o.linger = 1;
    ctx.events.emit('objective:updated', { objective: o });
    if (o.kind === 'wounded') { o.clear?.(); o.clear = null; }
    REWARD[o.kind](o);
  }
  function drop(o) { o.failed = true; o.active = false; o.clear?.(); o.clear = null; }

  return {
    get list() { return list; },
    has: (kind) => list.some((o) => o.active && (!kind || o.kind === kind)),
    give(kind, place, ...extra) { if (list.some((o) => o.active && o.kind === kind)) return null; return KINDS[kind](place, ...extra); },
    // One of these, but not the same as last time.
    pick(kinds, place) {
      const fresh = kinds.filter((k) => k !== last), pool = fresh.length ? fresh : kinds, kind = pool[Math.floor(Math.random() * pool.length)];
      if (kind && this.give(kind, place)) last = kind;
    },
    // The attack is over, or the place has been taken: whatever belonged to it goes.
    expire(kinds) { for (const o of list) if (o.active && (!kinds || kinds.includes(o.kind))) drop(o); },
    update(dt) {
      const p = ctx.player;
      for (const o of [...list]) {
        if (!o.active) { if ((o.linger -= dt) <= 0) { o.clear?.(); list.splice(list.indexOf(o), 1); } continue; }
        if (o.men) {
          if (o.men.every((a) => !a.alive)) { if (o.men.some((a) => a.gone)) drop(o); else finish(o); continue; } // gone: it drove away
          if (o.kind === 'officer' && (o.seen -= dt) <= 0) { o.seen = 2.5; o.position.copy(o.men[0].position); } // where he was last reported
          continue;
        }
        const near = p?.alive && flat(p.position, o.position) < REACH && Math.abs(p.position.y - o.position.y) < 2;
        if (near && !STAY[o.kind]) { finish(o); continue; }
        if (near) { if ((o.progress += dt / STAY[o.kind]) >= 1) { finish(o); continue; } } else o.progress = Math.max(0, o.progress - dt / 12);
        if (!near && (o.left -= dt) <= 0) drop(o);
      }
    },
    clear() { for (const o of list) o.clear?.(); list = []; last = ''; },
  };
}
