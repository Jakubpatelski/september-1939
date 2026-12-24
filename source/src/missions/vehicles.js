// Fighting vehicles and motorcycles for the scenes in events.js.
//   armour   an armoured car, tankette or tank with its crew: drives up a road, fights for a while and backs out again
//   bikes    motorcycles with sidecar that bring three men each; every one of them can be shot from the saddle
//   standby  an empty Polish tank that the player may take
// Roads are in ctx.map.scene.roads (by name) and ctx.map.scene.bikes.
import { createCaptured } from './captured.js';

const rand = (a, b) => a + Math.random() * (b - a);
const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const MAN = 70; // one rider falls for every MAN points of damage

// health: explosions count about a third against armour, so one grenade is worth about 40.
// gun: gap between the shots of a burst, how many, how strong. mg: which machine gun is heard and how far it scatters. range: how far it fights.
const KINDS = {
  sdkfz222: { name: 'German armoured car', side: 'germany', health: 34, pace: 9, gun: { shots: 5, gap: 0.16, radius: 1.5, damage: 32, size: 1.3, rate: 2.3, pause: [2.6, 4.2] }, mg: 'mg34', pitch: 1.3 },
  tks: { name: 'Polish tankette', side: 'poland', health: 30, pace: 7.5, gun: null, mg: 'wz28', pitch: 1.5 },
  '7tp': { name: 'Polish tank', side: 'poland', health: 85, pace: 6, gun: { shots: 1, gap: 0.2, radius: 2.8, damage: 60, size: 2.4, rate: 1.5, pause: [3, 4.6] }, mg: 'wz28', pitch: 1 },
};
// Against the player: metres beside them for the first bursts and later on, scatter of the machine gun, length of the pauses.
const LEVEL = { easy: { first: [6, 4, 2.6], miss: 2.4, loose: 0.08, gap: 1.6 }, normal: { first: [5.5, 3.2, 2], miss: 1.7, loose: 0.055, gap: 1.2 }, hard: { first: [4, 2.2], miss: 1.1, loose: 0.04, gap: 0.95 } };

