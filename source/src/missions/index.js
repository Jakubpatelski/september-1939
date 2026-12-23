// Missions: objectives, attack waves, reinforcements, and win and loss rules.
// Both missions share one front line. Zones run from the German side to the Polish side;
// zones before `front` are German-held, the rest are Polish-held. Germany can only take
// zones[front] and Poland can only retake zones[front - 1].
import { MOKRA } from './mokra.js';
import { WESTERPLATTE } from './westerplatte.js';
import { WARSAW } from './warsaw.js';
import { FINALE } from './finale.js';
import { createEvents } from './events.js';
import * as C from './config.js';

// In the order they are played: winning one leads to the next.
const BATTLES = { mokra: MOKRA, westerplatte: WESTERPLATTE, warsaw: WARSAW };
const ORDER = Object.keys(BATTLES);
const battleOf = (id) => BATTLES[id] || MOKRA;
const other = (side) => (side === 'poland' ? 'germany' : 'poland');
const FALLBACK_ZONES = [
  { id: 'outpost', name: 'Forward position', z: 30 },
  { id: 'village', name: 'Mokra village', z: 0 },
  { id: 'railway', name: 'Railway crossing', z: -45 },
];

export function create(ctx) {
  let m = null; // state of the running mission
  const scripted = createEvents(ctx); // shelling, dive bombers, the burning train, tanks

  // ---------- setup ----------

  function buildZones() {
    const { THREE } = ctx;
    const listed = ctx.map?.objectives?.length
      ? ctx.map.objectives.map((o) => ({ id: o.id, name: o.name, position: o.position, radius: o.radius || 12 }))
      : FALLBACK_ZONES.map((o) => ({ id: o.id, name: o.name, position: new THREE.Vector3(0, 0, o.z), radius: 12 }));
    return listed
      .sort((a, b) => b.position.z - a.position.z)
      .map((o) => ({ ...o, owner: 'poland', progress: 0, contested: false }));
  }

  function start(side = ctx.side || 'poland', difficulty = ctx.difficulty || 'normal') {
    ctx.ai?.clear?.();
    scripted.stop();
    const battle = battleOf(ctx.battle);
    const defend = side === 'poland';
    const table = defend ? battle.defend : battle.invade;
    const cfg = table[difficulty] || table.normal;
    const zones = buildZones();
    m = {
      side, cfg, zones, defend, battle,
      front: 0,
      units: { poland: [], germany: [] },
      dead: new WeakSet(),
      spawnTimer: { poland: 0, germany: 0 },
      orderTimer: 0,
      lastPlayerDeath: -Infinity,
      clock: 0,
      timeLeft: 0,
      tickets: cfg.tickets,
      ended: false,
      objectives: [],
      wave: -1, waveSpawned: 0, waveKilled: 0, lull: defend ? cfg.waves[0].lull || C.FIRST_CONTACT : 0,
      reserve: defend ? 0 : cfg.reserve,
      counter: null,
      civilians: { all: 0, you: 0 },
      truckTimer: 0,
    };
    const roads = ctx.map?.scene?.trucks;
    if (roads && !defend) for (const road of roads.slice(0, 2)) scripted.now('truck', { road, parked: true, seats: 5, stay: 22 }); // the squad has just got out

    if (defend) {
      m.objectives = battle.waves.map((w, i) => objective(`attack${i + 1}`, `Repel the ${w.title.toLowerCase()}`));
      m.objectives.push(objective('last-held', `Do not lose: ${zones.at(-1).name}`, zones.at(-1)));
      m.timeLeft = m.lull;
      garrison('poland', zones[0], cfg.allies);
    } else {
      zones.forEach((z, i) => {
        m.objectives.push(objective(`take-${z.id}`, `Take: ${z.name}`, z));
        if (i === counterIndex()) m.objectives.push(objective(`hold-${z.id}`, `Hold against the counterattack: ${z.name}`, z));
      });
      m.timeLeft = cfg.time[0];
      garrison('poland', zones[0], cfg.garrison);
      for (let i = 0; i < cfg.allies; i++) spawnOne('germany');
    }
    refreshActive();
    const b = battle.briefings[side];
    say(b.title, `${b.place}. ${b.date}.`, 'info');
    scripted.light();
    prelude(defend ? battle.waves[0].before : battle.opening);
    if (battle.startForward) { const p = ctx.map?.scene?.start?.[side]; ctx.player?.spawn?.(p && onGround(...p)); } // now that the zones exist, this picks a point near the front
    m.objectives.forEach(emitObjective);
  }

  function objective(id, text, zone = null) {
    return {
      id, text, done: false, failed: false, active: false, progress: 0,
      position: zone?.position || null, radius: zone?.radius || 0, sent: -1,
    };
  }

  // The counterattack follows the second-to-last zone, which is the village.
  const counterIndex = () => m.zones.length - 2;

  // ---------- messages ----------

  // Scripted scenes: a list of [seconds from now, kind, options, message?].
  function prelude(list) {
    for (const [delay, kind, options, message] of list || []) scripted.add(delay, kind, options, message && (() => say(...message)));
  }

  function say(title, text, tone) { ctx.events.emit('mission:message', { title, text, tone }); }

  // For parts that react to the battle, such as the soldiers' shouts. Seen from the Polish side.
  function phase(kind, zone) { ctx.events.emit('mission:phase', { kind, zone }); }

  function emitObjective(o) {
    o.sent = o.progress;
    ctx.events.emit('objective:updated', { objective: o });
  }

  function setProgress(o, value) {
    o.progress = Math.min(1, Math.max(0, value));
    if (Math.abs(o.progress - o.sent) >= 0.05 || (o.progress === 0 && o.sent > 0)) emitObjective(o);
  }

  function complete(o) {
    if (!o || o.done) return;
    o.done = true; o.active = false; o.progress = 1;
    emitObjective(o);
  }

  const find = (id) => m.objectives.find((o) => o.id === id);

  function refreshActive() {
    const next = m.objectives.find((o) => !o.done);
    // Defenders are sent to the zone that is under attack, or to the one to retake in a pause.
    if (m.defend && next?.id.startsWith('attack')) { const z = m.zones[Math.max(0, Math.min(m.front, m.zones.length - 1) - (m.lull > 0 && m.front > 0 ? 1 : 0))]; next.position = z.position; next.radius = z.radius; }
    for (const o of m.objectives) {
      const active = !o.done && (o === next || o.id === 'last-held');
      if (active !== o.active) { o.active = active; emitObjective(o); }
    }
  }

  // After a win: the next battle, or the closing words once the last one is won.
  function onward() {
    const next = BATTLES[ORDER[ORDER.indexOf(m.battle.id) + 1]];
    return next ? { next: { id: next.id, name: next.name } } : { finale: FINALE[m.side], first: { id: ORDER[0], name: BATTLES[ORDER[0]].name } };
  }

  function end(won, key) {
    if (m.ended) return;
    m.ended = true;
    ctx.events.emit('game:end', { won, cause: key, reason: m.battle.reasons[key], history: m.battle.history, ...(ctx.map?.civilians ? { civilians: m.civilians } : {}), ...(won ? onward() : {}) });
  }

  // ---------- soldiers ----------

  const alive = (side) => m.units[side].filter((a) => a.alive).length;

  function pickWeapon(side) {
    let r = Math.random();
    for (const [id, share] of C.RIFLES[side]) { if ((r -= share) < 0) return id; }
    return C.RIFLES[side][0][0];
  }

  function onGround(x, z) {
    const y = ctx.map?.groundHeight?.(x, z);
    return new ctx.THREE.Vector3(x, Number.isFinite(y) ? y : 0, z);
  }

  function spawnPoint(side) {
    // spawnsFor moves reinforcements up as the front moves. Plain spawns are the fallback.
    const front = m.zones[Math.min(m.front, m.zones.length - 1)];
    const near = ctx.map?.spawnsFor?.(front.id)?.[side];
    const points = near?.length ? near : ctx.map?.spawns?.[side];
    // Lorries bring the Germans where there are any. Further into the city about half still come through the houses.
    if (side === 'germany') {
      for (const lorry of scripted.arrivals) {
        if (!lorry.ready || (m.front > 0 && Math.random() < 0.4)) continue;
        for (let i = 0; i < 6; i++) { const p = lorry.door(); if (!m.units[side].some((a) => a.alive && a.position.distanceTo(p) < 0.9)) { lorry.seats--; return p; } }
      }
    }
    if (!points?.length) return onGround((Math.random() - 0.5) * 60, side === 'poland' ? -85 : 85);
    let choices = points;
    if (side !== m.side && ctx.player?.position) {
      const far = points.filter((p) => p.distanceTo(ctx.player.position) > C.SAFE_SPAWN_DISTANCE);
      choices = far.length ? far : [points.reduce((a, b) =>
        (a.distanceTo(ctx.player.position) > b.distanceTo(ctx.player.position) ? a : b))];
    }
    // In a city nobody steps out of thin air in front of the player: use the points behind walls.
    if (ctx.map?.scene?.city && ctx.player?.position) { const hidden = choices.filter((p) => !inSight(p)); if (hidden.length) choices = hidden; else choices = [...choices].sort((a, b) => b.distanceTo(ctx.player.position) - a.distanceTo(ctx.player.position)).slice(0, 3); }
    // Prefer a point no living soldier is standing on.
    const free = choices.filter((p) => !m.units[side].some((a) => a.alive && a.position.distanceTo(p) < 1.5));
    const pool = free.length ? free : choices;
    return pool[Math.floor(Math.random() * pool.length)].clone();
  }

  // Can the player see a man standing there? Checked at the head, the chest and the knees, whichever way they look.
  function inSight(p) {
    const eye = ctx.player.position.clone(); eye.y += 1.65;
    const to = new ctx.THREE.Vector3();
    return [0.5, 1.2, 1.75].some((h) => { to.set(p.x, p.y + h, p.z).sub(eye); const d = to.length(); return !ctx.map.raycast(eye, to.normalize(), d - 0.2); });
  }

  // Keeps lorries coming while the Germans still have men to bring up.
  function transport(dt) {
    const roads = ctx.map?.scene?.trucks; if (!roads || (m.truckTimer -= dt) > 0) return;
    m.truckTimer = 2;
    const w = m.cfg.waves?.[m.wave + (m.lull > 0 ? 1 : 0)], left = m.defend ? (w ? w.size - (m.lull > 0 ? 0 : m.waveSpawned) : 0) : m.tickets - alive('germany');
    if (left < 2 || (m.defend && m.lull > 11)) return;
    const here = scripted.arrivals.filter((t) => t.alive), free = roads.filter((r) => !scripted.arrivals.some((t) => t.road === r) && (m.front === 0 || r.near));
    if (here.length > 1 || !free.length) return;
    const booked = here.reduce((n, t) => n + t.seats, 0); if (m.defend && booked >= left) return;
    const lost = (men, byPlayer) => {
      if (m.defend && m.lull <= 0) { const n = Math.min(men, m.cfg.waves[m.wave].size - m.waveSpawned); m.waveSpawned += n; m.waveKilled += n; }
      say(byPlayer ? 'You destroyed a truck' : 'A truck has been hit', m.defend ? (men ? 'Its men did not get out.' : 'It had already unloaded.') : 'Reinforcements will have to take another street.', m.defend ? 'good' : 'warning');
    };
    scripted.now('truck', { road: free[Math.floor(Math.random() * free.length)], near: m.front > 0, seats: Math.min(6, m.defend ? left - booked : 5), onLost: lost });
    m.truckTimer = m.defend ? 4 : 26;
  }

  function spawnOne(side, position = spawnPoint(side), role = 'line') {
    if (alive('poland') + alive('germany') >= C.MAX_SOLDIERS) return null;
    const actor = ctx.ai?.spawn?.(side, position, { weaponId: pickWeapon(side), difficulty: ctx.difficulty });
    if (!actor) return null;
    m.units[side].push(actor);
    actor.missionRole = role;
    actor.missionOrder = null;
    order(actor);
    return actor;
  }

  // Starting defenders are already in cover around their zone.
  function garrison(side, zone, count) {
    const cover = (ctx.map?.coverPoints || [])
      .filter((p) => Math.hypot(p.x - zone.position.x, p.z - zone.position.z) < zone.radius * 2)
      .sort(() => Math.random() - 0.5);
    for (let i = 0; i < count; i++) {
      const p = cover[i];
      spawnOne(side, p ? p.clone() : inZone(zone, 0.8));
    }
  }

  function inZone(zone, share) {
    const angle = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * zone.radius * share;
    return onGround(zone.position.x + Math.cos(angle) * r, zone.position.z + Math.sin(angle) * r);
  }

  // Decide where a soldier belongs, and only send an order when that changes.
  function order(actor) {
    const last = m.zones.length - 1;
    let type, index;
    if (actor.side === 'germany') {
      const holding = m.counter || (m.defend && m.lull > 0 && m.front > 0);
      type = holding ? 'defend' : 'attack';
      index = holding ? m.front - 1 : Math.min(m.front, last);
    } else {
      const retake = m.front > 0 && (actor.missionRole === 'counter' ? !!m.counter : m.defend && m.lull > 0);
      type = retake ? 'attack' : 'defend';
      index = retake ? m.front - 1 : Math.min(m.front, last);
    }
    const key = `${type}:${index}`;
    if (actor.missionOrder === key) return;
    actor.missionOrder = key;
    ctx.ai?.setOrder?.(actor, { type, position: inZone(m.zones[index], type === 'attack' ? 0.6 : 0.95) });
  }

  function reinforce(side, wanted, dt, allowed = Infinity) {
    m.spawnTimer[side] -= dt;
    if (allowed <= 0 || m.spawnTimer[side] > 0 || alive(side) >= wanted) return false;
    m.spawnTimer[side] = C.SPAWN_GAP;
    return !!spawnOne(side);
  }

  // ---------- front line ----------

  function strength(zone, side) {
    let n = 0;
    const inside = (p) => Math.hypot(p.x - zone.position.x, p.z - zone.position.z) <= zone.radius;
    for (const a of m.units[side]) if (a.alive && inside(a.position)) n++;
    const p = ctx.player;
    if (side === m.side && p?.alive && inside(p.position)) n += C.PLAYER_WEIGHT;
    return n;
  }

  function contest(zone, attacker, dt) {
    const a = strength(zone, attacker);
    const d = strength(zone, other(attacker));
    zone.contested = a > 0 && d > 0;
    if (a > d) zone.progress += (Math.min(a - d, C.MAX_ADVANTAGE) / C.CAPTURE_TIME) * dt;
    else if (a === 0) zone.progress -= dt / C.CAPTURE_TIME;
    zone.progress = Math.max(0, zone.progress);
    if (zone.progress < 1) return false;
    zone.progress = 0;
    zone.contested = false;
    zone.owner = attacker;
    return true;
  }

  function updateFront(dt) {
    const target = m.zones[m.front];
    const behind = m.zones[m.front - 1];
    // While the counterattack runs, the next zone is closed.
    if (target && !m.counter && contest(target, 'germany', dt)) return taken(target);
    if (behind && contest(behind, 'poland', dt)) return retaken(behind);
  }

  function taken(zone) {
    m.front++;
    m.zones.forEach((z) => { z.progress = 0; });
    if (m.front === m.zones.length) {
      if (m.defend) { const o = find('last-held'); o.failed = true; emitObjective(o); return end(false, 'railwayLost'); }
      complete(find(`take-${zone.id}`));
      return end(true, 'captured');
    }
    phase('lost', zone);
    if (m.defend) {
      say(`Lost: ${zone.name}`, `Fall back to: ${m.zones[m.front].name}.`, 'bad');
    } else {
      const first = !find(`take-${zone.id}`).done;
      complete(find(`take-${zone.id}`));
      if (first) m.timeLeft += m.cfg.time[Math.min(m.front, m.cfg.time.length - 1)];
      const hold = find(`hold-${zone.id}`);
      if (hold && !hold.done) startCounter(zone);
      else say(`Taken: ${zone.name}`, `Next: ${m.zones[m.front].name}.`, 'good');
    }
    refreshActive();
    reorder();
  }

  function retaken(zone) {
    m.front--;
    m.zones.forEach((z) => { z.progress = 0; });
    phase('retaken', zone);
    if (m.defend) {
      say(`Retaken: ${zone.name}`, 'The forward line is back in Polish hands.', 'good');
    } else {
      const o = find(`take-${zone.id}`);
      o.done = false; o.progress = 0;
      emitObjective(o);
      const hold = find(`hold-${zone.id}`);
      if (hold) { hold.done = false; hold.progress = 0; emitObjective(hold); }
      m.counter = null;
      say(`Lost: ${zone.name}`, 'The counterattack has retaken it. Attack again.', 'bad');
    }
    refreshActive();
    reorder();
  }

  function reorder() { for (const s of ['poland', 'germany']) for (const a of m.units[s]) if (a.alive) order(a); }

  // ---------- defend mission ----------

  function updateDefend(dt) {
    reinforce('poland', Math.min(m.cfg.allies, m.tickets), dt);

    if (m.lull > 0) {
      m.lull -= dt;
      m.timeLeft = Math.max(0, m.lull);
      if (m.lull <= 0) startWave();
      return;
    }
    const w = m.cfg.waves[m.wave];
    m.timeLeft = Math.max(0, m.timeLeft - dt);
    if (reinforce('germany', w.alive, dt, w.size - m.waveSpawned)) m.waveSpawned++;
    setProgress(m.objectives[m.wave], m.waveKilled / w.size);

    const beaten = m.waveSpawned >= w.size && alive('germany') <= C.STRAGGLERS;
    if (beaten || m.timeLeft <= 0) endWave();
  }

  function startWave() {
    m.wave++;
    m.waveSpawned = 0;
    m.waveKilled = 0;
    m.lull = 0;
    m.timeLeft = m.cfg.waves[m.wave].time;
    const w = m.battle.waves[m.wave];
    say(`${w.clock}. ${w.title}`, w.text, 'warning');
    phase('wave');
    refreshActive();
    reorder();
  }

  function endWave() {
    complete(m.objectives[m.wave]);
    if (m.wave === m.cfg.waves.length - 1) {
      complete(find('last-held'));
      return end(true, 'defended');
    }
    m.lull = m.cfg.waves[m.wave + 1].lull || C.LULL;
    m.timeLeft = m.lull;
    say('The attack has been repelled', m.front > 0
      ? `Retake ${m.zones[m.front - 1].name} before the next attack.`
      : 'Reload and get back into cover.', 'good');
    phase('repelled');
    prelude(m.battle.waves[m.wave + 1].before);
    refreshActive();
    reorder();
  }

  // ---------- invade mission ----------

  function startCounter(zone) {
    m.counter = { zone, left: C.COUNTER_TIME, toSpawn: Math.min(m.cfg.counter, m.reserve), timer: 0 };
    say('Polish counterattack', `Hold ${zone.name}.`, 'warning');
    phase('counterattack', zone);
  }

  function updateInvade(dt) {
    reinforce('germany', Math.min(m.cfg.allies, m.tickets), dt);
    if (reinforce('poland', m.cfg.enemies, dt, m.reserve)) m.reserve--;

    const c = m.counter;
    if (c) {
      c.timer -= dt;
      if (c.toSpawn > 0 && m.reserve > 0 && c.timer <= 0) {
        c.timer = 0.6;
        if (spawnOne('poland', undefined, 'counter')) { c.toSpawn--; m.reserve--; }
      }
      c.left -= dt;
      const hold = find(`hold-${c.zone.id}`);
      setProgress(hold, 1 - c.left / C.COUNTER_TIME);
      // The village is only secure once nobody is still contesting it.
      if (c.left <= 0 && !c.zone.contested) {
        m.counter = null;
        complete(hold);
        phase('stopped', c.zone);
        say('The counterattack has been stopped', `Next: ${m.zones[m.front].name}.`, 'good');
        refreshActive();
        reorder();
      }
    } else {
      m.timeLeft = Math.max(0, m.timeLeft - dt); // the clock stops during the counterattack
      const target = m.zones[m.front];
      if (target) setProgress(find(`take-${target.id}`), target.progress);
    }
    // Overtime: an assault in progress is allowed to finish.
    if (m.timeLeft <= 0 && !m.counter && !(m.zones[m.front]?.progress > 0)) end(false, 'timeOut');
  }

  // ---------- losses ----------

  // Killing a civilian never helps: it costs a man, and doing it again and again ends the battle.
  function civilianKilled(by) {
    m.civilians.all++;
    if (by !== ctx.player) return;
    const n = ++m.civilians.you;
    m.tickets = Math.max(1, m.tickets - 1);
    if (n >= C.CIVILIAN_LIMIT) return end(false, 'civilians');
    const left = C.CIVILIAN_LIMIT - n;
    say('You killed a civilian', `They were unarmed. ${left === 1 ? 'One more' : `${left} more`} and you will be relieved of duty.`, 'bad');
  }

  function onKilled({ actor, by } = {}) {
    if (!m || m.ended || !actor) return;
    if (actor.side === 'civilian') return civilianKilled(by);
    const isPlayer = actor === ctx.player;
    if (isPlayer) {
      if (m.clock - m.lastPlayerDeath < 1) return;
      m.lastPlayerDeath = m.clock;
    } else {
      if (m.dead.has(actor)) return;
      m.dead.add(actor);
    }
    const side = isPlayer ? m.side : actor.side;
    if (side !== m.side) { if (m.defend) m.waveKilled++; return; }
    m.tickets = Math.max(0, m.tickets - 1);
    if (m.tickets === 10) { say('Reserves are low', 'Ten reinforcements left.', 'warning'); phase('reserves'); }
    if (m.tickets === 0) end(false, m.defend ? 'polandSpent' : 'germanySpent');
  }

  ctx.events.on('actor:killed', onKilled);

  // ---------- module ----------

  return {
    start,

    update(dt) {
      if (!m || m.ended || ctx.state !== 'playing') return;
      m.clock += dt;
      scripted.update(dt, m.zones[Math.min(m.front, m.zones.length - 1)]);
      updateFront(dt);
      if (m.ended) return;
      transport(dt);
      if (m.defend) updateDefend(dt); else updateInvade(dt);
      if (m.ended) return;
      if ((m.orderTimer -= dt) <= 0) {
        m.orderTimer = 2;
        for (const s of ['poland', 'germany']) m.units[s] = m.units[s].filter((a) => a.alive);
        reorder();
      }
    },

    reset() { m = null; scripted.stop(); },
    settle() { scripted.stop(); }, // the battle is over: no planes left hanging in the air

    battles: Object.values(BATTLES).map(({ id, name, place, date, sides }) => ({ id, name, place, date, sides })),
    briefingsFor: (id) => battleOf(id).briefings,
    get briefings() { return battleOf(ctx.battle).briefings; },
    get history() { return battleOf(ctx.battle).history; },

    get current() {
      if (!m) return null;
      return {
        title: m.battle.briefings[m.side].title,
        objectives: m.objectives,
        timeLeft: m.timeLeft,
        tickets: m.tickets,
        zones: m.zones,
        phase: m.counter ? 'counterattack' : m.defend && m.lull > 0 ? 'lull' : 'fighting',
        wave: m.defend ? { number: Math.max(0, m.wave + 1), total: m.cfg.waves.length } : null,
      };
    },
  };
}
