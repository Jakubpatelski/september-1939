// Scripted scenes for a battle: naval gunfire, artillery, dive bombers, the burning train and tanks.
// They need ctx.map.scene (see layouts/westerplatte.js and warsaw.js); without it they do nothing.
import { createCaptured } from './captured.js';
import { createRiver } from './boats.js';
const rand = (a, b) => a + Math.random() * (b - a);
const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)); // the shorter way from one heading to another
// How a tank fights the player: miss = metres beside them once it has found the range, loose = spread of its machine gun, gap = length of its pauses.
const LEVEL = { easy: { miss: 2.2, loose: 0.075, gap: 1.5 }, normal: { miss: 1.5, loose: 0.05, gap: 1.1 }, hard: { miss: 0.9, loose: 0.036, gap: 0.9 } };

// A road for a vehicle: straight legs between points, with the corners rounded off. at(s) gives the place and heading after s metres.
export function route(points, radius = 7) {
  const line = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const [p, c, n] = [points[i - 1], points[i], points[i + 1]], toward = (q) => { const l = Math.hypot(q[0] - c[0], q[1] - c[1]), k = Math.min(radius, l * 0.9) / l; return [c[0] + (q[0] - c[0]) * k, c[1] + (q[1] - c[1]) * k]; }, a = toward(p), b = toward(n);
    for (let k = 0; k <= 8; k++) { const t = k / 8, u = 1 - t; line.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]); }
  }
  line.push(points.at(-1)); const len = [0]; for (let i = 1; i < line.length; i++) len.push(len[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const spot = (s) => { let i = 1; while (i < line.length - 1 && len[i] < s) i++; const t = (s - len[i - 1]) / (len[i] - len[i - 1] || 1), a = line[i - 1], b = line[i]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  const length = len.at(-1);
  return { length, at(s) { const [x, z] = spot(s), f = spot(Math.min(length, s + 1.6)), r = spot(Math.max(0, s - 1.6)); return { x, z, yaw: Math.atan2(r[0] - f[0], r[1] - f[1]) }; } }; // models face -Z
}

export function createEvents(ctx) {
  const { THREE } = ctx;
  const bystanders = (ctx.bystanders ||= []); // can be hit, but the soldiers do not aim at them
  let queue = [], live = [], front = null, planes = null, wagons = null, cleanup = []; const garage = [], arrivals = [];
  const river = createRiver(ctx, { route, bystanders, arrivals, cleanup: { push: (f) => cleanup.push(f) } }); // boats and the floating bridge, only where the map has a river
  const ground = (x, z) => river.floor(x, z);

  const edge = () => (ctx.map?.bounds?.max ?? 99) - 4;
  const tanks = []; // where tanks have been knocked out: the next one stops behind them

  // A place for a shell or bomb: near the front, away from the player and from the player's own side.
  function target(spread) {
    const p = ctx.player, friends = (ctx.ai?.actors || []).filter((a) => a.alive && a.side === ctx.side);
    let best = null, most = -1;
    for (let i = 0; i < 10; i++) {
      const x = Math.max(-edge(), Math.min(edge(), front.position.x + rand(-spread, spread))), z = front.position.z + rand(-26, 34);
      let gap = p?.position ? Math.hypot(p.position.x - x, p.position.z - z) - 4 : 50;
      for (const a of friends) gap = Math.min(gap, Math.hypot(a.position.x - x, a.position.z - z));
      if (gap > most) { most = gap; best = [x, z]; }
      if (gap > 8 && i > 1) break;
    }
    const from = new THREE.Vector3(best[0], 45, best[1]);
    return ctx.map.raycast?.(from, new THREE.Vector3(0, -1, 0), 80)?.point || from.setY(ctx.map.groundHeight(...best));
  }
  const blast = (at, radius, damage) => {
    const water = ctx.map.scene?.water; if (at.y < water) { at.y = water; ctx.fx?.burst?.('water', at); }
    ctx.weapons?.explode?.(at, { radius, damage });
  };

  const KINDS = {
    guns({ seconds = 12, rate = 1 }) {
      let left = seconds, wait = 0, turn = 0; const shells = [];
      return (dt) => {
        left -= dt; wait -= dt;
        if (left > 0 && wait <= 0) {
          wait = rand(1.5, 2.6) / rate;
          const g = new THREE.Vector3(...ctx.map.scene.guns[turn++ % 2]);
          for (let i = 0; i < 2; i++) ctx.fx?.visuals?.muzzle?.(g.clone().add(new THREE.Vector3(13, 0, i * 2.4 - 1.2)), new THREE.Vector3(1, 0.05, 0), { size: 11 });
          ctx.fx?.burst?.('smoke', g.clone().add(new THREE.Vector3(16, 0, 0)));
          ctx.fx?.play?.('cannon', g);
          for (let i = 0; i < 2; i++) shells.push({ in: 0.7 + i * 0.35 + Math.random() * 0.3, at: target(58) });
        }
        for (let i = shells.length - 1; i >= 0; i--) if ((shells[i].in -= dt) <= 0) blast(shells.splice(i, 1)[0].at, 7, 80);
        return left > 0 || shells.length > 0;
      };
    },

    // Guns far behind the lines, German ones unless `by` says otherwise: only the shells arrive.
    barrage({ seconds = 12, rate = 1, by = 'germany' }) {
      let left = seconds, wait = 0; const shells = [], far = new THREE.Vector3(0, 6, ((ctx.map.bounds?.max ?? 99) + 160) * (by === 'poland' ? -1 : 1));
      return (dt) => {
        left -= dt; wait -= dt;
        if (left > 0 && wait <= 0) {
          wait = rand(1, 1.9) / rate; far.x = rand(-60, 60); ctx.fx?.play?.('cannon', far, { gain: 0.5 });
          shells.push({ in: rand(0.8, 1.3), at: target(52) });
        }
        for (let i = shells.length - 1; i >= 0; i--) if ((shells[i].in -= dt) <= 0) blast(shells.splice(i, 1)[0].at, 7, 80);
        return left > 0 || shells.length > 0;
      };
    },

    // Artillery of the player's own side, called by telephone: it falls on the enemy, away from the player and friends.
    strike({ side, shells: count = 9 }) {
      const enemy = side === 'poland' ? 'germany' : 'poland', far = new THREE.Vector3(0, 6, ((ctx.map.bounds?.max ?? 99) + 120) * (side === 'poland' ? -1 : 1)), shells = [];
      let left = count, wait = 1.2;
      function aim() {
        const men = (ctx.ai?.actors || []).filter((a) => a.alive), foes = men.filter((a) => a.side === enemy).sort(() => Math.random() - 0.5), own = [ctx.player, ...men.filter((a) => a.side === side)];
        for (const f of foes) {
          const x = f.position.x + rand(-3.5, 3.5), z = f.position.z + rand(-3.5, 3.5);
          if (own.every((a) => !a?.position || Math.hypot(a.position.x - x, a.position.z - z) > 11)) return ctx.map.raycast?.(new THREE.Vector3(x, 45, z), new THREE.Vector3(0, -1, 0), 80)?.point || new THREE.Vector3(x, ctx.map.groundHeight(x, z), z);
        }
        return null;
      }
      return (dt) => {
        wait -= dt;
        if (left > 0 && wait <= 0) { left--; wait = rand(0.5, 1); far.x = rand(-40, 40); ctx.fx?.play?.('cannon', far, { gain: 0.5 }); shells.push(1.1); }
        for (let i = shells.length - 1; i >= 0; i--) if ((shells[i] -= dt) <= 0) { shells.splice(i, 1); const at = aim(); if (at) blast(at, 7, 85); }
        return left > 0 || shells.length > 0;
      };
    },

    // A Panzer II drives up the road and fires at the Polish line until a gun, or a pair of grenades, stops it.
    // It fires its gun and machine gun at any Pole it can see, the player included, but its first shots at the player go wide.
    // Its shooting is heard like any other, so the Polish soldiers learn where it is and throw grenades at it.
    // It halts in front of the place that is being fought over, or behind a tank that already burns on the road.
    tank({ stop, texts = {}, onEnd, onSpawn, onCrew, onEmpty } = {}) {
      const road = ctx.map.scene.tank, model = ctx.models?.vehicle?.('panzer2'); if (!road || !model) return () => false; river.ready();
      const turret = model.getObjectByName('turret'), muzzle = model.getObjectByName('muzzle'), at = new THREE.Vector3(), aim = new THREE.Vector3(), way = new THREE.Vector3();
      const [w, h, l] = model.userData.size.toArray(), way0 = route(road.path.map(([x, z], i) => (i === road.path.length - 1 ? [x, stop ?? z] : [x, z]))); let gone = 0, end = way0.length;
      for (let s = 0; s < way0.length; s += 0.5) { const q = way0.at(s); if (q.z <= front.position.z + 14 || tanks.concat(bystanders.filter((b) => b.id === 'captured').map((b) => b.position)).some((t) => Math.hypot(t.x - q.x, t.z - q.z) < 10)) { end = s; break; } }
      const height = (x, z) => { let y = 0; for (const d of [-2, -1, 0, 1, 2]) y = Math.max(y, ground(x, z + d)); return y; };
      const start = way0.at(0); model.position.set(start.x, height(start.x, start.z), start.z); model.rotation.y = start.yaw; ctx.scene.add(model);
      let speed = 7, wait = 2, burst = 0, held = 0, look = 0, foe = null, sure = 0, rake = 0, rakeWait = 3, facing = start.yaw, wreck = 0, free = null, fire = null, prize = null, sound = ctx.fx?.loop?.('engine', model, { gain: 1.1 });
      const self = {
        id: 'tank', name: 'German tank', side: 'germany', armored: true, alive: true, health: 85, position: model.position, hitBox: new THREE.Box3(),
        takeDamage(amount, info = {}) { if (!self.alive || !info.explosion || (info.from && info.from.side === 'germany')) return; if ((self.health -= amount) <= 0) abandon(info.from === ctx.player); },
      };
      const place = () => { const p = model.position, t = Math.abs(Math.sin(model.rotation.y)), hx = (w + (l - w) * t) / 2, hz = (l + (w - l) * t) / 2; self.hitBox.min.set(p.x - hx, p.y, p.z - hz); self.hitBox.max.set(p.x + hx, p.y + h, p.z + hz); };
      // The nearest Pole in view from the turret. The player is only chosen when nobody else is about as near.
      const top = new THREE.Vector3(), to = new THREE.Vector3(), level = LEVEL[ctx.difficulty] || LEVEL.normal;
      const chest = (a) => a.position.y + (a.crouching ? 0.75 : 1.2);
      function sees(a) { top.copy(model.position).setY(model.position.y + h); to.set(a.position.x, chest(a), a.position.z).sub(top); const d = to.length(); if (d > 75 || d < 4) return false; const hit = ctx.map.raycast(top, to.divideScalar(d), d); return !hit || hit.distance > d - 0.4; }
      function choose() {
        const men = (ctx.ai?.actors || []).filter((a) => a.alive && a.side === 'poland'), q = ctx.player; if (q?.alive && q.side === 'poland') men.push(q);
        const near = men.map((a) => [a.position.distanceTo(model.position) + (a === q ? 14 : 0) - (a === foe ? 10 : 0), a]).sort((a, b) => a[0] - b[0]).slice(0, 7), next = near.find(([, a]) => sees(a))?.[1] || null;
        if (next !== foe) { foe = next; sure = 0; }
      }
      // Two grenades: the crew climbs out and runs, and the tank is there for the taking.
      function abandon(byPlayer) {
        self.alive = false; sound?.stop?.(0.4); sound = null; onEnd?.(byPlayer);
        const smoke = ctx.fx?.emitter?.('smoke', at.copy(model.position).setY(model.position.y + h).clone(), { size: 0.7 }), token = { alive: true };
        prize = createCaptured(ctx, { model, hitBox: self.hitBox, place, miss: level.miss, onLeft() { smoke?.stop?.(); token.alive = false; }, onWreck() { smoke?.stop?.(); token.alive = false; prize.leave(); drop(prize.self); prize = null; burn(); } });
        bystanders.push(prize.self); drop(self);
        const ours = ctx.side === 'poland', yaw = model.rotation.y; onCrew?.([-1, 1].map((s) => new THREE.Vector3(model.position.x + Math.cos(yaw) * s * (w / 2 + 0.8), 0, model.position.z - Math.sin(yaw) * s * (w / 2 + 0.8)))); onEmpty?.(prize.self, token);
        ctx.events?.emit('mission:message', { title: byPlayer ? 'You drove out the tank crew' : 'The tank crew is running', text: ours ? 'The tank is empty. Go up to it and press E to take it.' : 'The Poles may take the empty tank. A few grenades destroy it.', tone: ours ? 'good' : 'warning' });
      }
      const drop = (a) => { const i = bystanders.indexOf(a); if (i >= 0) bystanders.splice(i, 1); };
      function burn() {
        tanks.push(model.position); wreck = 14; model.userData.setDestroyed(true);
        at.copy(model.position).setY(model.position.y + 1.2); blast(at, 5, 70); fire = ctx.fx?.emitter?.('fire', at.clone().setY(at.y + 0.4), { size: 1.5 });
        place(); free = ctx.map.addObstacle?.(self.hitBox.clone());
      }
      function destroy(byPlayer) {
        self.alive = false; onEnd?.(byPlayer); sound?.stop?.(0.4); sound = null; burn();
        const ours = ctx.side === 'poland';
        ctx.events?.emit('mission:message', { title: byPlayer ? 'You stopped the tank' : 'The tank has been hit', text: ours ? texts.good || 'It is burning on the road.' : texts.bad || 'A Polish gun covers the road. Go on without it.', tone: ours ? 'good' : 'warning' });
      }
      bystanders.push(self); place(); onSpawn?.(self);
      cleanup.push(() => { if (prize) { prize.leave(); drop(prize.self); prize = null; } sound?.stop?.(0.2); fire?.stop?.(); free?.(); model.userData.setDestroyed(false); model.removeFromParent(); const i = bystanders.indexOf(self); if (i >= 0) bystanders.splice(i, 1); });
      return (dt) => {
        if (prize) { prize.update(dt); return true; }
        if (!self.alive) return (wreck -= dt) > 0;
        const p = model.position, left = end - gone;
        speed += (Math.min(left > 45 ? 8 : 5, Math.max(0, left * 0.6)) - speed) * Math.min(1, dt * 2); gone += speed * dt;
        const now = way0.at(gone); p.x = now.x; p.z = now.z; model.rotation.y = now.yaw; p.y += (height(p.x, p.z) - p.y) * Math.min(1, dt * 4); place();
        // Nobody can stand inside it.
        const q = ctx.player, k = self.hitBox; if (q?.alive && q.position.x > k.min.x - 0.4 && q.position.x < k.max.x + 0.4 && q.position.z > k.min.z - 0.4 && q.position.z < k.max.z + 0.4 && q.position.y < p.y + 1.5) { const s = Math.sign(q.position.x - p.x) || 1; q.position.x = s > 0 ? k.max.x + 0.45 : k.min.x - 0.45; }
        if ((look -= dt) <= 0) { look = 0.4; choose(); }
        const aligned = Math.abs(turn(turret ? turret.rotation.y + model.rotation.y : 0, facing)) < 0.12;
        if ((foe || left < 45) && (wait -= dt) <= 0) {
          if (!burst) {
            if (foe) { const off = (foe === ctx.player ? [5.5, 3, 1.8][sure] ?? level.miss : 1.4) * (Math.random() < 0.5 ? -1 : 1), a = Math.random() * 3.14; sure++; aim.set(foe.position.x + Math.cos(a) * off, chest(foe) - 0.3, foe.position.z + Math.sin(a) * off); }
            else { aim.copy(target(16)); aim.z = Math.min(aim.z, p.z - 12); aim.y = ctx.map.groundHeight(aim.x, aim.z) + 0.8; }
            burst = 4; wait = 1;
          } else if (!aligned) wait = 0.15;
          else {
            burst--; wait = burst ? 0.22 : rand(2.5, 4) * level.gap; muzzle.getWorldPosition(at); way.copy(aim).sub(at).normalize(); way.x += rand(-0.02, 0.02); way.y += rand(-0.012, 0.012); way.normalize();
            const hit = ctx.map.raycast(at, way, 200); ctx.fx?.visuals?.muzzle?.(at, way, { size: 2.2 }); ctx.fx?.play?.('cannon', at, { gain: 0.45, rate: 1.7 });
            if (hit) { ctx.fx?.visuals?.tracer?.(at.clone(), hit.point, { bright: true }); ctx.weapons?.explode?.(hit.point, { radius: 2.6, damage: 55, shooter: self, weaponId: 'tank_gun' }); }
          }
        }
        // The machine gun beside the gun, in short bursts between its shots.
        if (foe && !burst && (rakeWait -= dt) <= 0 && aligned) {
          if (!rake) rake = 5 + Math.floor(Math.random() * 5);
          muzzle.getWorldPosition(at); way.set(foe.position.x, chest(foe), foe.position.z).sub(at).normalize(); const loose = foe === ctx.player ? level.loose : 0.03;
          way.x += rand(-loose, loose); way.y += rand(-loose, loose) * 0.6; way.z += rand(-loose, loose); ctx.weapons?.fire?.(self, 'mg34', at.clone(), way.normalize());
          rakeWait = --rake ? 0.085 : rand(1.6, 3) * level.gap;
        }
        facing = foe || left < 45 ? Math.atan2(p.x - (burst || !foe ? aim : foe.position).x, p.z - (burst || !foe ? aim : foe.position).z) : model.rotation.y;
        if (turret) { const d = turn(turret.rotation.y + model.rotation.y, facing); turret.rotation.y += Math.max(-1.3 * dt, Math.min(1.3 * dt, d)); }
        // Once it stands in front of the barricade, the field gun has a clear shot.
        if (left < 1.5 && (held += dt) > (ctx.side === 'poland' ? 45 : 35)) { ctx.fx?.play?.('cannon', new THREE.Vector3(model.position.x - 5, 1.2, front.position.z - 17)); destroy(false); }
        return true;
      };
    },

    // A lorry drives in, stops, lets its men out at the back and reverses away. `parked`: it already stands there.
    // The mission takes men from it through `arrivals` until `seats` is zero. A grenade stops it for good.
    truck({ road, seats = 6, parked = false, near = false, stay = 14, onLost }) {
      if (road.boat) return river.boat({ road, seats, parked, onLost });
      river.ready();
      const model = garage.find((g) => !g.parent) || (garage[garage.push(ctx.models?.vehicle?.('opel')) - 1]); if (!model) { garage.length = 0; return () => false; }
      const pts = road.path.map(([x, z], i) => (near && road.near && i === road.path.length - 1 ? [x, road.near] : [x, z])), way = route(pts), [w, h, l] = model.userData.size.toArray(), p = model.position;
      let gone = parked ? way.length : 0, speed = 9, state = parked ? 'stop' : 'come', idle = 0, free = null, fire = null, sound = null;
      const place = () => { const q = way.at(gone); p.set(q.x, ground(q.x, q.z), q.z); model.rotation.y = q.yaw; const t = Math.abs(Math.sin(q.yaw)), hx = (w + (l - w) * t) / 2, hz = (l + (w - l) * t) / 2; self.hitBox.min.set(p.x - hx, p.y, p.z - hz); self.hitBox.max.set(p.x + hx, p.y + h, p.z + hz); };
      const block = () => { free = ctx.map.addObstacle?.(self.hitBox.clone()); };
      const self = {
        id: 'truck', name: 'German truck', side: 'germany', armored: true, alive: true, health: 24, position: p, hitBox: new THREE.Box3(), road, seats,
        get ready() { return self.alive && state === 'stop' && self.seats > 0; },
        // Just behind the tailgate, where the truck hides whoever steps down from anyone in front of it.
        door() { const x = p.x + (parked ? rand(-1.8, 1.8) : rand(-0.7, 0.7)), z = p.z + l / 2 + rand(0.8, parked ? 5 : 1.6); return new THREE.Vector3(x, ctx.map.groundHeight(x, z), z); },
        takeDamage(amount, info = {}) {
          if (!self.alive || !info.explosion || info.from?.side === 'germany' || (self.health -= amount) > 0) return;
          self.alive = false; sound?.stop?.(0.3); sound = null; model.userData.setDestroyed(true); const at = p.clone().setY(p.y + 1.4); blast(at, 6, 80); fire = ctx.fx?.emitter?.('fire', at, { size: 1.8 });
          if (!free) { place(); block(); }
          const men = self.seats; self.seats = 0; onLost?.(men, info.from === ctx.player);
        },
      };
      const leave = () => { sound?.stop?.(0.3); sound = null; fire?.stop?.(); fire = null; free?.(); free = null; model.userData.setDestroyed(false); model.removeFromParent(); for (const list of [bystanders, arrivals]) { const i = list.indexOf(self); if (i >= 0) list.splice(i, 1); } };
      model.userData.setDestroyed(false); ctx.scene.add(model); place(); bystanders.push(self); arrivals.push(self); if (parked) block(); else sound = ctx.fx?.loop?.('engine', model, { gain: 0.7, rate: 1.25 });
      cleanup.push(leave);
      return (dt) => {
        if (!self.alive) { return true; } // a burnt-out truck stays as cover
        if (state === 'stop') {
          idle += dt; if (self.seats > 0 && idle < stay * 3) return true; if (idle < stay) return true;
          state = 'go'; self.seats = 0; speed = 0; free?.(); free = null; sound = ctx.fx?.loop?.('engine', model, { gain: 0.7, rate: 1.25 });
        }
        if (state === 'come') { const left = way.length - gone; speed += (Math.min(9, Math.max(0.5, left * 0.55)) - speed) * Math.min(1, dt * 2.5); gone = Math.min(way.length, gone + speed * dt); place(); if (left < 0.05) { state = 'stop'; sound?.stop?.(1.2); sound = null; block(); } }
        else { speed = Math.min(6, speed + dt * 2); gone -= speed * dt; if (gone <= 0) { leave(); return false; } place(); }
        const q = ctx.player, k = self.hitBox; if (q?.alive && q.position.x > k.min.x - 0.4 && q.position.x < k.max.x + 0.4 && q.position.z > k.min.z - 0.4 && q.position.z < k.max.z + 0.4 && q.position.y < p.y + 2.5) { const s = Math.sign(q.position.x - p.x) || 1; q.position.x = s > 0 ? k.max.x + 0.45 : k.min.x - 0.45; }
        return true;
      };
    },

    // Engineers lay the floating bridge that `scene.bridge` describes.
    bridge: (options) => river.build(options),

    bombers({ seconds = 15 }) {
      planes ||= [0, 1, 2].map(() => stuka(THREE));
      const runs = [0, 1, 2, 3, 4, 5].map((i) => ({ start: (i * (seconds - 8)) / 5, at: target(46), plane: planes[i % 3], x: rand(-25, 25), hit: false, sound: null }));
      let t = 0; const a = new THREE.Vector3(), b = new THREE.Vector3();
      // Down from the east at about 60 degrees, pulling out low over the depot.
      const place = (r, k, out) => {
        const u = k - 0.55, dive = u < 0 ? -u / 0.55 : u / 0.45;
        return out.set(r.at.x + r.x * Math.abs(u), 26 + (u < 0 ? 135 * dive ** 1.4 : 70 * dive ** 1.6), r.at.z + 12 + (u < 0 ? 95 * dive : -190 * dive));
      };
      const drop = (r) => { r.sound?.stop?.(0.6); r.sound = null; r.plane.visible = false; };
      cleanup.push(() => runs.forEach(drop));
      return (dt) => {
        t += dt; let busy = false;
        for (const r of runs) {
          const k = (t - r.start) / 6; if (k < 0) { busy = true; continue; } if (k >= 1) { if (r.sound) drop(r); continue; }
          busy = true;
          if (!r.sound) { if (!r.plane.parent) ctx.scene.add(r.plane); r.plane.visible = true; r.sound = ctx.fx?.loop?.('plane', r.plane, { gain: 1.3, rate: 1.75 }) || {}; }
          place(r, k, a); place(r, Math.min(1, k + 0.02), b);
          r.plane.position.copy(a); r.plane.lookAt(b.sub(a).negate().add(a)); // the model faces -Z
          if (!r.hit && k > 0.6) { r.hit = true; blast(r.at, 9, 95); }
        }
        return busy;
      };
    },

    train() {
      wagons ||= fuelWagons(THREE);
      const { x, from, to } = ctx.map.scene.track, y = (z) => ctx.map.groundHeight(x, z) + 0.2;
      wagons.position.set(x, y(from), from); wagons.visible = true; if (!wagons.parent) ctx.scene.add(wagons);
      const fires = [-3.4, 3.4].map((z) => { const o = new THREE.Object3D(); o.position.set(0, 2.4, z); wagons.add(o); return ctx.fx?.emitter?.('fire', o, { size: 3 }); });
      const sound = ctx.fx?.loop?.('fire', wagons, { gain: 1.4 });
      let speed = 9, free = null, burn = 0, stopped = false; const spots = [];
      cleanup.push(() => { fires.forEach((f) => f?.stop?.()); spots.forEach((s) => s.fire?.stop?.()); sound?.stop?.(0.3); free?.(); wagons.visible = false; });
      return (dt) => {
        if (!stopped) {
          const left = wagons.position.z - to; speed = Math.min(9, Math.max(0.8, left * 0.35));
          wagons.position.z = Math.max(to, wagons.position.z - speed * dt); wagons.position.y = y(wagons.position.z);
          if (left < 0.05) {
            stopped = true;
            const p = wagons.position; free = ctx.map.addObstacle?.(new THREE.Box3(new THREE.Vector3(p.x - 1.5, p.y - 0.5, p.z - 7.2), new THREE.Vector3(p.x + 1.5, p.y + 3, p.z + 7.2)));
            ctx.fx?.burst?.('explosion', p.clone().setY(p.y + 2)); ctx.fx?.play?.('explosion', p);
            for (const [dx, dz, size] of [[-7, 4, 1.5], [7.5, 7, 1.4], [-10, 11, 1.2], [5, -5, 1]]) { const at = new THREE.Vector3(p.x + dx, 0, p.z + dz); at.y = ctx.map.groundHeight(at.x, at.z); spots.push({ at, r: 1.6 * size, fire: ctx.fx?.emitter?.('fire', at, { size }) }); }
          }
        }
        // Standing in the fire hurts.
        if ((burn -= dt) <= 0) {
          burn = 0.5; const p = ctx.player, q = wagons.position;
          const near = p?.alive && ((Math.abs(p.position.x - q.x) < 3 && Math.abs(p.position.z - q.z) < 8.6) || spots.some((s) => s.at.distanceTo(p.position) < s.r));
          if (near) p.takeDamage?.(14, { from: null, point: p.position });
        }
        return true;
      };
    },
  };

  return {
    arrivals,
    now(kind, options) { live.push(KINDS[kind](options)); },
    add(delay, kind, options = {}, onStart) { if (ctx.map?.scene) queue.push({ delay, kind, options, onStart }); },
    update(dt, zone) {
      if (!queue.length && !live.length) return;
      front = zone;
      for (let i = queue.length - 1; i >= 0; i--) if ((queue[i].delay -= dt) <= 0) { const e = queue.splice(i, 1)[0]; e.onStart?.(); ctx.events?.emit('scene:start', { kind: e.kind }); live.push(KINDS[e.kind](e.options)); }
      live = live.filter((run) => run(dt));
    },
    // Fires that burn from the start of the battle.
    light() { river.far(); for (const [x, y, z, size] of ctx.map?.scene?.fires || []) ctx.fx?.emitter?.('fire', new THREE.Vector3(x, y, z), { size }); },
    stop() { queue = []; live = []; tanks.length = 0; cleanup.forEach((f) => f()); cleanup = []; },
  };
}

// Junkers Ju 87 B in outline: bent wings, fixed wheels. Faces -Z.
function stuka(THREE) {
  const g = new THREE.Group(), green = new THREE.MeshStandardMaterial({ color: 0x4a5344, roughness: 0.8 }), pale = new THREE.MeshStandardMaterial({ color: 0x8d9aa3, roughness: 0.8 }), dark = new THREE.MeshStandardMaterial({ color: 0x1c1e1f, roughness: 0.5 });
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); };
  const box = (w, h, l) => new THREE.BoxGeometry(w, h, l);
  add(new THREE.CylinderGeometry(0.28, 0.68, 7, 10).rotateX(Math.PI / 2), green, 0, 0, 1.9); add(new THREE.CylinderGeometry(0.68, 0.5, 3, 10).rotateX(Math.PI / 2), green, 0, 0, -3);
  add(box(0.8, 0.7, 3.4), dark, 0, 0.75, 0.2); add(new THREE.CylinderGeometry(1.65, 1.65, 0.03, 20).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x222222, transparent: true, opacity: 0.25 }), 0, 0, -4.55);
  for (const s of [-1, 1]) {
    add(box(2.6, 0.22, 2.5), pale, s * 1.6, -0.55, -0.7, 0, 0, -s * 0.24); add(box(4.6, 0.18, 2), pale, s * 4.9, -0.5, -0.6, 0, 0, s * 0.14);
    add(box(0.45, 1.3, 1.5), green, s * 2.4, -1.4, -1); add(box(2.2, 0.12, 1.1), green, s * 1.2, 0.35, 5);
  }
  add(box(0.12, 1.5, 1.3), green, 0, 0.9, 5);
  return g;
}

// Two tank wagons of fuel, built round the origin along Z.
function fuelWagons(THREE) {
  const g = new THREE.Group(), tank = new THREE.MeshStandardMaterial({ color: 0x2b2826, roughness: 0.7, metalness: 0.3 }), frame = new THREE.MeshStandardMaterial({ color: 0x1b1917, roughness: 0.9 });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); };
  const wheel = new THREE.CylinderGeometry(0.45, 0.45, 0.1, 12).rotateZ(Math.PI / 2);
  for (const z of [-3.6, 3.6]) {
    add(new THREE.CylinderGeometry(1.1, 1.1, 6, 16).rotateX(Math.PI / 2), tank, 0, 2.05, z); add(new THREE.CylinderGeometry(0.4, 0.4, 0.5, 10), tank, 0, 3.3, z); add(new THREE.BoxGeometry(2.2, 0.22, 6.6), frame, 0, 0.85, z);
    for (const a of [-2.3, 2.3]) for (const x of [-0.75, 0.75]) add(wheel, frame, x, 0.45, z + a);
  }
  return g;
}