export function createVehicles(ctx, { route, bystanders, arrivals, wrecks, cleanup, ground, ready, front, blast }) {
  const { THREE } = ctx, idle = {}; // models that are not in use, by id
  const take = (id) => { const list = (idle[id] ||= []), v = list.find((m) => !m.userData.busy) || (ctx.models?.vehicle?.(id) && list[list.push(ctx.models.vehicle(id)) - 1]); if (v) { v.userData.busy = true; v.rotation.set(0, 0, 0); v.rotation.order = 'YXZ'; v.userData.setDestroyed(false); const t = v.getObjectByName('turret'), g = v.getObjectByName('gun'); if (t) t.rotation.set(0, 0, 0); g?.rotation.set(0, 0, 0); } return v; };
  const drop = (list, a) => { const i = list.indexOf(a); if (i >= 0) list.splice(i, 1); };
  const say = (title, text, tone) => ctx.events?.emit('mission:message', { title, text, tone });
  const up = new THREE.Vector3();

  // The box that bullets, grenades and people meet.
  function box(self, model, [w, h, l], extra = 0) {
    const p = model.position, t = Math.abs(Math.sin(model.rotation.y)), hx = (w + (l - w) * t) / 2, hz = (l + (w - l) * t) / 2;
    self.hitBox.min.set(p.x - hx, p.y, p.z - hz); self.hitBox.max.set(p.x + hx, p.y + h + extra, p.z + hz);
  }
  // Nobody can stand inside it: people step aside, the player is pushed to the nearer side.
  function shove(model, [w, , l]) {
    const p = model.position, s = Math.sin(model.rotation.y), c = Math.cos(model.rotation.y);
    for (const a of [ctx.player, ...(ctx.ai?.actors || []), ...(ctx.civilians?.actors || [])]) {
      if (!a?.alive || a.vehicle || Math.abs(a.position.y - p.y) > 1.6) continue;
      const dx = a.position.x - p.x, dz = a.position.z - p.z, x = dx * c - dz * s, z = dx * s + dz * c;
      if (Math.abs(x) > w / 2 + 0.3 || Math.abs(z) > l / 2 + 0.35) continue;
      const k = (Math.sign(x) || 1) * (w / 2 + 0.4) - x; a.position.x += k * c; a.position.z -= k * s;
    }
  }
  // Something with wheels stands in the way a few metres ahead.
  function jammed(self, x, z, yaw, reach) {
    up.set(x - Math.sin(yaw) * reach, 0, z - Math.cos(yaw) * reach);
    return bystanders.some((b) => b !== self && b.hitBox && b.alive && b.id !== 'boat' && up.x > b.hitBox.min.x - 1.1 && up.x < b.hitBox.max.x + 1.1 && up.z > b.hitBox.min.z - 1.1 && up.z < b.hitBox.max.z + 1.1);
  }
  // On the ground, tilted the way the ground runs.
  function stand(model, x, z, yaw, l, dt) {
    const s = Math.sin(yaw) * l * 0.4, c = Math.cos(yaw) * l * 0.4, nose = ground(x - s, z - c), tail = ground(x + s, z + c), k = dt ? Math.min(1, dt * 7) : 1, p = model.position;
    p.x = x; p.z = z; p.y += (Math.max((nose + tail) / 2, ground(x, z) - 0.12) - p.y) * k; model.rotation.y = yaw; model.rotation.x += (clamp(Math.atan2(nose - tail, l * 0.8), -0.4, 0.4) - model.rotation.x) * k;
  }
  const chest = (a) => a.position.y + (a.prone ? 0.25 : a.crouching ? 0.75 : 1.2);
  const clear = (from, a, far) => { up.set(a.position.x, chest(a), a.position.z).sub(from); const d = up.length(); if (d > far || d < 3.5) return false; const hit = ctx.map.raycast(from, up.divideScalar(d), d); return !hit || hit.distance > d - 0.5 - (a.hitBox ? 1.5 : 0); };

  // ---------- armoured vehicles ----------

  function armour({ id, road, seconds = 45, short = 0, texts = {}, onSpawn, onEnd }) {
    const K = KINDS[id], pts = ctx.map.scene.roads?.[road], model = pts && K && take(id); if (!model) return () => false; ready();
    const way = route(pts), size = model.userData.size.toArray(), [w, h, l] = size, p = model.position, turret = model.getObjectByName('turret'), gun = model.getObjectByName('gun'), muzzle = model.getObjectByName('muzzle');
    const foes = K.side === 'germany' ? 'poland' : 'germany', level = LEVEL[ctx.difficulty] || LEVEL.normal, own = ctx.side === K.side, ours = ctx.side === 'poland' ? 'good' : 'warning';
    const at = new THREE.Vector3(), eye = new THREE.Vector3(), aim = new THREE.Vector3(), dir = new THREE.Vector3();
    let end = way.length - short, gone = 0, speed = K.pace, state = 'come', fight = 0, look = 0, foe = null, sure = 0, burst = 0, wait = 1.5, rake = 0, rakeWait = 2, swing = 0, free = null, fire = null, sound = ctx.fx?.loop?.('engine', model, { gain: 0.9, rate: K.pitch });
    // German vehicles stop short of the place that is fought over, and everything stops behind a wreck.
    for (let s = 0; s < end; s += 0.5) { const q = way.at(s); if ((K.side === 'germany' && q.z <= front().position.z + 15) || wrecks.some((t) => Math.hypot(t.x - q.x, t.z - q.z) < 9)) { end = s; break; } }
    const self = {
      id, name: K.name, side: K.side, armored: true, alive: true, health: K.health, position: p, hitBox: new THREE.Box3(),
      takeDamage(amount, info = {}) { if (!self.alive || !info.explosion || info.from?.side === K.side || (self.health -= amount) > 0) return; destroy(info.from === ctx.player); },
    };
    const mark = own ? ctx.models?.friendMark?.(h + 0.75) : null; if (mark) model.add(mark);
    const quiet = () => { sound?.stop?.(0.3); sound = null; mark?.removeFromParent(); };
    function destroy(byPlayer) {
      self.alive = false; quiet(); model.userData.setDestroyed(true); wrecks.push(p); onEnd?.();
      const c = p.clone().setY(p.y + h * 0.6); blast(c, 4.5, 60); fire = ctx.fx?.emitter?.('fire', c.clone().setY(p.y + h * 0.8), { size: 1.2 }); box(self, model, size); free = ctx.map.addObstacle?.(self.hitBox.clone());
      say(byPlayer ? `You stopped the ${texts.short || 'vehicle'}` : `The ${texts.short || 'vehicle'} has been hit`, own ? texts.lost || 'It is burning. Go on without it.' : texts.good || 'It is burning on the road.', own ? 'bad' : 'good');
    }
    function leave() { quiet(); fire?.stop?.(); fire = null; free?.(); free = null; drop(bystanders, self); self.gone = self.alive; self.alive = false; model.userData.setDestroyed(false); model.userData.busy = false; model.removeFromParent(); }
    const s0 = way.at(0); p.set(s0.x, ground(s0.x, s0.z), s0.z); stand(model, s0.x, s0.z, s0.yaw, l); ctx.scene.add(model); bystanders.push(self); box(self, model, size); cleanup(leave); onSpawn?.(self);

    function choose() {
      eye.copy(p).setY(p.y + h);
      const list = (ctx.ai?.actors || []).filter((a) => a.alive && a.side === foes), q = ctx.player; if (q?.alive && q.side === foes && !q.vehicle) list.push(q);
      if (K.gun) list.push(...bystanders.filter((b) => b.alive && b.side === foes && b.armored)); // only a gun can hurt other vehicles
      const near = list.map((a) => [a.position.distanceTo(p) + (a === q ? 12 : 0) - (a === foe ? 10 : 0), a]).sort((a, b) => a[0] - b[0]).slice(0, 7), next = near.find(([, a]) => clear(eye, a, 80))?.[1] || null;
      if (next !== foe) { foe = next; sure = 0; }
    }
    function shoot(dt, facing) {
      const heading = model.rotation.y + (turret ? turret.rotation.y : gun.rotation.y), aligned = Math.abs(turn(heading, facing)) < 0.12, G = K.gun;
      if (G && (wait -= dt) <= 0) {
        if (!burst) { const off = foe === ctx.player ? level.first[sure] ?? level.miss : foe.armored ? 0.4 : 1.4, a = rand(0, 6.28); sure++; aim.set(foe.position.x + Math.cos(a) * off, chest(foe) - 0.4, foe.position.z + Math.sin(a) * off); burst = G.shots; wait = 0.7; }
        else if (!aligned) wait = 0.12;
        else {
          burst--; wait = burst ? G.gap : rand(...G.pause) * level.gap; muzzle.getWorldPosition(at); dir.copy(aim).sub(at).normalize(); const loose = G.shots > 1 ? 0.02 : 0.006; dir.x += rand(-loose, loose); dir.y += rand(-loose, loose) * 0.5; dir.z += rand(-loose, loose); dir.normalize();
          const hit = ctx.map.raycast(at, dir, 200); let d = hit?.distance ?? 0; if (foe.armored && at.distanceTo(foe.position) < (d || 200)) d = Math.max(1, at.distanceTo(foe.position) - 1.8); // it goes off against the other vehicle
          ctx.fx?.visuals?.muzzle?.(at, dir, { size: G.size }); ctx.fx?.play?.('cannon', at, { gain: 0.4, rate: G.rate });
          if (d) { const c = at.clone().addScaledVector(dir, d); ctx.fx?.visuals?.tracer?.(at.clone(), c, { bright: true }); ctx.weapons?.explode?.(c, { radius: G.radius, damage: G.damage, shooter: self, weaponId: 'tank_gun' }); }
        }
      }
      if (!burst && !foe.armored && (rakeWait -= dt) <= 0 && aligned) {
        if (!rake) rake = 5 + Math.floor(Math.random() * 6);
        muzzle.getWorldPosition(at); dir.set(foe.position.x, chest(foe), foe.position.z).sub(at).normalize(); const loose = foe === ctx.player ? level.loose : 0.032;
        dir.x += rand(-loose, loose); dir.y += rand(-loose, loose) * 0.6; dir.z += rand(-loose, loose); ctx.weapons?.fire?.(self, K.mg, at.clone(), dir.normalize()); rakeWait = --rake ? 0.095 : rand(1.4, 2.8) * level.gap;
      }
    }
    return (dt) => {
      if (!self.alive) return !self.gone;
      const left = end - gone, there = state === 'come' && left < 0.6;
      if (there && (fight += dt) > seconds) { state = 'go'; speed = 0; }
      const next = way.at(gone), want = state === 'go' ? (jammed(self, p.x, p.z, next.yaw, -l / 2 - 3.5) ? 0 : -K.pace * 0.6) : there ? 0 : jammed(self, p.x, p.z, next.yaw, l / 2 + 4) ? 0 : clamp(left * 0.7, 0.6, K.pace * (foe ? 0.7 : 1));
      speed += (want - speed) * Math.min(1, dt * 1.8); gone = clamp(gone + speed * dt, 0, end); if (state === 'go' && gone <= 0) { leave(); return false; }
      if ((look -= dt) <= 0) { look = 0.4; choose(); }
      const facing = foe ? Math.atan2(p.x - (burst ? aim : foe.position).x, p.z - (burst ? aim : foe.position).z) : next.yaw;
      if (turret) { const d = turn(turret.rotation.y + model.rotation.y, facing); turret.rotation.y += clamp(d, -1.5 * dt, 1.5 * dt); }
      else { const d = there ? clamp(turn(next.yaw, facing), -0.9, 0.9) : 0; swing += clamp(d - swing, -0.6 * dt, 0.6 * dt); gun.rotation.y += clamp(clamp(turn(next.yaw + swing, facing), -0.42, 0.42) - gun.rotation.y, -1.6 * dt, 1.6 * dt); } // the whole vehicle turns towards its target
      const at0 = way.at(gone); stand(model, at0.x, at0.z, at0.yaw + swing, l, dt); box(self, model, size); shove(model, size);
      if (foe?.alive) shoot(dt, facing); else burst = 0;
      return true;
    };
  }

  // ---------- motorcycles ----------

  // One of them. Same handle as a lorry in events.js: the mission takes men from it while `ready`.
  function bike({ road, delay = 0, onLost }) {
    const model = take('bmw'); if (!model) return () => false;
    const riders = (model.userData.riders ||= ctx.models.riders()); if (!riders.parent) model.add(riders);
    const way = route(road.path, 9), size = model.userData.size.toArray(), l = size[2], p = model.position, gun = model.getObjectByName('gun'), muzzle = model.getObjectByName('muzzle'), at = new THREE.Vector3(), dir = new THREE.Vector3(), eye = new THREE.Vector3();
    let gone = 0, speed = 12, state = 'wait', hurt = 0, idleFor = 0, tilt = 0, lurch = 0, look = 0, foe = null, rake = 0, wait = 1, free = null, fire = null, sound = null, clock = rand(0, 9);
    const self = {
      id: 'bike', name: 'German motorcycle', side: 'germany', alive: true, health: 100, position: p, hitBox: new THREE.Box3(), road, seats: 3,
      get ready() { return self.alive && state === 'stop' && self.seats > 0; },
      door() { const s = Math.random() < 0.5 ? -1 : 1, a = model.rotation.y, x = p.x + Math.cos(a) * s * 1.5, z = p.z - Math.sin(a) * s * 1.5 + rand(-0.5, 0.5); return new THREE.Vector3(x, ctx.map.groundHeight(x, z), z); },
      takeDamage(amount, info = {}) {
        if (!self.alive || info.from?.side === 'germany') return; const mine = info.from === ctx.player;
        if (info.explosion && amount > 35) { const men = self.seats; self.seats = 0; stop(); model.userData.setDestroyed(true); fire = ctx.fx?.emitter?.('fire', p.clone().setY(p.y + 0.5), { size: 0.8 }); onLost?.(men, mine, 'boat', 'motorcycle'); return; }
        if (!self.seats) return;
        for (hurt += amount; hurt >= MAN && self.seats; hurt -= MAN) { self.seats--; onLost?.(1, mine, self.seats ? 'man' : 'crew', 'motorcycle'); }
        if (!self.seats) { self.alive = false; quiet(); state = 'crash'; lurch = Math.random() < 0.5 ? -1 : 1; }
      },
    };
    const quiet = () => { sound?.stop?.(0.4); sound = null; };
    const block = () => { box(self, model, size); free ||= ctx.map.addObstacle?.(self.hitBox.clone()); };
    function stop() { self.alive = false; quiet(); state = 'wreck'; drop(arrivals, self); block(); }
    function leave() { quiet(); fire?.stop?.(); fire = null; free?.(); free = null; drop(arrivals, self); drop(bystanders, self); self.alive = false; model.userData.setDestroyed(false); model.userData.busy = false; model.removeFromParent(); }
    // Out of the player's sight, so that it can be taken away.
    const unseen = () => { const q = ctx.player; if (!q?.position) return true; const d = q.position.distanceTo(p); if (d < 30) return false; const a = Math.atan2(q.position.x - p.x, q.position.z - p.z); return Math.abs(turn(a, q.yaw)) > 1.2 || d > 110; };
    arrivals.push(self); cleanup(leave);
    return (dt) => {
      clock += dt;
      if (state === 'wait') { if ((delay -= dt) > 0) return true; state = 'come'; const s = way.at(0); p.set(s.x, ground(s.x, s.z), s.z); stand(model, s.x, s.z, s.yaw, l); model.rotation.z = 0; ctx.scene.add(model); bystanders.push(self); sound = ctx.fx?.loop?.('engine', model, { gain: 0.6, rate: 1.9 }); }
      if (state === 'wreck' || state === 'stop') {
        riders.userData.show(self.seats); gun.rotation.y *= 1 - Math.min(1, dt * 3);
        if (self.seats && state === 'stop' && idleFor < 60) { idleFor += dt; return true; }
        if (self.alive) { self.alive = false; self.seats = 0; drop(arrivals, self); drop(bystanders, self); }
        if ((idleFor += dt) > 45 && (look -= dt) <= 0) { look = 1; if (unseen()) { leave(); return false; } }
        return true;
      }
      const left = way.length - gone;
      if (state === 'crash') { speed = Math.max(0, speed - dt * 9); tilt = Math.min(1, tilt + dt * 1.2); if (speed <= 0.05) { stop(); return true; } } // nobody holds the handlebars any more
      else { speed += (clamp(left * 0.75, 0.6, 12.5) * (jammed(self, p.x, p.z, model.rotation.y, 4.5) ? 0 : 1) - speed) * Math.min(1, dt * 2.6); if (left < 0.15) { state = 'stop'; quiet(); idleFor = 0; block(); return true; } }
      gone = Math.min(way.length, gone + speed * dt); const s = way.at(gone); if (state === 'crash') lurch += Math.sign(lurch) * speed * dt * 0.16;
      const side = state === 'crash' ? Math.sign(lurch) * (Math.abs(lurch) - 1) : 0; stand(model, s.x + Math.cos(s.yaw) * side, s.z - Math.sin(s.yaw) * side, s.yaw - (state === 'crash' ? Math.sign(lurch) * tilt * 0.7 : 0), l, dt);
      model.rotation.z = (Math.sin(clock * 9) * 0.012 + Math.sin(clock * 5.3) * 0.014) * Math.min(1, speed / 6) + (state === 'crash' ? tilt * 0.22 : 0); // the sidecar bounces over the ruts
      riders.userData.show(self.seats); box(self, model, size, self.seats ? 0.6 : 0); shove(model, size);
      // The gunner fires on the move, not very well.
      if (state === 'come' && self.seats >= 2) {
        if ((look -= dt) <= 0) { look = 0.5; eye.copy(p).setY(p.y + 1.5); const men = (ctx.ai?.actors || []).filter((a) => a.alive && a.side === 'poland'), q = ctx.player; if (q?.alive && q.side === 'poland') men.push(q); foe = men.map((a) => [a.position.distanceTo(p) + (a === q ? 14 : 0), a]).sort((a, b) => a[0] - b[0]).slice(0, 5).find(([d, a]) => d < 75 && Math.abs(turn(model.rotation.y, Math.atan2(p.x - a.position.x, p.z - a.position.z))) < 0.7 && clear(eye, a, 75))?.[1] || null; }
        const to = foe?.alive ? clamp(turn(model.rotation.y, Math.atan2(p.x - foe.position.x, p.z - foe.position.z)), -0.7, 0.7) : 0; gun.rotation.y += (to - gun.rotation.y) * Math.min(1, dt * 5);
        if (foe?.alive && (wait -= dt) <= 0) { if (!rake) rake = 4 + Math.floor(Math.random() * 5); muzzle.getWorldPosition(at); const loose = foe === ctx.player ? 0.075 : 0.05; dir.set(foe.position.x, chest(foe), foe.position.z).sub(at).normalize(); dir.x += rand(-loose, loose); dir.y += rand(-loose, loose) * 0.6; dir.z += rand(-loose, loose); ctx.weapons?.fire?.(self, 'mg34', at.clone(), dir.normalize()); wait = --rake ? 0.085 : rand(0.9, 1.8); }
      }
      return true;
    };
  }

  function bikes({ count = 3, from = 0, onLost }) {
    const free = (ctx.map.scene.bikes || []).slice(from).filter((r) => !arrivals.some((t) => t.road === r)).slice(0, count), runs = free.map((road, i) => bike({ road, delay: i * 1.3, onLost }));
    let live = runs; return (dt) => { live = live.filter((run) => run(dt)); return live.length > 0; };
  }

  // ---------- a tank to take ----------

  // A Polish tank waiting without a crew. The player gets in with E; if they do not, soldiers do after a while.
  function standby({ id = '7tp', onEmpty }) {
    const spot = ctx.map.scene.standby, model = spot && ctx.side === 'poland' && take(id); if (!model) return () => false;
    const [x, z, yaw] = spot, size = model.userData.size.toArray(), hold = { hitBox: new THREE.Box3() }, token = { alive: true }; let fire = null, free = null, over = false;
    model.position.set(x, ground(x, z), z); stand(model, x, z, yaw, size[2]); ctx.scene.add(model); const place = () => box(hold, model, size); place();
    const prize = createCaptured(ctx, {
      model, hitBox: hold.hitBox, place, miss: 1.5, name: '7TP light tank', crewAfter: 45, onLeft() { token.alive = false; },
      onWreck() { token.alive = false; prize.leave(); drop(bystanders, prize.self); over = true; wrecks.push(model.position); model.userData.setDestroyed(true); const c = model.position.clone().setY(model.position.y + 1.2); blast(c, 5, 70); fire = ctx.fx?.emitter?.('fire', c.setY(c.y + 0.4), { size: 1.5 }); place(); free = ctx.map.addObstacle?.(hold.hitBox.clone()); },
    });
    bystanders.push(prize.self); onEmpty?.(prize.self, token);
    cleanup(() => { prize.leave(); drop(bystanders, prize.self); fire?.stop?.(); free?.(); model.userData.setDestroyed(false); model.userData.busy = false; model.removeFromParent(); });
    return (dt) => { if (!over) prize.update(dt); return true; };
  }

  return { armour, bikes, standby };
}
