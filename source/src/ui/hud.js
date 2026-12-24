import { MAP, contourPath } from './staffmap.js';
import { TEXT } from './theme.js';

const NAMES = { kar98k: 'Karabiner 98k', mp38: 'MP 38', mg34: 'MG 34', p08: 'Pistole 08', stielhandgranate: 'Stielhandgranate',
  wz29: 'Karabinek wz. 29', mors: 'Mors wz. 39', wz28: 'Browning wz. 28', vis35: 'Vis wz. 35', wz33: 'Granat wz. 33', melee: 'Rifle butt', tank_gun: 'Tank gun', tank: 'Run over' };
const TIPS = 'ww-tips';
const GRENADES = new Set(['stielhandgranate', 'wz33']);
const GRENADE = 'viewBox="0 0 16 24"><path d="M6 1h7l2 7-2 1-2-5H10v3H6z" fill="currentColor"/><rect x="1.5" y="8" width="12" height="15" rx="5" fill="currentColor"/>';
const SIZE = 190, RANGE = 60; // minimap: css pixels across, metres from centre to edge

export const el = (tag, cls, ...kids) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  e.append(...kids.filter((k) => k != null));
  return e;
};
const text = (node, value) => { value = String(value); if (node.__t !== value) { node.__t = value; node.textContent = value; } };
export const clock = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export function createHud(ctx, art) {
  let time0 = 0; const now = () => time0; // stands still during a pause
  const weaponName = (id) => ctx.weapons?.DEFS?.[id]?.name || NAMES[id] || id;
  const isMe = (a) => !!a && (a === ctx.player || (a.id != null && a.id === ctx.player?.id));
  const isOwn = (a) => a?.side === ctx.side;
  const svg = (html, cls) => { const t = document.createElement('template'); t.innerHTML = `<svg class="${cls || ''}" ${html}</svg>`; return t.content.firstChild; };

  const hurt = el('div', 'ui-hurt');
  const goals = el('div'); goals.style.cssText = 'inset:0';
  const cross = el('div', 'ui-cross', el('i'), el('i'), el('i'), el('i'));
  const hit = svg('viewBox="0 0 44 44"><path d="M6 6l9 9M38 6l-9 9M6 38l9-9M38 38l-9-9"/>', 'ui-hit');
  const froms = Array.from({ length: 4 }, () => {
    const e = el('div', 'ui-from', svg('viewBox="0 0 180 60"><path d="M20 52A170 170 0 0 1 160 52L150 40A190 190 0 0 0 30 40Z" fill="#d8392b" stroke="#0006"/>'));
    e.life = 0; return e;
  });
  const canvas = el('canvas'); canvas.setAttribute('aria-label', 'Minimap');
  const hpText = el('b'), hpFill = el('i'), hpRow = el('div', 'ui-health', hpText, el('div', 'ui-bar', hpFill));
  hpRow.setAttribute('aria-label', 'Health');
  const status = el('div', 'ui-status', canvas, hpRow);
  // Kept as small as it can be: rounds loaded, rounds left, grenades. The gun's name shows for a moment after a change.
  const ammo = el('b'), reserve = el('span'), gun = el('p', 'ui-gun'), bombs = el('b'), bombRow = el('div', 'ui-bombs', svg(GRENADE), bombs);
  const arms = el('div', 'ui-arms', gun, el('div', 'ui-count', ammo, reserve), bombRow);
  let gunUntil = 0, hpUntil = 0, ordersUntil = 0; // what need not be seen all the time fades away
  const watchFill = el('i'), watchText = el('span'), watch = el('div', 'ui-watch', el('div', 'ui-bar', watchFill), watchText); watch.hidden = true;
  const hintText = el('span'), hintFill = el('i'), hintBar = el('div', 'ui-bar', hintFill); hintBar.hidden = true;
  const orders = el('div', 'ui-orders');
  const own = el('span', 'own'), time = el('time'), foe = el('span', 'foe');
  const clockRow = el('div', 'ui-clock', own, time, foe);
  const feed = el('div', 'ui-feed'), note = el('div', 'ui-note'), hint = el('div', 'ui-hint', hintText, hintBar);
  note.setAttribute('role', 'status');
  const noteText = el('span'), noteSub = el('small'); note.append(noteText, noteSub);
  const nade = el('div', 'ui-nade', el('b', '', 'Grenade'), el('i'));
  const takePic = el('img'), takeName = el('b'), takeRounds = el('span'), takeKey = el('kbd', '', 'E');
  const take = el('div', 'ui-take', takeKey, el('div', '', takeName, takeRounds), takePic); take.hidden = true;
  const gain = el('div', 'ui-gain'); gain.setAttribute('role', 'status');
  const subs = el('div', 'ui-subs');
  let got = { rounds: 0, grenades: 0, until: 0 }, shownTake = '';
  const deadLine = el('p'), deadWait = el('p'), dead = el('div', 'ui-dead', el('h2', '', TEXT.dead), deadLine, deadWait);
  const root = el('div', 'ui-hud', hurt, goals, cross, hit, ...froms, status, arms, orders, clockRow, feed, note, watch, hint, take, subs, gain, nade, dead);
  root.hidden = true;

  let stats, spread, hitLife, noteUntil, hurtFlash, seen, lastWeapon, deadAt, shownGun, ordersKey, base, baseTries, rows, marks, maxAmmo;
  function reset() {
    stats = { kills: 0, headshots: 0, shots: 0, hits: 0, deaths: 0, seconds: 0 };
    spread = 0; hitLife = 0; noteUntil = 0; hurtFlash = 0; deadAt = 0;
    seen = new Map(); lastWeapon = new Map(); maxAmmo = {};
    shownGun = ordersKey = ''; base = null; baseTries = 0; rows = []; marks = new Map();
    goals.replaceChildren(); orders.replaceChildren(); feed.replaceChildren();
    froms.forEach((f) => { f.life = 0; f.style.opacity = 0; });
    hpUntil = ordersUntil = now() + 6; got.until = 0; gain.style.opacity = 0; take.hidden = true; subs.replaceChildren();
    note.style.opacity = 0; hit.style.opacity = 0; dead.hidden = true; hint.hidden = true;
  }
  reset();

  function announce(message, { sub = '', tone = 'info', seconds = 4 } = {}) {
    text(noteText, message); text(noteSub, sub); note.dataset.tone = tone; note.style.opacity = 1; noteUntil = now() + seconds;
  }
  function strike(kind, head) { hitLife = kind ? 0.34 : 0.2; hit.classList.toggle('kill', !!kind); hit.classList.toggle('head', !!head); }
  // In some battles the German side is another nation: missions.foe = { nation, soldier }.
  const soldierOf = (side) => (side === 'germany' && ctx.missions?.foe?.soldier) || TEXT.speaker[side] || '';
  const nameOf = (a) => isMe(a) ? 'You' : a?.name || (soldierOf(a?.side) || 'Unknown');
  const playing = () => !root.hidden;

  const on = (name, fn) => ctx.events.on(name, (d) => { if (playing()) fn(d || {}); });
  on('weapon:fired', ({ shooter, weaponId }) => {
    lastWeapon.set(shooter, weaponId);
    seen.set(shooter, now());
    if (isMe(shooter)) { spread = Math.min(1, spread + 0.45); if (!GRENADES.has(weaponId)) stats.shots++; }
  });
  on('weapon:melee', () => learnt('melee'));
  on('weapon:hit', ({ shooter, target, killed, explosion, headshot, melee }) => {
    if (!isMe(shooter) || !target || isMe(target) || target.side === 'civilian') return; // no hit mark for hurting a civilian
    if (!explosion && !melee) stats.hits++;
    seen.set(target, now());
    if (killed || hitLife <= 0.2) strike(killed, headshot);
  });
  on('actor:damaged', ({ actor, amount, from, at: blast }) => {
    if (!isMe(actor)) return;
    {
      hurtFlash = Math.min(1, hurtFlash + 0.25 + (amount || 0) / 100);
      const at = blast || from?.position || (from?.isVector3 ? from : null); // for an explosion, where it went off
      if (at) {
        const f = froms.reduce((a, b) => (b.life < a.life ? b : a));
        f.life = 1.4; f.at = at.clone ? at.clone() : { ...at };
      }
    }
  });
  on('actor:killed', ({ actor, by, headshot, weaponId }) => {
    const mine = isMe(by) && !isMe(actor);
    const civilian = actor?.side === 'civilian';
    if (mine && !isOwn(actor) && !civilian) { stats.kills++; if (headshot) stats.headshots++; }
    const weapon = weaponId || lastWeapon.get(by);
    const who = (a) => el('span', isOwn(a) || isMe(a) ? 'own' : a?.side === 'civilian' ? '' : 'foe', nameOf(a));
    const src = ctx.weapons?.DEFS?.[weapon] && by && art.gun(weapon);
    const how = src ? Object.assign(el('img'), { src, alt: weaponName(weapon) }) : el('small', '', by ? (weapon ? weaponName(weapon) : 'killed') : 'died');
    const row = el('p', mine || isMe(actor) ? 'me' : '', ...(by ? [who(by), how, who(actor)] : [who(actor), how]), headshot ? el('small', '', 'Headshot') : null);
    row.until = now() + 6; feed.append(row);
    while (feed.children.length > 5) feed.firstChild.remove();
    if (isMe(actor)) {
      stats.deaths++; deadAt = now(); froms.forEach((f) => { f.life = 0; f.style.opacity = 0; });
      text(deadLine, by && !isMe(by) ? `${nameOf(by)}${weapon ? `, ${weaponName(weapon)}` : ''}` : '');
      dead.hidden = false;
    }
    seen.delete(actor);
  });
  on('weapon:ammo', ({ rounds = 0, grenades = 0 }) => {
    if (now() > got.until) got = { rounds: 0, grenades: 0, until: 0 };
    got.rounds += rounds; got.grenades += grenades;
    const parts = [[got.rounds, 'round'], [got.grenades, 'grenade']].filter(([n]) => n > 0);
    if (!parts.length) return;
    got.until = now() + 1.8;
    gain.replaceChildren(...parts.map(([n, word]) => el('span', '', `+${n} ${word}${n === 1 ? '' : 's'}`)));
    gain.style.bottom = `${root.clientHeight - arms.offsetTop + 8}px`; gain.style.opacity = 1;
  });
  // What nearby soldiers shout, in English. Friends get a square and enemies a diamond, as on the small map; civilians a ring.
  on('voice:line', ({ side, english, seconds = 1.5 }) => {
    if (!english || ctx.settings?.subtitles === false) return;
    const line = el('p', side === 'civilian' ? 'civil' : isOwn({ side }) ? 'own' : 'foe', el('i'), el('b', '', soldierOf(side)), el('span', '', english));
    line.left = seconds + 1; subs.append(line);
    while (subs.children.length > 2) subs.firstChild.remove();
  });
  function drawSubs(dt) {
    if (!subs.firstChild) return;
    if (ctx.settings?.subtitles === false) { subs.replaceChildren(); return; }
    for (const line of [...subs.children]) if ((line.left -= dt) <= 0) line.remove();
    // Stay above core's note about the mouse, and make room for the grenade warning by showing only the newest line.
    const about = document.getElementById('mouse-note'), lift = about?.offsetHeight ? root.clientHeight - about.offsetTop + 8 : 0;
    subs.style.bottom = lift ? `${lift}px` : '';
    subs.classList.toggle('one', !!lift || !nade.hidden);
  }
  on('player:respawn', () => { dead.hidden = true; hurtFlash = 0; });
  on('objective:updated', ({ objective }) => {
    if (objective?.done && !marks.get(`done:${objective.id}`)) {
      marks.set(`done:${objective.id}`, true);
      if (!noteUntil) announce('Objective complete', { sub: objective.text || objective.name || '', tone: 'good' });
    }
  });

  // --- minimap -----------------------------------------------------------
  const scale = SIZE / (RANGE * 2), dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = canvas.height = SIZE * dpr;
  const g = canvas.getContext('2d');
  function buildBase() {
    const edge = ctx.map?.bounds, half = Math.ceil((Math.max(-(edge?.min ?? -99), edge?.max ?? 99) + 11) / 4) * 4, px = 5, step = 4, n = (half * 2) / step + 1;
    const c = document.createElement('canvas'); c.width = c.height = half * 2 * px;
    const d = c.getContext('2d');
    d.fillStyle = MAP.paper; d.fillRect(0, 0, c.width, c.height);
    if (ctx.map?.groundHeight) {
      const h = new Float32Array(n * n); let lo = Infinity, hi = -Infinity;
      for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
        const v = ctx.map.groundHeight(x * step - half, z * step - half) || 0;
        h[z * n + x] = v; lo = Math.min(lo, v); hi = Math.max(hi, v);
      }
      d.strokeStyle = MAP.contour; d.lineWidth = 2; d.globalAlpha = 0.6;
      const gap = Math.max(0.5, (hi - lo) / 14);
      for (let l = lo + gap / 2; l < hi; l += gap) d.stroke(contourPath(h, n, n, l, step * px, step * px));
      d.globalAlpha = 1;
    }
    const { water, roads = [] } = ctx.map?.plan || {};
    const line = (pts, color, wide) => { d.beginPath(); for (const [x, z] of pts) d.lineTo((x + half) * px, (z + half) * px); d.strokeStyle = color; d.lineWidth = wide * px; d.stroke(); };
    d.lineJoin = d.lineCap = 'round';
    if (water?.pts) line(water.pts, MAP.water, water.w * 2);
    for (const r of roads) if (r.pts) line(r.pts, MAP.road, r.w * 2);
    // Buildings solid, lower cover as a light tone.
    for (const b of ctx.map?.colliders || []) {
      const w = b.max.x - b.min.x, l = b.max.z - b.min.z, tall = b.max.y - b.min.y;
      if (b.added || w > 90 || l > 90 || tall < 0.5) continue;
      d.fillStyle = tall > 2.2 ? MAP.ink : 'rgba(31,38,34,.45)';
      d.fillRect((b.min.x + half) * px, (b.min.z + half) * px, Math.max(4, w * px), Math.max(4, l * px));
    }
    return { c, half };
  }
  function drawMinimap() {
    const p = ctx.player?.position; if (!p) return;
    const count = ctx.map?.colliders?.length || 0;
    const spots = ctx.map?.colliders;
    // Trucks and tanks that stop are obstacles too, but not worth drawing the whole map again.
    if (base && base.spots === spots && count !== base.count && spots.filter((b) => !b.added).length === base.fixed) base.count = count;
    if (!base || base.map !== ctx.map || base.spots !== spots || (count !== base.count && baseTries < 6)) {
      base = Object.assign(buildBase(), { map: ctx.map, spots, count, fixed: spots?.filter((b) => !b.added).length || 0 }); baseTries++;
    }
    const yaw = heading(), t = now(), mid = SIZE / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#b9c0b0'; g.fillRect(0, 0, SIZE, SIZE);
    g.save(); g.translate(mid, mid); g.rotate(-yaw); g.scale(scale, scale);
    g.drawImage(base.c, -base.half - p.x, -base.half - p.z, base.half * 2, base.half * 2);
    g.restore();
    const cos = Math.cos(-yaw), sin = Math.sin(-yaw);
    const place = (q, pad) => {
      const dx = (q.x - p.x) * scale, dz = (q.z - p.z) * scale;
      let x = dx * cos - dz * sin, y = dx * sin + dz * cos;
      const over = Math.max(Math.abs(x), Math.abs(y)) / (mid - pad);
      if (over > 1) { x /= over; y /= over; }
      return [mid + x, mid + y, over > 1];
    };
    for (const z of ctx.missions?.current?.zones || []) {
      const [x, y, off] = place(z.position, 0);
      if (off) continue;
      g.fillStyle = z.owner === ctx.side ? MAP.own : MAP.enemy; g.globalAlpha = 0.2;
      g.beginPath(); g.arc(x, y, (z.radius || 6) * scale, 0, 7); g.fill(); g.globalAlpha = 1;
    }
    for (const o of liveGoals()) {
      const [x, y] = place(o.position, 9);
      g.lineWidth = 3; g.strokeStyle = MAP.own; g.beginPath(); g.arc(x, y, 6, 0, 7); g.stroke();
    }
    for (const a of ctx.ai?.actors || []) {
      if (!a.alive || isMe(a)) continue;
      const friend = isOwn(a), age = t - (seen.get(a) ?? -99);
      if (!friend && age > 2.5) continue;
      const [x, y, off] = place(a.position, 4);
      if (off) continue;
      g.globalAlpha = friend ? 1 : Math.min(1, (2.5 - age) * 1.5);
      g.fillStyle = friend ? MAP.own : MAP.enemy;
      // Friends are squares and enemies are diamonds, so colour is not the only cue.
      g.save(); g.translate(x, y); if (!friend) g.rotate(Math.PI / 4); g.fillRect(-3.5, -3.5, 7, 7); if (a.missionRole === 'squad') { g.strokeStyle = MAP.ink; g.lineWidth = 1.5; g.strokeRect(-4.5, -4.5, 9, 9); } g.restore();
      g.globalAlpha = 1;
    }
    g.fillStyle = MAP.ink; g.strokeStyle = MAP.paper; g.lineWidth = 2;
    g.beginPath(); g.moveTo(mid, mid - 9); g.lineTo(mid + 6.5, mid + 7); g.lineTo(mid, mid + 3); g.lineTo(mid - 6.5, mid + 7); g.closePath(); g.stroke(); g.fill();
    const [ex, ez] = ctx.map?.north || [0, -1]; // where north lies on this battlefield, as [x, z]
    const [nx, ny] = place({ x: p.x + ex * 1e4, z: p.z + ez * 1e4 }, 11);
    g.font = '600 15px "Sofia Semi", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 4; g.strokeText('N', nx, ny); g.fillText('N', nx, ny);
  }

  // Compass heading, clockwise from -Z (north).
  let dir;
  function heading() {
    if (!ctx.camera) return 0;
    dir ||= new ctx.THREE.Vector3(); ctx.camera.getWorldDirection(dir);
    return Math.atan2(dir.x, -dir.z);
  }
  const zoneAt = (p) => (ctx.missions?.current?.zones || []).find((z) => Math.hypot(z.position.x - p.x, z.position.z - p.z) < 1);
  function liveGoals() {
    const list = ctx.missions?.current?.objectives, places = ctx.map?.objectives || [];
    if (!list?.length) return places;
    const out = [], led = list.some((o) => !o.optional && o.id !== 'last-held' && o.active && !o.done && o.position);
    for (const o of list) {
      if (o.done || o.failed || o.active === false) continue;
      if (led && o.id === 'last-held') continue; // one main marker at a time: where the fight is
      const spot = o.position ? o : places.find((q) => q.id === (o.placeId ?? o.id));
      if (spot?.position) out.push({ id: o.id, name: o.optional ? o.name || '' : zoneAt(spot.position)?.name || spot.name || o.name || '', position: spot.position, optional: o.optional });
    }
    return out;
  }
  let v3;
  function drawGoals() {
    if (!ctx.camera) return;
    v3 ||= new ctx.THREE.Vector3();
    ctx.camera.updateWorldMatrix(true, false);
    const W = root.clientWidth, H = root.clientHeight, live = new Set();
    for (const o of liveGoals()) {
      let m = marks.get(o.id);
      if (!m) { m = el('div', 'ui-goal', el('i'), el('span')); marks.set(o.id, m); goals.append(m); }
      live.add(m);
      v3.set(o.position.x, (o.position.y || 0) + 3, o.position.z).applyMatrix4(ctx.camera.matrixWorldInverse);
      const behind = v3.z > 0;
      v3.applyMatrix4(ctx.camera.projectionMatrix);
      let x = behind ? -v3.x : v3.x, y = behind ? -1 : v3.y;
      if (behind) x = x < 0 ? -1 : 1;
      x = Math.max(105, Math.min(W - 105, (x * 0.5 + 0.5) * W));
      const small = W <= 1100 || H <= 600;
      y = Math.max(small ? 178 : 90, Math.min(H - (small ? 170 : 270), (0.5 - y * 0.5) * H));
      m.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      const near = Math.hypot(x - W / 2, y - H / 2) < 90;
      m.style.opacity = ctx.weapons?.playerState?.scoped ? 0 : ctx.weapons?.playerState?.aiming && near ? 0.25 : near ? 0.6 : 1;
      const p = ctx.player?.position;
      // While a place changes hands, its marker says so and shows how far it has gone.
      const zone = o.optional ? null : zoneAt(o.position), done = zone?.progress || 0, shown = done > (m.busy ? 0.02 : 0.1);
      m.busy = shown; const mine = shown && zone.owner === ctx.side, away = p ? Math.hypot(o.position.x - p.x, o.position.z - p.z) : 0;
      m.classList.toggle('losing', mine); m.classList.toggle('side', !!o.optional);
      m.firstChild.style.setProperty('--part', `${Math.round(done * 100)}%`); m.firstChild.classList.toggle('part', shown);
      const word = mine ? TEXT.goal.losing : shown ? TEXT.goal.taking : zone && zone.owner === ctx.side && away < (zone.radius || 0) ? TEXT.goal.here : '';
      text(m.lastChild, `${o.name}${word ? `: ${word}` : p ? ` ${Math.round(away)} m` : ''}`.trim());
    }
    for (const m of goals.children) m.hidden = !live.has(m);
  }

  function drawTake({ key = 'E', id, name, rounds }) {
    const k = `${key}|${id}|${rounds}`;
    if (k === shownTake) return;
    shownTake = k;
    text(takeKey, key); text(takeName, `${TEXT.take} ${name || weaponName(id)}`);
    text(takeRounds, rounds == null ? '' : rounds > 0 ? `${rounds} round${rounds === 1 ? '' : 's'}` : 'No ammunition');
    const src = art.gun(id); takePic.hidden = !src; if (src) takePic.src = src;
  }

  // A mission without weapons: a line that opens from the middle as a guard gets closer to noticing you.
  const QUIET_TIPS = new Set(['move', 'turn', 'sprint', 'crouch', 'prone']);
  function drawWatch(q) {
    const share = q ? Math.max(0, Math.min(1, q.watch || 0)) : 0, alarm = q?.state === 'alarm';
    watch.hidden = !ctx.player?.alive || (share < 0.01 && !alarm); if (watch.hidden) return;
    watchFill.style.transform = `scaleX(${alarm ? 1 : share})`; watch.dataset.state = q.state || 'quiet'; text(watchText, TEXT.watch[q.state] || TEXT.watch.quiet);
  }

  function drawArms() {
    const s = ctx.player?.vehicle?.hud || ctx.weapons?.playerState;
    const quiet = ctx.missions?.current?.escape; drawWatch(quiet);
    arms.hidden = !s || !!quiet; hint.hidden = hintBar.hidden = true;
    if (quiet) {
      take.hidden = true; cross.style.opacity = 0; const tip = quiet.prompt || !QUIET_TIPS.has(tips[0]?.[0]) ? '' : coach();
      hint.hidden = !ctx.player?.alive || !(quiet.prompt || tip); text(hintText, quiet.prompt || tip); hintBar.hidden = !(quiet.prompt && quiet.hold > 0); hintFill.style.width = `${Math.min(1, quiet.hold || 0) * 100}%`;
      return;
    }
    const loot = s && ctx.player?.alive ? s.pickup : null;
    take.hidden = !loot;
    if (!s) return;
    if (loot) drawTake(loot);
    const def = ctx.weapons.DEFS?.[s.id] || {}, grenade = GRENADES.has(s.id);
    maxAmmo[s.id] = Math.max(maxAmmo[s.id] || 0, s.ammo || 0);
    const size = s.magSize ?? def.mag ?? maxAmmo[s.id];
    if (s.id !== shownGun) { shownGun = s.id; text(gun, weaponName(s.id)); gunUntil = now() + 2; }
    gun.hidden = now() > gunUntil;
    text(ammo, (grenade ? s.grenades : s.ammo) ?? ''); text(reserve, grenade ? '' : s.reserve ?? '');
    text(bombs, s.grenades ?? 0); bombRow.hidden = grenade || !!ctx.player?.vehicle; bombRow.classList.toggle('none', !s.grenades);
    const low = !grenade && s.ammo <= size * 0.25;
    ammo.classList.toggle('low', low);
    const message = !ctx.player?.alive || loot ? '' : s.prompt ? `E  ${s.prompt}` : s.reloading ? 'Reloading' : grenade || !low ? '' : s.reserve > 0 ? 'Press R to reload' : s.ammo > 0 ? '' : 'No ammunition left';
    const tip = message || loot ? '' : coach();
    hint.hidden = !message && !tip; hint.classList.toggle('tip', !!tip); text(hintText, message || tip);
    const cone = s.spread != null && ctx.camera
      ? (Math.tan(s.spread) / Math.tan((ctx.camera.fov * Math.PI) / 360)) * (root.clientHeight / 2)
      : 5 + spread * 20 + (ctx.player?.moving ? 7 : 0);
    const open = Math.max(3, Math.min(70, cone));
    cross.style.opacity = s.scoped || !ctx.player?.alive || ctx.player?.sprinting ? 0 : 1 - (s.aimProgress ?? (s.aiming ? 1 : 0));
    const [a, b, c, d] = cross.children;
    a.style.top = `${-open - 9}px`; b.style.top = `${open}px`; c.style.left = `${-open - 9}px`; d.style.left = `${open}px`;
  }

  // In the first battle, one short tip at a time, each until it has been done or was up for long enough. Never again after that.
  let known = {}; try { known = JSON.parse(localStorage.getItem(TIPS)) || {}; } catch { /* storage can be blocked */ }
  const tips = TEXT.tips.filter(([id]) => !known[id]); let tipFor = 0, tipYaw = null, turned = 0;
  function learnt(id) {
    if (known[id]) return;
    known[id] = 1; const i = tips.findIndex((t) => t[0] === id); if (i === 0) tipFor = -0.5; if (i >= 0) tips.splice(i, 1);
    try { localStorage.setItem(TIPS, JSON.stringify(known)); } catch { /* fine */ }
  }
  function watchTips(dt) {
    if (!tips.length || ctx.state !== 'playing' || !ctx.player?.alive || ctx.intro?.active) return;
    const p = ctx.player, s = ctx.weapons?.playerState, id = tips[0][0]; tipFor += dt;
    if (tipYaw !== null) turned += Math.abs(Math.atan2(Math.sin(p.yaw - tipYaw), Math.cos(p.yaw - tipYaw))); tipYaw = p.yaw;
    if (id !== 'turn') turned = 0;
    if (tipFor < 1.5) return; // long enough to read it even when it is being done already
    if ((id === 'move' && p.moving) || (id === 'turn' && turned > 0.8) || (id === 'aim' && s?.aiming) || (id === 'fire' && ctx.input?.isDown?.('fire')) || (id === 'crouch' && p.crouching) || (id === 'prone' && p.prone) || (id === 'sprint' && p.sprinting) || tipFor > 14) { learnt(id); turned = 0; }
  }
  const coach = () => (tips.length && tipFor > 0 && ctx.player?.alive ? tips[0][1] : '');

  // Points at the nearest live grenade that could hurt the player.
  function drawGrenade(yaw) {
    const p = ctx.player?.position; let best = null, dist = Infinity;
    for (const n of ctx.weapons?.liveGrenades || []) {
      if (!p || (n.shooter && !isMe(n.shooter) && isOwn(n.shooter))) continue;
      const d = Math.hypot(n.position.x - p.x, n.position.z - p.z);
      if (d < (n.radius || 8) * 1.2 && d < dist) { best = n; dist = d; }
    }
    nade.hidden = !best || !ctx.player.alive;
    if (nade.hidden) return;
    const a = Math.atan2(best.position.x - p.x, -(best.position.z - p.z)) - yaw;
    const far = Math.min(120, root.clientHeight / 4 - 60); // closer in on a small window, clear of the subtitles
    nade.style.transform = `translate(${(Math.sin(a) * far).toFixed(1)}px,${(-Math.cos(a) * far).toFixed(1)}px)`;
    nade.lastChild.style.transform = `rotate(${a}rad)`;
  }

  function drawOrders() {
    const cur = ctx.missions?.current, list = cur?.objectives || [];
    const key = list.map((o) => `${o.id}${o.text}${o.done}${o.failed}${o.active}${o.progress > 0}`).join('|');
    if (key !== ordersKey) {
      ordersKey = key; ordersUntil = now() + 9;
      rows = list.map((o) => {
        const fill = el('i'), row = el('div', o.done || o.failed || o.active === false ? 'done' : 'lead', o.text || o.name || '', !o.done && o.progress > 0 ? el('div', 'ui-bar', fill) : null);
        return { row, fill };
      });
      orders.replaceChildren(...rows.map((r) => r.row));
      orders.hidden = !rows.some((r) => r.row.className === 'lead');
      rows.filter((r) => r.row.className === 'lead').slice(1).forEach((r, i) => { r.row.className = i < 2 ? '' : 'done'; }); // three at most; the pause screen lists them all
    }
    list.forEach((o, i) => { rows[i].fill.style.width = `${Math.max(0, Math.min(1, o.progress > 1 ? o.progress / 100 : o.progress || 0)) * 100}%`; });
    time.hidden = !Number.isFinite(cur?.timeLeft); if (!time.hidden) {
      const label = cur.phase === 'lull' ? 'to next attack' : 'left', value = clock(cur.timeLeft);
      if (time.dataset.v !== value + label) { time.dataset.v = value + label; time.replaceChildren(value, el('small', '', label)); }
    }
    const k = cur?.tickets, split = k && typeof k === 'object';
    own.hidden = k == null || !!cur.escape; foe.hidden = !split || !!cur.escape;
    if (k != null) {
      const other = ctx.side === 'poland' ? 'germany' : 'poland', nation = ctx.missions?.foe?.nation, label = nation ? { ...TEXT.sides, germany: `${nation}s` } : TEXT.sides;
      if (split) text(own, `${label[ctx.side]} ${k[ctx.side] ?? 0}`);
      else if (own.dataset.v !== String(k)) { own.dataset.v = String(k); own.replaceChildren(String(k), el('small', '', 'men in reserve')); }
      if (split) text(foe, `${label[other]} ${k[other] ?? 0}`);
    }
  }

  let mapTick = 0;
  function update(dt) {
    if (ctx.state !== 'paused') time0 += dt;
    if (root.hidden) return;
    watchTips(dt);
    const t = now(), p = ctx.player;
    stats.seconds += dt;
    spread = Math.max(0, spread - dt * 3.2);
    hitLife = Math.max(0, hitLife - dt); hit.style.opacity = Math.min(1, hitLife * 8);
    const hp = p?.vehicle ? p.vehicle.share * 100 : Math.max(0, Math.min(100, p?.health ?? 100)); // inside a tank, the state of the tank
    text(hpText, Math.ceil(hp)); hpFill.style.transform = `scaleX(${hp / 100})`; hpRow.classList.toggle('low', hp <= 35);
    if (hp < 99.5) hpUntil = t + 2; hpRow.classList.toggle('full', t > hpUntil); orders.classList.toggle('calm', t > ordersUntil);
    hurtFlash = Math.max(0, hurtFlash - dt * 1.3);
    hurt.style.opacity = Math.min(1, Math.max(hurtFlash * 0.8, hp < 45 ? (45 - hp) / 45 : 0)).toFixed(3);
    const yaw = heading();
    for (const f of froms) {
      if (f.life <= 0) continue;
      f.life -= dt; f.style.opacity = Math.max(0, Math.min(1, f.life * 1.6));
      f.style.transform = `rotate(${Math.atan2(f.at.x - p.position.x, -(f.at.z - p.position.z)) - yaw}rad)`;
    }
    if (got.until && t > got.until) { gain.style.opacity = 0; got.until = 0; }
    if (noteUntil && t > noteUntil) { note.style.opacity = 0; noteUntil = 0; }
    for (const row of [...feed.children]) { if (t > row.until) row.remove(); else if (t > row.until - 0.4) row.style.opacity = 0; }
    if (!dead.hidden) { if (p?.alive) dead.hidden = true; else text(deadWait, `Back in action in ${Math.max(1, Math.ceil(4 - (t - deadAt)))}`); }
    drawArms(); drawOrders(); drawGrenade(yaw); drawGoals(); drawSubs(dt);
    if ((mapTick += dt) > 1 / 30) { mapTick = 0; drawMinimap(); }
  }
  return { root, update, reset, announce, hush: () => subs.replaceChildren(), get stats() { return stats; } };
}
