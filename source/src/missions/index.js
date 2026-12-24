// Missions: objectives, attack waves, reinforcements, and win and loss rules.
// Both missions share one front line. Zones run from the attacker's side (+Z) to the defender's side; the attacker is
// Germany unless the battle says `attacker: 'poland'`. Zones before `front` are held by the attacker, the rest by the
// defender. The attacker can only take zones[front] and the defender can only retake zones[front - 1].
import { MOKRA } from './mokra.js';
import { WESTERPLATTE } from './westerplatte.js';
import { WARSAW } from './warsaw.js';
import { WIZNA } from './wizna.js';
import { ANKENES } from './ankenes.js';
import { TOBRUK } from './tobruk.js';
import { CASSINO } from './cassino.js';
import { RISING } from './rising.js';
import { FINALE } from './finale.js';
import { CHAPTERS, PLACES, LETTERS } from './story.js';
import { createEvents } from './events.js';
import { createOrders } from './orders.js';
import { createSave } from './save.js';
import * as C from './config.js';

// In the order they are played: winning one leads to the next.
const BATTLES = { mokra: MOKRA, westerplatte: WESTERPLATTE, warsaw: WARSAW, wizna: WIZNA, ankenes: ANKENES, tobruk: TOBRUK, cassino: CASSINO, rising: RISING };
const ORDER = Object.keys(BATTLES);
const battleOf = (id) => BATTLES[id] || MOKRA;
const NATION = { poland: 'Polish', germany: 'German' }; // a battle can say who fights on the German side instead: foe: { nation, soldier, silent }
const other = (side) => (side === 'poland' ? 'germany' : 'poland');
const FALLBACK_ZONES = [
  { id: 'outpost', name: 'Forward position', z: 30 },
  { id: 'village', name: 'Mokra village', z: 0 },
  { id: 'railway', name: 'Railway crossing', z: -45 },
];

// The letter before a battle: { from, date, paragraphs }, or null. Only the Polish side has one.
const storyFor = (id, side = 'poland') => (side === 'poland' && LETTERS[id]) || null;

const small = (title) => title[0].toLowerCase() + title.slice(1); // names inside a title keep their capitals

