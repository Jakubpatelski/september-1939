import { LINES, CIVILIANS, CURSES } from './lines.js';
import { VOICES } from './voices.js';

// Soldiers shouting in Polish and German about what is really happening around them.
// Everything asks through ask(); one man speaks at a time, and only a warning may cut in.
const LANG = { poland: 'pl', germany: 'de' }, other = (side) => (side === 'poland' ? 'germany' : 'poland');
const CHATTER = 1, NEWS = 2, DANGER = 3;
const GAP = 3.6, SAME_MAN = 12;
const SWEARING = 0.6; // how often a soldier swears where a swear word fits: 0 never, 1 always
// Metres at which words still come through the shooting.
const reach = (rank, own) => (rank === NEWS ? 40 : own ? 32 : 26);
// Seconds before the same side may shout about the same thing again.
const AGAIN = { contact: 28, cover: 28, pinned: 45, grenade: 11, throwing: 30, reload: 35, wounded: 24, mandown: 24, kill: 14, advance: 20, hold: 25, taunt: 13 };

export function createShouts(ctx, audio) {
  const last = new Map(), spoke = new WeakMap(), men = new WeakMap(), memory = new WeakMap(), contested = new Map();
  let warned = new WeakSet(), queue = [], now = 0, current = null, freeAt = 0, look = 0, takes = null;

  // The recordings are optional: until they are decoded, or if they cannot be, the subtitles still show.
  audio.decode?.({ pl: VOICES.pl, de: VOICES.de }).then((sound) => {
    const cut = new Map();
    for (const [key, [start, seconds]] of Object.entries(VOICES.takes)) cut.set(key, sound[key.split('_')[1]](start, seconds));
    takes = cut;
  }).catch((err) => console.warn('[fx] voices are off:', err));

  const actors = () => ctx.ai?.actors || [];
  const canSpeak = (a) => a?.alive && a.isAI && a.position && LANG[a.side];
  const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  function nearest(side, to, reach, except) {
    let best = null, d = reach;
    for (const a of actors()) if (a !== except && a.side === side && canSpeak(a)) { const k = flat(a.position, to); if (k < d) { d = k; best = a; } }
    return best;
  }

  // Not every voice says every line clearly, so some takes are missing: then another man's is used.
  const takeOf = (line, voices, first) => { for (let i = 0; i < voices.length; i++) { const t = `${line}_${voices[(first + i) % voices.length]}`; if (VOICES.takes[t]) return t; } return ''; };

  // The fitting swear line this side has not used for the longest time, or null to say something clean.
  function curse(id, side) {
    if (!CURSES[id] || (LINES[id] && Math.random() > SWEARING)) return null;
    const lang = LANG[side], age = ([line, n]) => last.get(`curse-${line}-${n}${side}`) ?? -99 - Math.random();
    const [line, n] = CURSES[id].map((c) => c[lang]).sort((a, b) => age(a) - age(b))[0];
    last.set(`curse-${line}-${n}${side}`, now);
    return { line: `${line}_${lang}_${n}`, words: LINES[line][lang][n] };
  }
  const isCurse = (id, lang, n) => !!CURSES[id]?.some((c) => c[lang][0] === id && c[lang][1] === n);

  // who: a soldier, or a side, meaning whoever of that side is closest to the player when it is time to speak.
  function ask(id, who, { rank = CHATTER, chance = 1, delay = 0, patience = rank === NEWS ? 5 : 0.7 } = {}) {
    const side = who?.side || who;
    if (!who || ctx.state !== 'playing' || !(LINES[id] || CURSES[id]) || !LANG[side] || (side === 'germany' && ctx.missions?.foe?.silent) || Math.random() > chance) return;
    if (now < (last.get(id + side) ?? -99) + (AGAIN[id] ?? 4) || queue.some((q) => q.id === id && q.side === side)) return;
    queue.push({ id, side, man: who.side ? who : null, rank, from: now + delay, until: now + delay + patience });
  }

  function speak(q) {
    const man = q.man || nearest(q.side, audio.listener, 40);
    if (!canSpeak(man)) return !!q.man; // a side may still have somebody arrive in time
    const distance = audio.listener.distanceTo(man.position);
    if (distance > reach(q.rank, q.side === ctx.side)) return true;
    if (q.rank < DANGER && now < (spoke.get(man) ?? -99) + SAME_MAN) return !!q.man;
    const lang = LANG[q.side], key = `${q.id}_${lang}`;
    let said = curse(q.id, q.side);
    if (!said) {
      const clean = LINES[q.id][lang].map((words, n) => ({ line: `${key}_${n}`, words, n })).filter(({ n }) => !isCurse(q.id, lang, n));
      const n = (last.get(key) ?? Math.floor(Math.random() * clean.length)) + 1;
      last.set(key, n);
      said = clean[n % clean.length];
    }
    if (!men.has(man)) men.set(man, { voice: Math.floor(Math.random() * 3), rate: 0.95 + Math.random() * 0.1 });
    const { voice, rate } = men.get(man), take = takeOf(said.line, [0, 1, 2], voice);
    const [original, english] = said.words, seconds = (VOICES.takes[take]?.[1] ?? 1.4) / rate;
    if (current && now < current.until) current.sound?.stop(0.06);
    const position = man.position.clone().setY(man.position.y + (man.prone ? 0.4 : man.crouching ? 1.1 : 1.65));
    const buffer = takes?.get(take);
    current = { man, rank: q.rank, until: now + seconds, sound: buffer ? audio.shout(buffer, position, { rate }) : null };
    freeAt = now + seconds + GAP;
    spoke.set(man, now); last.set(q.id + q.side, now);
    ctx.events.emit('voice:line', { id: q.id, side: q.side, english, original, seconds, distance, position });
    return true;
  }

  // One named line at a place, for the scenes after a battle, whatever the game state. No queue: the caller decides who talks when.
  // voice 0 to 2 is the man, index the line in lines.js. Returns { seconds, original, english }, or null if there is no such line.
  function say(id, side, position, { voice = 0, index = 0 } = {}) {
    const lang = LANG[side], words = LINES[id]?.[lang]?.[index];
    if (!words) return null;
    const take = takeOf(`${id}_${lang}_${index}`, [0, 1, 2], voice), buffer = takes?.get(take), [original, english] = words;
    const seconds = VOICES.takes[take]?.[1] ?? 1.4, mouth = position.clone();
    if (buffer) audio.shout(buffer, mouth, { rate: 1 });
    ctx.events.emit('voice:line', { id, side, english, original, seconds, distance: audio.listener.distanceTo(mouth), position: mouth });
    return { seconds, original, english };
  }

  function pump() {
    queue = queue.filter((q) => now <= q.until);
    const due = queue.filter((q) => now >= q.from).sort((a, b) => b.rank - a.rank || a.from - b.from);
    for (const q of due) {
      const talking = current && now < current.until;
      if (q.rank === DANGER ? talking && current.rank === DANGER : talking || (now < freeAt && !(q.rank === NEWS && now > freeAt - GAP + 0.6))) continue;
      if (speak(q)) { queue.splice(queue.indexOf(q), 1); return; }
    }
  }

  // The soldiers' own state says what they are doing; only changes are worth a shout.
  function watch() {
    for (const a of actors()) {
      if (!canSpeak(a)) continue;
      const was = memory.get(a) || {}, sees = !!a.target?.visible, throwing = a.throwLeft > 0, hard = a.suppression || 0;
      if (sees && !was.sees) ask('contact', a, { chance: 0.6, delay: 0.2 });
      if (throwing && !was.throwing) ask('throwing', a, { rank: NEWS, chance: 0.8, patience: 0.6 });
      if (hard > 0.7 && was.hard <= 0.7) ask('pinned', a, { chance: 0.6 });
      else if (hard > 0.3 && was.hard <= 0.3) ask('cover', a, { chance: 0.5 });
      if (a.state === 'rush' && was.state !== 'rush') ask('advance', a, { chance: 0.4 });
      if (sees) ask('taunt', a, { chance: 0.05 });
      memory.set(a, { sees, throwing, hard, state: a.state });
    }
    for (const g of ctx.weapons?.liveGrenades || []) {
      if (warned.has(g) || !g.position) continue;
      const near = (g.radius ?? 7) + 3, side = g.shooter?.side ? other(g.shooter.side) : ctx.side;
      let man = nearest(side, g.position, near);
      // Nobody in danger but the player: the nearest friend calls out.
      if (!man && side === ctx.side && ctx.player?.alive && flat(ctx.player.position, g.position) < near) man = nearest(side, ctx.player.position, 25);
      if (man) { warned.add(g); ask('grenade', man, { rank: DANGER }); }
    }
    for (const z of ctx.missions?.current?.zones || []) {
      if (z.contested && !contested.get(z.id)) ask('hold', z.owner, { rank: NEWS, chance: 0.8, patience: 3 });
      contested.set(z.id, z.contested);
    }
  }

  const on = (name, fn) => ctx.events.on(name, (d) => { if (ctx.state === 'playing') fn(d || {}); });
  on('weapon:reload', ({ shooter, stage }) => { if (shooter?.target && (!stage || stage === 'start')) ask('reload', shooter, { chance: 0.35, delay: 0.2 }); });
  on('actor:damaged', ({ actor }) => { if (actor?.isAI) ask('wounded', actor, { rank: NEWS, chance: 0.5, delay: 0.15, patience: 0.6 }); });
  on('actor:killed', ({ actor, by }) => {
    if (!actor?.position) return;
    if (current?.man === actor && now < current.until) current.sound?.stop(0.05);
    const mine = actor === ctx.player;
    ask('mandown', nearest(actor.side, actor.position, mine ? 25 : 16, actor), { rank: mine ? NEWS : CHATTER, chance: mine ? 1 : 0.5, delay: 0.6, patience: 1.5 });
    if (by?.isAI && by.side !== actor.side && actor.side !== 'civilian') ask('kill', by, { chance: 0.6, delay: 0.4 });
  });

  // News for both sides: the player's own men first, the enemy a moment later if they are in earshot.
  const both = (id, first = ctx.side) => { ask(id, first, { rank: NEWS, delay: 0.5, patience: 9 }); ask(id, other(first), { rank: NEWS, delay: 3.5 }); };
  // The lines were written for a Polish defence. Where Poland attacks, a place that falls has been won back, and the counterattacks are German.
  const TURNED = { lost: 'retaken', retaken: 'lost' };
  on('mission:phase', ({ kind }) => {
    if (ctx.attacker === 'poland') {
      if (kind === 'counterattack') { queue = queue.filter((q) => q.id !== 'retaken'); ask('hold', 'poland', { rank: NEWS, delay: 0.5, patience: 9 }); return ask('wave', 'germany', { rank: NEWS, delay: 3.5 }); }
      if (kind === 'stopped') return ask('repelled', 'poland', { rank: NEWS, delay: 0.5 });
      kind = TURNED[kind] || kind;
    }
    if (kind === 'reserves') ask('reserves', ctx.side, { rank: NEWS, delay: 1 });
    else if (kind === 'stopped') ask('lost', 'germany', { rank: NEWS, delay: 0.5 });
    else if (kind === 'counterattack') { queue = queue.filter((q) => q.id !== 'lost'); both('counterattack'); } // follows 'lost' in the same moment
    else both(kind);
  });
  on('scene:start', ({ kind }) => both(kind));

  // Frightened people in Warsaw. The map decides who and when; here they only keep from talking over anyone.
  const URGENT = new Set(['scream', 'plane', 'death']);
  let folkAt = 0;
  on('civilian:voice', ({ kind, voice, position, object3D }) => {
    const at = position || object3D?.position, choices = CIVILIANS[kind];
    if (!choices || !at || now < folkAt || (current && now < current.until && !URGENT.has(kind))) return;
    const distance = audio.listener.distanceTo(at);
    if (distance > (kind === 'hide' ? 14 : 32)) return;
    const who = object3D || at, key = `civ-${kind}`, n = (last.get(key) ?? Math.floor(Math.random() * choices.length)) + 1;
    last.set(key, n);
    if (!men.has(who)) men.set(who, { voice: Math.floor(Math.random() * 2), rate: 0.95 + Math.random() * 0.1 });
    const { rate } = men.get(who), take = takeOf(`${key}_pl_${n % choices.length}`, voice === 'man' ? [2, 3] : [0, 1], men.get(who).voice);
    const [original, english] = choices[n % choices.length], seconds = (VOICES.takes[take]?.[1] ?? 1.4) / rate, buffer = takes?.get(take);
    const mouth = at.clone().setY(at.y + (kind === 'hide' ? 0.9 : 1.5));
    if (buffer) audio.shout(buffer, mouth, { rate, gain: kind === 'hide' ? 0.35 : 0.85 });
    folkAt = now + seconds + 2.5;
    if (!URGENT.has(kind)) freeAt = Math.max(freeAt, now + seconds + 0.5);
    ctx.events.emit('voice:line', { id: key, side: 'civilian', speaker: 'Civilian', english, original, seconds, distance, position: mouth });
  });

  function hush() { queue = []; if (current && now < current.until) current.sound?.stop(0.1); current = null; freeAt = 0; }
  for (const name of ['game:pause', 'game:end', 'game:quit']) ctx.events.on(name, hush);

  return {
    ask, say,
    get ready() { return !!takes; },
    update(dt) {
      now += dt;
      if (ctx.state !== 'playing') return;
      if ((look -= dt) <= 0) { look = 0.15; watch(); }
      if (queue.length) pump();
    },
    reset() { hush(); last.clear(); contested.clear(); warned = new WeakSet(); freeAt = now + 1.5; folkAt = 0; },
  };
}
