// Menu, battle screen, pause and end. Colours, fonts and words live in theme.js.
import { CSS } from './style.js';
import { TEXT } from './theme.js';
import { createArt } from './art.js';
import { createMenu, letterPage } from './menu.js';
import { createMapView } from './sheets.js';
import { createHud, el, clock } from './hud.js';

const STORE = 'ww-ui';

export function create(ctx) {
  const style = el('style'); style.textContent = CSS; document.head.append(style);
  const root = el('div', 'ui'); (document.getElementById('ui') || document.body).append(root);
  const art = createArt(ctx), map = createMapView(), hud = createHud(ctx, art);

  if (ctx.settings) { ctx.settings.aimHelp ??= true; ctx.settings.subtitles ??= true; }
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE)) || {}; } catch { /* storage can be blocked */ }
  const known = (list, v, other) => (Object.hasOwn(list, v ?? '') ? v : other);
  const pick = {
    side: known(TEXT.sides, saved.side, 'poland'), difficulty: known(TEXT.levels, saved.difficulty, 'normal'),
    kit: saved.kit || 'rifleman', battle: saved.battle || 'mokra', mode: known(TEXT.modes, saved.mode, 'battle'),
  };
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify({ ...pick, settings: ctx.settings })); } catch { /* fine */ } };
  if (ctx.settings && saved.settings) {
    for (const k of Object.keys(ctx.settings)) if (typeof saved.settings[k] === typeof ctx.settings[k]) ctx.settings[k] = saved.settings[k];
    ctx.events.emit('settings:changed', ctx.settings);
  }

  // --- building blocks -------------------------------------------------------
  const button = (cls, label, fn) => { const b = el('button', cls, label); b.type = 'button'; b.onclick = fn; return b; };
  const radio = (name, value, checked, fn) => {
    const i = el('input'); i.type = 'radio'; i.name = name; i.value = value; i.checked = checked; i.onchange = fn; return i;
  };
  const fold = (label, body) => el('details', '', el('summary', '', label), body);
  const controls = () => el('dl', 'ui-keys', ...TEXT.keys.flatMap(([a, k]) => [el('dt', '', a), el('dd', '', k)]));
  const syncs = [];
  function segmented(legend, name, options, get, set) {
    const inputs = Object.entries(options).map(([v, label]) => [v, radio(name, v, get() === v, () => set(v)), label]);
    syncs.push(() => inputs.forEach(([v, i]) => { i.checked = get() === v; }));
    return el('fieldset', 'ui-pick', el('legend', '', legend), el('div', 'ui-seg', ...inputs.map(([, i, label]) => el('label', '', i, el('span', '', label)))));
  }
  let formId = 0;
  function settings() {
    const s = ctx.settings; if (!s) return el('div');
    const changed = () => { ctx.events.emit('settings:changed', s); save(); };
    const range = (label, key, min, max, step, show) => {
      const i = el('input'), out = el('output'); Object.assign(i, { type: 'range', min, max, step });
      const sync = () => { i.value = s[key]; out.textContent = show(s[key]); };
      i.oninput = () => { s[key] = +i.value; out.textContent = show(s[key]); changed(); };
      sync(); syncs.push(sync); return el('label', '', label, out, i);
    };
    const toggle = (label, key) => {
      const i = el('input'); i.type = 'checkbox'; i.onchange = () => { s[key] = i.checked; changed(); };
      const sync = () => { i.checked = !!s[key]; }; sync(); syncs.push(sync);
      return el('label', '', label, i);
    };
    return el('div', 'ui-set',
      range('Mouse sensitivity', 'sensitivity', 0.2, 3, 0.1, (v) => v.toFixed(1)),
      toggle('Aim help', 'aimHelp'),
      range('Volume', 'volume', 0, 1, 0.05, (v) => `${Math.round(v * 100)}%`),
      toggle(TEXT.subtitles, 'subtitles'), el('p', 'ui-small', TEXT.voices),
      toggle('Invert vertical look', 'invertY'),
      segmented('Graphics quality', `ui-q${formId++}`, { low: 'Low', medium: 'Medium', high: 'High' }, () => s.quality, (v) => { s.quality = v; changed(); }));
  }

  // --- screens ---------------------------------------------------------------
  const onStart = () => {
    const { side, difficulty, battle } = pick; save();
    ctx.weapons?.setKit?.(pick.kit);
    ctx.events.emit('game:start', { side, difficulty, battle });
  };
  const menu = createMenu(ctx, { pick, art, map, button, radio, controls, settings, onStart });

  const goals = el('ul', 'ui-goals');
  const resume = button('ui-go', TEXT.resume, () => ctx.events.emit('game:resume', {}));
  const pause = el('div', 'ui-screen ui-over', el('div', 'ui-sheet',
    el('h2', 'ui-title', TEXT.paused), goals, resume,
    el('div', 'ui-acts', button('ui-act', TEXT.restart, () => ctx.events.emit('game:restart', {})), button('ui-act', TEXT.quit, () => ctx.events.emit('game:quit', {}))),
    el('div', '', fold(TEXT.controls, controls()), fold(TEXT.settings, settings()))));

  const verdict = el('h2', 'ui-title'), reason = el('p', 'ui-sub'), finale = el('section', 'ui-finale'), post = el('section', 'ui-post'), tally = el('dl', 'ui-tally'), past = el('p', 'ui-history');
  const again = button('ui-act', TEXT.again, () => ctx.events.emit('game:restart', {}));
  // The big button: on to another battle after a win, otherwise the same one again.
  let target = null, retry = false;
  const onward = button('ui-go', TEXT.again, () => {
    if (retry) ctx.missions.resume(battle, ctx.side, ctx.difficulty);
    if (!target) return ctx.events.emit('game:restart', {});
    // Same side, soldier and difficulty. A new battlefield takes a moment to build, so say so first.
    Object.assign(pick, { battle: target.id, side: menu.sideFor(target.id, ctx.side), difficulty: ctx.difficulty });
    onward.textContent = TEXT.loading; onward.disabled = true;
    setTimeout(onStart, 60);
  });
  const story = button('ui-act', TEXT.story, () => ctx.events.emit('films:open', { battle }));
  // The text scrolls inside the card, so the buttons are always in view.
  const read = el('div', 'ui-read', finale, tally, post, past);
  const end = el('div', 'ui-screen ui-end', el('div', 'ui-sheet',
    el('header', '', verdict, reason), read,
    el('footer', '', onward, el('div', 'ui-acts', again, button('ui-act', TEXT.change, () => { menu.toMap(); ctx.events.emit('game:quit', {}); }), story))));

  root.append(hud.root, menu.root, pause, end);

  // --- flow ------------------------------------------------------------------
  let shown = '', battle = pick.battle;
  function show(name) {
    if (name === shown) return;
    if (name !== 'ended') clearTimeout(waiting);
    shown = name; hud.hush();
    hud.root.hidden = name === 'menu' || name === 'ended' || name === 'scene';
    menu.root.hidden = name !== 'menu'; pause.hidden = name !== 'paused'; end.hidden = name !== 'ended';
    syncs.forEach((f) => f());
    if (name === 'menu') { menu.closeSlip(); menu.shown(); }
    if (name === 'paused') {
      const list = (ctx.missions?.current?.objectives || []).filter((o) => o.done || o.active !== false);
      goals.replaceChildren(...list.map((o) => el('li', o.done ? 'done' : '', o.text || o.name || '')));
      goals.hidden = !list.length; resume.focus();
    }
    // A moment later, so a key still held from the fight does not press it.
    if (name === 'ended') setTimeout(() => { if (shown === 'ended') onward.focus({ preventScroll: true }); }, 900);
    if (name === 'playing') document.activeElement?.blur?.();
  }
  function finish({ won, reason: why, history, next = null, finale: last = null, first = null, civilians = null, checkpoint = null } = {}) {
    target = next || first; retry = !!checkpoint; onward.disabled = false; again.hidden = !target && !retry; story.hidden = !ctx.films?.forBattle?.(battle); again.textContent = retry ? TEXT.restartAll : TEXT.again;
    onward.textContent = retry ? `${TEXT.retry}: ${checkpoint.label}` : next ? `${TEXT.next}: ${next.name}` : first ? `${TEXT.first} ${first.name}` : TEXT.again;
    finale.hidden = !last; finale.replaceChildren(...(last ? [el('b', '', last.title), el('p', '', last.text)] : []));
    const news = next?.story; post.hidden = !news; post.replaceChildren(...(news ? letterPage(news) : []));
    past.textContent = history || ctx.missions?.history || '';
    const s = hud.stats;
    // The map shows how it ended: the line still stands, or the arrows go through it.
    const attacker = menu.attacker(battle);
    map.set(battle, ctx.side, ctx.missions?.battles?.find((b) => b.id === battle)?.kind === 'escape' ? 'none' : won === (ctx.side !== attacker) ? 'held' : 'taken', attacker);
    end.prepend(map.root);
    const quiet = ctx.missions?.battles?.find((b) => b.id === battle)?.kind === 'escape'; // no weapons, so nothing to count but the time
    verdict.textContent = quiet ? (won ? TEXT.doneQuiet : TEXT.lostQuiet) : won ? TEXT.won : TEXT.lost;
    reason.textContent = why || (won ? 'Your side won the battle.' : 'Your side lost the battle.');
    const rows = quiet ? [['Time', clock(s.seconds)]] : [['Enemies killed', s.kills], ['Headshots', s.headshots], ['Accuracy', s.shots ? `${Math.min(100, Math.round((s.hits / s.shots) * 100))}%` : 'No shots fired'],
      ['Times killed', s.deaths], ['Time in battle', clock(s.seconds)], ...(civilians ? [['Civilians killed', civilians.all], ['Civilians killed by you', civilians.you]] : [])];
    tally.replaceChildren(...rows.flatMap(([a, b]) => [el('dt', '', a), el('dd', '', String(b))]));
    show('ended');
    read.scrollTop = 0;
  }
  const { events } = ctx;
  // Core has already reset every part by now. The mission's opening message was sent during that, so show it here.
  let opening = null;
  const fresh = () => {
    show('playing');
    if (opening) hud.announce(opening.title, opening);
    opening = null;
  };
  events.on('mission:message', ({ title, text, tone } = {}) => {
    const m = { title, sub: text, tone, seconds: 5 };
    if (shown === 'playing') hud.announce(title, m); else opening = m;
  });
  events.on('game:start', (d) => { battle = d?.battle || battle; fresh(); });
  events.on('game:restart', fresh);
  events.on('game:pause', () => { if (shown === 'playing') show('paused'); });
  events.on('game:resume', () => show('playing'));
  events.on('game:quit', () => show('menu'));
  // First the scene after the battle, then the card. The time limit is for a scene that gets stuck.
  let waiting = 0;
  events.on('game:end', (result) => {
    const card = () => { clearTimeout(waiting); waiting = 0; if (shown === 'scene' && ctx.state === 'ended') finish(result); };
    show('scene');
    if (!ctx.endings?.play) return card();
    waiting = setTimeout(() => { ctx.endings.reset(); card(); }, 60000);
    try { ctx.endings.play(result, card); } catch (err) { console.error('[endings]', err); card(); }
  });
  events.on('intro:done', ({ side } = {}) => {
    if (Object.hasOwn(TEXT.sides, side ?? '')) menu.choose(side);
    // The film hides this layer, and hidden elements cannot take focus, so wait a frame.
    requestAnimationFrame(() => { if (shown === 'menu') menu.focusStart(); });
  });

  // Draw the guns once now, so the first shot in battle does not wait for them.
  for (const id of Object.keys(ctx.weapons?.DEFS || {})) art.gun(id);
  show(ctx.state === 'playing' ? 'playing' : 'menu');

  return {
    root, show, announce: hud.announce,
    // ctx.state is the truth: catch any change that came without an event.
    update(dt) {
      if (shown === 'menu') menu.update();
      if (ctx.state && ctx.state !== shown && ctx.state !== 'ended') show(ctx.state);
      if (shown === 'playing') hud.update(dt);
    },
    reset() { hud.reset(); },
  };
}