export function create(ctx) {
  let m = null; // state of the running mission
  const nation = (side) => (side === 'germany' && m.battle.foe?.nation) || NATION[side];
  let mode = 'battle'; // or 'holdout': attacks without end, Polish side only
  let again = null;    // the checkpoint that the next start uses
  const scripted = createEvents(ctx); // shelling, dive bombers, the burning train, tanks
  const save = createSave();
  const orders = createOrders(ctx, {
    get side() { return m.side; }, get enemy() { return other(m.side); },
    say, leader, nest, strike, join, weaken, hidden,
    get ahead() { return (m.zones[m.front] || m.zones.at(-1)).position; },
  });

  // ---------- setup ----------

  function buildZones() {
    const { THREE } = ctx;
    const listed = ctx.map?.objectives?.length
      ? ctx.map.objectives.map((o) => ({ id: o.id, name: o.name, position: o.position, radius: o.radius || 12 }))
      : FALLBACK_ZONES.map((o) => ({ id: o.id, name: o.name, position: new THREE.Vector3(0, 0, o.z), radius: 12 }));
    return listed
      .sort((a, b) => b.position.z - a.position.z)
      .map((o) => ({ ...o, owner: other(battleOf(ctx.battle).attacker || 'germany'), progress: 0, contested: false }));
  }

  // How far back the line stands for an attack: `line` goes from 0 (the first place) to 1 (the last one).
  const lineOf = (wave) => Math.round((wave?.line || 0) * (m.zones.length - 1));

  function start(side = ctx.side || 'poland', difficulty = ctx.difficulty || 'normal') {
    ctx.ai?.clear?.();
    scripted.stop();
    orders.clear();
    const battle = battleOf(ctx.battle);
    const att = battle.attacker || 'germany', def = other(att), defend = side === def, endless = defend && mode === 'holdout';
    const zones = buildZones();
    const cfg = endless ? { ...C.ENDLESS, allies: C.ENDLESS.allies(0), waves: [] } : defend ? C.defendRules(battle.defend, difficulty) : C.invadeRules(battle.invade, difficulty);
    const from = !endless && again?.battle === battle.id && again.side === side ? again : null; again = null;
    m = {
      side, att, def, difficulty, cfg, zones, defend, battle, endless,
      waves: endless ? [] : battle.waves,
      front: 0, floor: 0,
      units: { poland: [], germany: [] },
      dead: new WeakSet(),
      spawnTimer: { poland: 0, germany: 0 },
      orderTimer: 0,
      nextOrder: 0,
      lastPlayerDeath: -Infinity,
      clock: 0,
      timeLeft: 0,
      tickets: from?.tickets ?? cfg.tickets,
      ended: false,
      objectives: [],
      fleeing: [], squad: { men: [], hold: false, wait: 3, told: false }, sides: {}, wave: -1, waveSpawned: 0, waveKilled: 0, truckLoss: 0, lull: 0, retake: false, fallback: null,
      reserve: defend ? 0 : cfg.reserve,
      counter: null,
      civilians: { all: from?.civilians?.all || 0, you: from?.civilians?.you || 0 },
      truckTimer: 0,
      checkpoint: from,
    };
    if (endless) plan(0);
    const roads = ctx.map?.scene?.trucks;
    if (roads && !defend && !from) for (const road of roads.slice(0, 2)) scripted.now('truck', { road, parked: true, seats: 5, stay: 22 }); // the squad has just got out

    if (defend) {
      const first = from ? from.step : 0;
      m.objectives = m.waves.map((w, i) => goalOf(w, i));
      m.objectives.push(objective('last-held', `Do not lose: ${zones.at(-1).name}`, zones.at(-1)));
      for (let i = 0; i < first; i++) quietly(m.objectives[i]);
      m.wave = first - 1;
      m.lull = from ? C.RESUME_LULL : m.waves[0].lull || C.FIRST_CONTACT;
      m.timeLeft = m.lull;
      setLine(first);
      garrison(def, zones[m.front], cfg.allies);
    } else {
      zones.forEach((z, i) => {
        m.objectives.push(objective(`take-${z.id}`, `Take: ${z.name}`, z));
        if (countered(i)) m.objectives.push(objective(`hold-${z.id}`, `Hold against the counterattack: ${z.name}`, z));
      });
      m.front = from ? from.step : 0;
      for (let i = 0; i < m.front; i++) { zones[i].owner = att; quietly(find(`take-${zones[i].id}`)); quietly(find(`hold-${zones[i].id}`)); }
      m.timeLeft = cfg.time;
      m.nextOrder = 16;
      garrison(def, zones[m.front], cfg.garrison);
      for (let i = 0; i < cfg.allies; i++) spawnOne(att);
    }
    refreshActive();
    const b = battle.briefings[side];
    if (from) say(b.title, `Starting again from: ${from.label}.`, 'info');
    else say(endless ? `Hold out: ${battle.name}` : b.title, endless ? 'The attacks do not stop. Hold for as long as you can.' : `${b.place}. ${b.date}.`, 'info');
    scripted.light();
    if (!from) prelude(defend ? m.waves[0].before : battle.opening);
    else if (defend) prelude(m.waves[from.step].before, C.RESUME_LULL / C.LULL); // the same scenes, in the shorter pause
    else prelude(battle.advance?.[from.step]);
    if (from) ctx.player?.spawn?.();
    else if (battle.startForward) { const p = ctx.map?.scene?.start?.[side]; ctx.player?.spawn?.(p && onGround(...p)); } // now that the zones exist, this picks a point near the front
    stepBack();
    m.objectives.forEach(emitObjective);
  }

  // Attack n of "hold out", made up as it goes.
  function plan(n) {
    const shelling = m.battle.shelling || [], scene = n % 2 && shelling.length ? shelling[Math.floor(n / 2) % shelling.length] : null;
    m.waves[n] = {
      title: `Attack ${n + 1}`, text: n < 2 ? 'They are coming.' : 'More of them this time.', line: Math.min(0.5, Math.floor(n / 4) * 0.25),
      flank: n % 3 ? (Math.random() < 0.5 ? 'left' : 'right') : null, before: scene ? [scene] : [],
    };
    m.cfg.waves[n] = C.endlessWave(n, m.difficulty);
  }
  const goalOf = (w, i) => objective(`attack${i + 1}`, w.retake ? w.goal : `Repel ${m.endless ? '' : 'the '}${small(w.title).replace(/^the /, '')}`);

  // Before some attacks the brigade gives up ground, as the real defenders did. Before others the enemy is already in.
  function setLine(n) {
    const w = m.waves[n], line = lineOf(w);
    m.floor = line;
    m.fallback = null;
    if (m.front >= line) return false;
    m.front = line;
    m.zones.forEach((z, i) => { z.progress = 0; z.contested = false; if (i < line) z.owner = m.att; });
    m.fallback = m.zones[line];
    return true;
  }

  function objective(id, text, zone = null) {
    return {
      id, text, done: false, failed: false, active: false, progress: 0,
      position: zone?.position || null, radius: zone?.radius || 0, sent: -1,
    };
  }

  // After which places the Poles come back.
  const countered = (i) => m.cfg.counters.some((n) => (n < 0 ? m.zones.length + n : n) === i);

  // ---------- messages ----------

  // Scripted scenes: a list of [seconds from now, kind, options, message?].
  function prelude(list, pace = 1) {
    const onCrew = (spots) => { for (const p of spots) { const a = m && spawnOne('germany', onGround(p.x, p.z), 'crew', 'p08'); if (a) sendBack(a); } };
    const onEmpty = (tank, token) => { if (m?.side === 'poland') orders.give('take', tank.position, tank, token); };
    const onSpawn = (self) => { if (m?.defend) orders.give('tank', self.position, self); };
    // An enemy vehicle becomes an order, so that the player can find it.
    const onMet = (self) => { if (m && self.side !== m.side) orders.give(self.side === 'germany' ? 'car' : 'tankette', self.position, self); };
    const extra = { tank: { onSpawn, onCrew, onEmpty }, armour: { onSpawn: onMet }, bikes: { onLost: lostOnTheWay }, standby: { onEmpty } };
    for (const [delay, kind, options, message] of list || []) scripted.add(delay * pace, kind, extra[kind] ? { ...options, ...extra[kind] } : options, message && (() => say(...message)));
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

  function quietly(o) { if (o) Object.assign(o, { done: true, active: false, progress: 1 }); } // done before the checkpoint: nothing to announce

  function complete(o) {
    if (!o || o.done) return;
    o.done = true; o.active = false; o.progress = 1;
    emitObjective(o);
  }

  const find = (id) => m.objectives.find((o) => o.id === id);

  function refreshActive() {
    const next = m.objectives.find((o) => !o.done);
    // Defenders are sent to the zone that is under attack, or to the one to retake in a pause.
    if (m.defend && next?.id.startsWith('attack')) { const z = m.zones[Math.max(0, Math.min(m.front, m.zones.length - 1) - (m.retake || (m.lull > 0 && m.front > m.floor) ? 1 : 0))]; next.position = z.position; next.radius = z.radius; }
    for (const o of m.objectives) {
      const active = !o.done && (o === next || o.id === 'last-held');
      if (active !== o.active) { o.active = active; emitObjective(o); }
    }
  }

  // From here a lost battle can be started again. The men in reserve are topped up a little, so that it is never hopeless.
  function checkpoint(step, label) {
    if (m.endless) return;
    m.checkpoint = { battle: m.battle.id, side: m.side, step, label, tickets: Math.max(m.tickets, Math.round(m.cfg.tickets * 0.65)), civilians: { ...m.civilians } };
    save.setStep(m.battle.id, m.side, m.difficulty, m.checkpoint);
  }
  const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const attacks = (n) => `${n} attack${n === 1 ? '' : 's'}`;
  // "Hold out" always ends in defeat, so the result is how long it took.
  function heldOut() {
    const now = { attacks: Math.max(0, m.lull > 0 ? m.wave + 1 : m.wave), seconds: Math.round(m.clock) }, old = save.record(m.battle.id, m.difficulty), best = save.setRecord(m.battle.id, m.difficulty, now);
    return `You held out for ${clock(now.seconds)} and beat ${attacks(now.attacks)}. ${best ? (old ? 'That is your new record.' : 'That is your first record.') : `Your record: ${clock(old.seconds)} and ${attacks(old.attacks)}.`}`;
  }

  // After a win: the next battle, or the closing words once the last one is won.
  function onward() {
    const next = ORDER.slice(ORDER.indexOf(m.battle.id) + 1).map((id) => BATTLES[id]).find((b) => b.sides[m.side]); // the later battles can only be played as Poland
    return next ? { next: { id: next.id, name: next.name, story: storyFor(next.id, m.side) } } : { finale: FINALE[m.side], first: { id: ORDER[0], name: BATTLES[ORDER[0]].name } };
  }

  function end(won, key) {
    if (m.ended) return;
    m.ended = true;
    orders.clear();
    if (won) { save.setStep(m.battle.id, m.side, m.difficulty, null); save.setWon(m.battle.id, m.side); }
    const last = m.checkpoint || (m.endless ? null : save.step(m.battle.id, m.side, m.difficulty)); // after "Restart battle" the older one still stands
    const retry = !won && key !== 'civilians' && last ? { checkpoint: { label: last.label } } : {};
    ctx.events.emit('game:end', { won, cause: key, reason: m.endless && key !== 'civilians' ? heldOut() : m.battle.reasons[key], ...retry, history: m.battle.history, ...(ctx.map?.civilians ? { civilians: m.civilians } : {}), ...(won ? onward() : {}) });
  }

  // ---------- soldiers ----------

  const alive = (side) => m.units[side].filter((a) => a.alive).length;

  function pickWeapon(side) {
    let r = Math.random();
    const list = m.battle.rifles?.[side] || C.RIFLES[side];
    for (const [id, share] of list) { if ((r -= share) < 0) return id; }
    return list[0][0];
  }

  function onGround(x, z) {
    const y = ctx.map?.groundHeight?.(x, z);
    return new ctx.THREE.Vector3(x, Number.isFinite(y) ? y : 0, z);
  }

  function spawnPoint(side) {
    // spawnsFor moves reinforcements up as the front moves. Plain spawns are the fallback.
    const front = m.zones[Math.min(m.front, m.zones.length - 1)];
    const near = ctx.map?.spawnsFor?.(front.id)?.[side];
    let points = near?.length ? near : ctx.map?.spawns?.[side];
    // An attack round one side. Left and right are meant facing the enemy: the German side is at +Z, so left is +X.
    const flank = side === m.att && m.defend && m.lull <= 0 && m.waves[m.wave]?.flank;
    if (flank && points?.length > 3) points = [...points].sort((a, b) => (flank === 'left' ? b.x - a.x : a.x - b.x)).slice(0, Math.ceil(points.length * 0.4));
    // Lorries bring the Germans where there are any. Further into the city about half still come through the houses.
    if (side === m.att && !flank) {
      for (const lorry of scripted.arrivals) {
        if (!lorry.ready || (m.front > 0 && Math.random() < 0.4)) continue;
        for (let i = 0; i < 6; i++) { const p = lorry.door(); if (!m.units[side].some((a) => a.alive && a.position.distanceTo(p) < 0.9)) { lorry.seats--; return p; } }
      }
    }
    if (!points?.length) return onGround((Math.random() - 0.5) * 60, side === m.def ? -85 : 85);
    let choices = points;
    if (side !== m.side && ctx.player?.position) {
      const far = points.filter((p) => p.distanceTo(ctx.player.position) > C.SAFE_SPAWN_DISTANCE);
      choices = far.length ? far : [points.reduce((a, b) =>
        (a.distanceTo(ctx.player.position) > b.distanceTo(ctx.player.position) ? a : b))];
    }
    // In a city nobody steps out of thin air in front of the player: use the points behind walls.
    if ((ctx.map?.scene?.city || ctx.map?.scene?.hideSpawns) && ctx.player?.position) { const hidden = choices.filter((p) => !inSight(p)); if (hidden.length) choices = hidden; else choices = [...choices].sort((a, b) => b.distanceTo(ctx.player.position) - a.distanceTo(ctx.player.position)).slice(0, 3); }
    // Prefer a point no living soldier is standing on.
    const free = choices.filter((p) => !m.units[side].some((a) => a.alive && a.position.distanceTo(p) < 1.5) && (side !== m.side || !crowds(p)));
    const pool = free.length ? free : choices;
    return pool[Math.floor(Math.random() * pool.length)].clone();
  }

  // Nobody starts with a comrade's back in front of the eyes.
  function crowds(p) { return !!ctx.player?.position && p.distanceTo(ctx.player.position) < 4; }
  function stepBack() {
    for (const a of m.units[m.side]) if (a.alive && crowds(a.position)) { const p = spawnPoint(m.side); if (crowds(p)) continue; a.position.copy(p); a.object3D?.position.copy(p); }
  }

  // Far enough from the player for an enemy to appear, and out of their sight.
  function hidden(p) { return !ctx.player?.position || (p.distanceTo(ctx.player.position) > C.SAFE_SPAWN_DISTANCE && !inSight(p)); }

  // Can the player see a man standing there? Checked at the head, the chest and the knees, whichever way they look.
  function inSight(p) {
    const eye = ctx.player.position.clone(); eye.y += 1.65;
    const to = new ctx.THREE.Vector3();
    return [0.5, 1.2, 1.75].some((h) => { to.set(p.x, p.y + h, p.z).sub(eye); const d = to.length(); return !ctx.map.raycast(eye, to.normalize(), d - 0.2); });
  }

  // Men who were hit before they could get out. part: 'man' = one man in a boat or on a motorcycle, 'crew' = the last one, 'boat' = all of them at once.
  function lostOnTheWay(men, byPlayer, part, what = 'boat') {
    if (!m || m.ended) return;
    if (m.defend && m.lull <= 0) { const n = Math.min(men, m.cfg.waves[m.wave].size - m.waveSpawned); m.waveSpawned += n; m.waveKilled += n; }
    else if (m.defend) m.truckLoss += men; // they were meant for the next attack
    if (part) { if (part !== 'man' && men) say(byPlayer ? `You stopped a ${what}` : `A ${what} has been hit`, m.defend ? (what === 'boat' ? 'Nobody from it will land.' : 'Its men will not get any further.') : what === 'boat' ? 'Reinforcements are coming over in another one.' : 'The others are driving on.', m.defend ? 'good' : 'warning'); return; }
    say(byPlayer ? 'You destroyed a truck' : 'A truck has been hit', m.defend ? (men ? 'Its men did not get out.' : 'It had already unloaded.') : 'Reinforcements will have to take another street.', m.defend ? 'good' : 'warning');
  }

  // Keeps lorries coming while the Germans still have men to bring up.
  function transport(dt) {
    const roads = ctx.map?.scene?.trucks; if (!roads || (m.truckTimer -= dt) > 0) return;
    m.truckTimer = 2;
    const n = m.wave + (m.lull > 0 ? 1 : 0), w = m.waves[n]?.retake ? null : m.cfg.waves?.[n], left = m.defend ? (w ? w.size - (m.lull > 0 ? 0 : m.waveSpawned) : 0) : m.tickets - alive(m.att);
    if (left < 2 || (m.defend && m.lull > (m.front === 0 && roads[0].boat ? 14 : 11))) return;
    const here = scripted.arrivals.filter((t) => t.alive), free = roads.filter((r) => !scripted.arrivals.some((t) => t.road === r) && (m.front === 0 ? !r.late : r.near));
    const boats = !!free[0]?.boat; if (here.length >= (boats && ctx.map.scene.landings || 2) || !free.length) return;
    const booked = here.reduce((n, t) => n + t.seats, 0); if (m.defend && booked >= left) return;
    scripted.now('truck', { road: free[Math.floor(Math.random() * free.length)], near: m.front > 0, seats: Math.min(6, m.defend ? left - booked : 5), onLost: lostOnTheWay });
    m.truckTimer = m.defend ? (boats ? 3 : 4) : 26;
  }

  function spawnOne(side, position = spawnPoint(side), role = 'line', weaponId = pickWeapon(side)) {
    if (alive(m.att) + alive(m.def) >= C.MAX_SOLDIERS) return null;
    const actor = ctx.ai?.spawn?.(side, position, { weaponId, difficulty: ctx.difficulty }); if (actor && side === 'germany' && m.battle.foe) actor.name = m.battle.foe.soldier;
    if (!actor) return null;
    m.units[side].push(actor);
    actor.missionRole = role;
    actor.missionOrder = null;
    order(actor);
    return actor;
  }

  // Starting defenders are already in cover around their zone.
  function garrison(side, zone, count) {
    const enemy = side !== m.side && m.clock > 1; // in the middle of the battle nobody appears in front of the player
    const cover = (ctx.map?.coverPoints || [])
      .filter((p) => Math.hypot(p.x - zone.position.x, p.z - zone.position.z) < zone.radius * 2)
      .filter((p) => !enemy || hidden(p))
      .sort(() => Math.random() - 0.5);
    for (let i = 0; i < count; i++) {
      const p = cover[i];
      spawnOne(side, p ? p.clone() : enemy ? spawnPoint(side) : inZone(zone, 0.8));
    }
  }

  // ---------- what the small orders need, see orders.js ----------

  // The man who leads the enemy: a new one with a machine pistol, or one who is already here.
  function leader() {
    const side = other(m.side);
    if (m.defend) { const w = m.cfg.waves[m.wave]; if (!w || m.waveSpawned >= w.size) return null; m.waveSpawned++; } else if (m.reserve > 0) m.reserve--; else return null;
    return spawnOne(side, spawnPoint(side), 'line', side === 'germany' ? 'mp38' : 'mors') || (m.defend ? (m.waveSpawned--, null) : (m.reserve++, null));
  }
  function nest(at) {
    const men = [];
    for (let i = 0; i < 2; i++) {
      const a = spawnOne(m.def, onGround(at.x + i * 1.4 - 0.7, at.z), 'nest', m.def === 'poland' ? (i ? 'wz29' : 'wz28') : (i ? 'kar98k' : 'mg34'));
      if (a) { ctx.ai?.setOrder?.(a, { type: 'defend', position: at, radius: 4 }); men.push(a); }
    }
    return men;
  }
  function strike() { scripted.now('strike', { side: m.side }); }
  function join(at) { m.tickets += 2; spawnOne(m.side, at.clone()); }
  function weaken() {
    if (!m.defend) { m.reserve = Math.max(0, m.reserve - 5); m.timeLeft += 20; return; }
    const w = m.cfg.waves[m.wave], n = Math.min(Math.round(w.size * 0.2), w.size - m.waveSpawned);
    m.waveSpawned += n; m.waveKilled += n;
    if (!m.retake) m.waveKilled += rout(3); // some of those already here lose heart
  }

  // Beaten Germans run back to where they came from and are gone once nobody sees them. Returns how many.
  function rout(most = Infinity) {
    const men = m.units[m.att].filter((a) => a.alive).sort(() => Math.random() - 0.5).slice(0, most);
    men.forEach(sendBack);
    return men.length;
  }
  function sendBack(a) {
    const back = ctx.map?.spawns?.[a.side] || [];
    a.missionRole = 'retreat'; m.fleeing.push({ a, t: 0 }); m.units[a.side] = m.units[a.side].filter((b) => b !== a);
    ctx.ai?.setOrder?.(a, { type: 'retreat', position: back.length ? back[Math.floor(Math.random() * back.length)].clone() : onGround(a.position.x, a.side === m.att ? 85 : -85) });
  }
  function updateFleeing(dt) {
    m.fleeing = m.fleeing.filter((f) => {
      if (!f.a.alive) return false;
      f.t += dt; if ((f.look = (f.look ?? 3) - dt) > 0) return true;
      f.look = 0.5; if (inSight(f.a.position) && f.t < 40) return true;
      ctx.ai?.remove?.(f.a); return false;
    });
  }

  // The player's own few men. They keep near the player, or stay where they were told to. The nearest man replaces a fallen one.
  function updateSquad(dt) {
    const q = m.squad, p = ctx.player, before = q.men.length;
    q.men = q.men.filter((a) => a.alive); if (q.men.length < before) q.wait = Math.max(q.wait, C.SQUAD_WAIT);
    if (ctx.input?.wasPressed?.('squad') && q.men.length) {
      q.hold = !q.hold; q.men.forEach(command);
      say(q.hold ? 'Squad: hold here' : 'Squad: follow me', 'Press T to change it.', 'info');
    }
    if ((q.wait -= dt) > 0 || q.men.length >= C.SQUAD || !p?.alive) return;
    q.wait = 1;
    const near = m.units[m.side].filter((a) => a.alive && a.missionRole === 'line' && a.position.distanceTo(p.position) < 85).sort((a, b) => a.position.distanceTo(p.position) - b.position.distanceTo(p.position));
    for (const a of near.slice(0, q.told ? 1 : C.SQUAD - q.men.length)) { a.missionRole = 'squad'; a.missionOrder = null; q.men.push(a); command(a); }
    if (!q.told && q.men.length) { q.told = true; say('Your squad', `${q.men.length === 1 ? 'One man follows' : `${q.men.length} men follow`} you. Press T to make them hold a place.`, 'info'); }
  }
  function command(a) { ctx.ai?.setOrder?.(a, m.squad.hold ? { type: 'defend', position: ctx.player.position.clone(), radius: 6 } : { type: 'follow', position: ctx.player.position }); }

  function inZone(zone, share) {
    const angle = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * zone.radius * share;
    return onGround(zone.position.x + Math.cos(angle) * r, zone.position.z + Math.sin(angle) * r);
  }

  // Decide where a soldier belongs, and only send an order when that changes.
  function order(actor) {
    if (['nest', 'retreat', 'squad', 'crew'].includes(actor.missionRole)) return; // these stay at their gun
    const last = m.zones.length - 1;
    let type, index;
    if (actor.side === m.att) {
      const holding = m.counter || (m.defend && (m.lull > 0 || m.retake) && m.front > 0);
      type = holding ? 'defend' : 'attack';
      index = holding ? m.front - 1 : Math.min(m.front, last);
    } else {
      const retake = m.front > 0 && (actor.missionRole === 'counter' ? !!m.counter : m.defend && (m.retake || (m.lull > 0 && m.front > m.floor)));
      type = retake ? 'attack' : 'defend';
      index = retake ? m.front - 1 : Math.min(m.front, last);
    }
    const part = type === 'attack' ? partOf(actor, index) : null, key = `${type}:${index}:${part?.kind}`;
    if (actor.missionOrder === key) return;
    actor.missionOrder = key;
    if (part?.kind === 'fire') return ctx.ai?.setOrder?.(actor, { type: 'defend', support: true, position: part.at, radius: 5 });
    ctx.ai?.setOrder?.(actor, { type, position: inZone(m.zones[index], type === 'attack' ? 0.6 : 0.95), via: part?.kind === 'flank' ? part.at : undefined });
  }

  // An attack has parts: machine gunners fire from a distance for a while, some men go round one side, the rest go straight in.
  function partOf(actor, index) {
    let p = actor.missionPart;
    if (p?.index !== index) {
      const gunner = actor.weaponId === 'mg34' || actor.weaponId === 'wz28', kind = gunner ? 'fire' : Math.random() < C.FLANKERS ? 'flank' : 'storm';
      const at = kind === 'fire' ? fireSpot(actor, m.zones[index]) : kind === 'flank' ? flankSpot(actor, m.zones[index]) : null;
      p = actor.missionPart = { index, kind: at ? kind : 'storm', at, until: m.clock + C.FIRE_SUPPORT };
    }
    if (p.kind === 'fire' && m.clock > p.until) p.kind = 'storm';
    return p;
  }
  const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  // Cover on his own side of the place, with a view of it.
  function fireSpot(actor, zone) {
    const { THREE } = ctx, back = actor.side === m.att ? 1 : -1, from = new THREE.Vector3(), to = new THREE.Vector3();
    const spots = (ctx.map?.coverPoints || []).filter((c) => { const d = flat(c, zone.position); return d > zone.radius + 8 && d < 44 && (c.z - zone.position.z) * back > 8; })
      .sort((a, b) => flat(a, actor.position) - flat(b, actor.position)).slice(0, 10);
    const at = spots.find((c) => {
      from.copy(onGround(c.x, c.z)); from.y += 1.6; to.copy(zone.position).setY(onGround(zone.position.x, zone.position.z).y + 1.3).sub(from);
      const d = to.length(), hit = ctx.map.raycast?.(from, to.divideScalar(d), d); return !hit || hit.distance > d - 5;
    });
    return at ? onGround(at.x, at.z) : null;
  }
  // Beside the place. Everybody in the same attack uses the same side. Left and right as in spawnPoint().
  function flankSpot(actor, zone) {
    const key = `${actor.side}:${m.wave}:${zone.id}`, told = actor.side === m.att && m.defend && m.waves[m.wave]?.flank;
    const s = told ? (told === 'left' ? 1 : -1) : (m.sides[key] ||= Math.random() < 0.5 ? 1 : -1), edge = (ctx.map?.bounds?.max ?? 99) - 6;
    const want = { x: Math.max(-edge, Math.min(edge, zone.position.x + s * (zone.radius + 15))), z: zone.position.z + (actor.side === m.att ? 6 : -6) };
    if (flat(actor.position, zone.position) < flat(want, zone.position) + 6) return null; // he is there already
    let best = null, gap = 13; for (const c of ctx.map?.coverPoints || []) { const d = flat(c, want); if (d < gap) { gap = d; best = c; } }
    return best && onGround(best.x, best.z);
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
    const behind = m.defend && m.front <= m.floor ? null : m.zones[m.front - 1]; // ground given up on orders is not fought over
    // While the counterattack runs, or the Poles are the ones attacking, the next zone is closed.
    if (target && !m.counter && !m.retake && contest(target, m.att, dt)) return taken(target);
    // Whoever already stands in the place when a Polish attack begins still has to meet the Germans there.
    if (behind && !(m.retake && m.clock < m.retakeFrom) && contest(behind, m.def, dt)) return retaken(behind);
  }

  function taken(zone) {
    m.front++;
    m.zones.forEach((z) => { z.progress = 0; });
    if (m.front === m.zones.length && m.defend) {
      const o = find('last-held'); o.failed = true; emitObjective(o); return end(false, 'railwayLost');
    }
    phase('lost', zone);
    if (m.defend) {
      say(`Lost: ${zone.name}`, `Fall back to: ${m.zones[m.front].name}.`, 'bad');
    } else {
      const first = !zone.relieved; zone.relieved = true; // fresh men and time come once for each place
      complete(find(`take-${zone.id}`));
      if (first) { m.timeLeft = Math.min(m.timeLeft, 90) + m.cfg.time; m.tickets += m.cfg.relief; }
      m.reserve = m.cfg.reserve;
      orders.expire();
      const hold = find(`hold-${zone.id}`);
      if (hold && !hold.done) startCounter(zone);
      else if (m.front === m.zones.length) return end(true, 'captured');
      else { say(`Taken: ${zone.name}`, `Next: ${m.zones[m.front].name}.${first ? ' More men have come up.' : ''}`, 'good'); secured(); }
    }
    refreshActive();
    reorder();
  }

  function retaken(zone) {
    m.front--;
    m.zones.forEach((z) => { z.progress = 0; });
    phase('retaken', zone);
    if (m.defend) {
      say(`Retaken: ${zone.name}`, m.retake && m.front > m.floor ? `Keep going. Next: ${m.zones[m.front - 1].name}.` : `The forward line is back in ${nation(m.def)} hands.`, 'good');
      if (m.retake && m.front <= m.floor) return endWave();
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
    reinforce(m.def, Math.min(m.cfg.allies, m.tickets), dt);
    const place = m.zones[Math.min(m.front, m.zones.length - 1)].position;

    if (m.lull > 0) {
      m.lull -= dt;
      m.timeLeft = Math.max(0, m.lull);
      if (m.nextOrder > 0 && (m.nextOrder -= dt) <= 0) orders.give('supply', place);
      if (m.lull <= 0) startWave();
      return;
    }
    const w = m.cfg.waves[m.wave];
    if ((m.nextOrder -= dt) <= 0 && !orders.has('phone') && !orders.has('wounded') && !orders.has('officer')) { m.nextOrder = 45; orders.pick(m.retake ? ['phone', 'wounded'] : ['officer', 'phone', 'wounded'], place); }
    if (reinforce(m.att, w.alive, dt, w.size - m.waveSpawned)) m.waveSpawned++;
    if (m.retake) { // over when the place is Polish again, see retaken()
      setProgress(m.objectives[m.wave], m.zones[m.front - 1]?.progress || 0);
      return;
    }
    m.timeLeft = Math.max(0, m.timeLeft - dt);
    setProgress(m.objectives[m.wave], m.waveKilled / w.size);
    const beaten = m.waveSpawned >= w.size && alive(m.att) <= C.STRAGGLERS;
    if (beaten || m.timeLeft <= 0) endWave();
  }

  function startWave() {
    m.wave++;
    m.waveSpawned = 0;
    m.waveKilled = 0;
    m.lull = 0;
    if (!m.waves[m.wave].retake) m.waveSpawned = m.waveKilled = Math.min(m.truckLoss, Math.max(0, m.cfg.waves[m.wave].size - 3));
    m.truckLoss = 0;
    m.nextOrder = 14;
    const w = m.waves[m.wave], side = w.flank ? ` They are coming round on the ${w.flank}.` : '';
    m.retake = !!w.retake && m.front > 0;
    if (m.retake) { // the Poles attack: the Germans hold the place in front, with the rest of the attack as their reserve
      m.floor = Math.max(0, m.front - (w.retake || 1)); m.retakeFrom = m.clock + C.RETAKE_FROM;
      const men = Math.min(m.cfg.waves[m.wave].alive, C.MAX_SOLDIERS - alive(m.att) - alive(m.def));
      garrison(m.att, m.zones[m.front - 1], Math.max(0, men)); m.waveSpawned = Math.max(0, men);
    }
    m.timeLeft = m.retake ? Infinity : m.cfg.waves[m.wave].time;
    say(w.clock ? `${w.clock}. ${w.title}` : w.title, w.text + side, m.retake ? 'info' : 'warning');
    phase(m.retake ? 'counterattack' : 'wave');
    refreshActive();
    reorder();
  }

  function endWave() {
    const won = m.retake;
    complete(m.objectives[m.wave]);
    orders.expire();
    m.retake = false;
    if (!m.endless && m.wave === m.waves.length - 1) {
      complete(find('last-held'));
      return end(true, 'defended');
    }
    const n = m.wave + 1, relief = typeof m.cfg.relief === 'function' ? m.cfg.relief(m.wave) : m.cfg.relief;
    if (m.endless) { m.cfg.allies = C.ENDLESS.allies(n); plan(n); m.objectives.splice(n, 0, goalOf(m.waves[n], n)); emitObjective(m.objectives[n]); }
    const next = m.waves[n], moved = setLine(n);
    if (!moved && m.front <= m.floor) rout(); // whoever is left gives up, unless they still hold ground here
    m.tickets += relief;
    m.lull = (next.lull || C.LULL) + (moved ? 8 : 0);
    m.timeLeft = m.lull;
    m.nextOrder = 5;
    checkpoint(n, small(next.title));
    const men = relief ? `${relief} more ${relief === 1 ? 'man has' : 'men have'} come up.` : 'There is nobody left to send.';
    say(won ? 'The counterattack has worked' : 'The attack has been repelled', moved ? `${next.fallback || 'The line is being pulled back.'} Fall back to: ${m.fallback.name}. ${men}`
      : m.front > m.floor ? `Retake ${m.zones[m.front - 1].name} before the next attack. ${men}` : `Reload and get back into cover. ${men}`, moved ? 'warning' : 'good');
    phase('repelled');
    prelude(next.before);
    refreshActive();
    reorder();
  }

  // ---------- invade mission ----------

  // A place is firmly in German hands: a checkpoint, and ammunition for the next one.
  function secured() {
    checkpoint(m.front, m.zones[m.front].name);
    orders.give('supply', m.zones[m.front - 1].position);
    m.nextOrder = 14;
    prelude(m.battle.advance?.[m.front]);
  }

  function startCounter(zone) {
    const again = zone.countered, time = (m.cfg.hold || C.COUNTER_TIME) * (again ? 0.6 : m.front === m.zones.length ? 0.75 : 1); zone.countered = true; // shorter and weaker when the place had to be taken twice
    m.counter = { zone, time, left: time, toSpawn: Math.min(again ? Math.ceil(m.cfg.counter / 2) : m.cfg.counter, m.reserve), timer: 0 };
    say(`${nation(m.def)} counterattack`, m.front === m.zones.length ? `Their last one. Hold ${zone.name}.` : `Hold ${zone.name}. More men have come up.`, 'warning');
    phase('counterattack', zone);
  }

  function updateInvade(dt) {
    reinforce(m.att, Math.min(m.cfg.allies, m.tickets), dt);
    // Against the last place everybody comes, so there are fewer of them at a time.
    if (reinforce(m.def, m.cfg.enemies - (m.front === m.zones.length ? 3 : 0), dt, m.reserve)) m.reserve--;

    const c = m.counter;
    if (c) {
      c.timer -= dt;
      if (c.toSpawn > 0 && m.reserve > 0 && c.timer <= 0) {
        c.timer = 0.6;
        if (spawnOne(m.def, undefined, 'counter')) { c.toSpawn--; m.reserve--; }
      }
      c.left -= dt;
      const hold = find(`hold-${c.zone.id}`);
      setProgress(hold, 1 - c.left / c.time);
      // The village is only secure once nobody is still contesting it.
      if (c.left <= 0 && !c.zone.contested && !c.zone.progress) {
        m.counter = null;
        complete(hold);
        phase('stopped', c.zone);
        if (m.front === m.zones.length) return end(true, 'captured');
        say('The counterattack has been stopped', `Next: ${m.zones[m.front].name}.`, 'good');
        secured();
        refreshActive();
        reorder();
      }
    } else {
      m.timeLeft = Math.max(0, m.timeLeft - dt); // the clock stops during the counterattack
      const target = m.zones[m.front];
      if (target && (m.nextOrder -= dt) <= 0 && !orders.has('phone') && !orders.has('wounded') && !orders.has('officer') && !orders.has('nest')) { m.nextOrder = 45; orders.pick(['nest', 'officer', 'phone', 'wounded'], (Math.random() < 0.5 && m.zones[m.front - 1] || target).position); }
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
    if (side !== m.side) { if (m.defend && !['retreat', 'crew'].includes(actor.missionRole)) m.waveKilled++; return; } // those who ran are already counted
    m.tickets = Math.max(0, m.tickets - 1);
    if (m.tickets === 10) { say('Reserves are low', 'Ten reinforcements left.', 'warning'); phase('reserves'); }
    if (m.tickets === 0) end(false, `${m.side}Spent`);
  }

  ctx.events.on('actor:killed', onKilled);

  // ---------- module ----------

  return {
    start,
    // Before anyone is placed: who attacks from +Z in this battle, and which side is played (some battles have only one).
    prepare(id, side) { const b = battleOf(id); ctx.attacker = b.attacker || 'germany'; return b.sides[side] ? side : Object.keys(b.sides)[0]; },

    update(dt) {
      if (!m || m.ended || ctx.state !== 'playing') return;
      m.clock += dt;
      scripted.update(dt, m.zones[Math.min(m.front, m.zones.length - 1)]);
      updateFront(dt);
      if (m.ended) return;
      transport(dt);
      orders.update(dt);
      if (m.defend) updateDefend(dt); else updateInvade(dt);
      if (m.ended) return;
      if (m.fleeing.length) updateFleeing(dt);
      updateSquad(dt);
      if ((m.orderTimer -= dt) <= 0) {
        m.orderTimer = 2;
        for (const s of ['poland', 'germany']) m.units[s] = m.units[s].filter((a) => a.alive);
        reorder();
      }
    },

    reset() { m = null; scripted.stop(); orders.clear(); },
    settle() { scripted.stop(); orders.clear(); }, // the battle is over: no planes left hanging in the air

    // attacker: who comes from +Z. holdout: whether "Hold out" can be played. at: [latitude, longitude]. whatIf: a battle that never happened.
    battles: Object.values(BATTLES).map(({ id, name, place, date, sides, attacker = 'germany', whatIf = false, defend }) => ({ id, name, place, date, sides, attacker, whatIf, holdout: !!defend, ...PLACES[id] })),
    chapters: CHAPTERS,
    storyFor,
    // Length of the next battle: 'battle', or 'holdout' for attacks without end (only as Poland).
    get mode() { return mode; },
    setMode(id) { mode = id === 'holdout' ? 'holdout' : 'battle'; },
    record: (id, difficulty) => { const r = save.record(id, difficulty); return r && { ...r, text: `${clock(r.seconds)}, ${attacks(r.attacks)}` }; },
    // A battle that was left or lost half-way: { label }, or null. resume() makes the next game:start begin there.
    saved: (id, side, difficulty) => save.step(id, side, difficulty),
    won: (id, side) => save.won(id, side),
    resume(id, side, difficulty) { mode = 'battle'; again = save.step(id, side, difficulty); return !!again; },

    briefingsFor: (id) => battleOf(id).briefings,
    get briefings() { return battleOf(ctx.battle).briefings; },
    get history() { return battleOf(ctx.battle).history; },
    get foe() { return battleOf(ctx.battle).foe || null; },

    get current() {
      if (!m) return null;
      return {
        title: m.battle.briefings[m.side].title,
        objectives: orders.list.length ? [...m.objectives, ...orders.list] : m.objectives,
        timeLeft: m.timeLeft,
        tickets: m.tickets,
        zones: m.zones,
        phase: m.counter ? 'counterattack' : m.retake ? 'retake' : m.defend && m.lull > 0 ? 'lull' : 'fighting',
        wave: m.defend ? { number: Math.max(0, m.wave + 1), total: m.endless ? null : m.waves.length } : null,
      };
    },
  };
}
