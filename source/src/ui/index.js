import { CSS } from './style.js';
import { drawSheet, SHEET } from './staffmap.js';
import { createHud, el, clock } from './hud.js';

const SIDES = {
  poland: { name: 'Poland', order: 'Defend. Hold the village and the railway.' },
  germany: { name: 'Germany', order: 'Invade. Take the village, then the railway.' },
};
const LEVELS = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };
const KEYS = [['Move', 'W A S D'], ['Turn', 'Mouse or ← →'], ['Sprint', 'Shift'], ['Jump', 'Space'], ['Crouch on or off', 'C'], ['Fire', 'Left mouse or F'],
  ['Aim (zoom)', 'Q on or off, or hold right mouse'], ['Reload', 'R'], ['Switch weapon', '1, 2 or scroll'], ['Grenade', 'G'], ['Use', 'E'], ['Pause', 'P or Esc']];
const STORE = 'ww-ui';

// Pencil marks on the 1600 x 1000 sheet. The river runs across at about y=560.
const LINE = ['M700 470C800 440 880 478 985 462S1190 452 1300 470'];
const TEETH = [740, 820, 900, 985, 1070, 1150, 1230].map((x) => `M${x} 463l0 24`);
const PUSH = ['M812 930C806 820 812 700 846 580', 'M1000 950C1016 830 985 690 994 585', 'M1290 930C1296 820 1250 700 1206 580'];
const TIPS = ['M818 608L849 572L864 616', 'M970 612L995 575L1018 613', 'M1194 616L1203 572L1235 603'];

export function create(ctx) {
  const style = el('style'); style.textContent = CSS; document.head.append(style);
  const root = el('div', 'ui'); (document.getElementById('ui') || document.body).append(root);
  const hud = createHud(ctx);

  if (ctx.settings) ctx.settings.aimHelp ??= true;
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE)) || {}; } catch { /* storage can be blocked */ }
  const pick = { side: SIDES[saved.side] ? saved.side : 'poland', difficulty: LEVELS[saved.difficulty] ? saved.difficulty : 'normal', kit: saved.kit || 'rifleman' };
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify({ ...pick, settings: ctx.settings })); } catch { /* fine */ } };
  if (ctx.settings && saved.settings) {
    for (const k of Object.keys(ctx.settings)) if (typeof saved.settings[k] === typeof ctx.settings[k]) ctx.settings[k] = saved.settings[k];
    ctx.events.emit('settings:changed', ctx.settings);
  }

  const button = (cls, label, fn) => { const b = el('button', cls, label); b.type = 'button'; b.onclick = fn; return b; };
  const radio = (name, value, checked, fn) => {
    const i = el('input'); i.type = 'radio'; i.name = name; i.value = value; i.checked = checked; i.onchange = fn; return i;
  };
  const fold = (label, body) => el('details', '', el('summary', '', label), body);
  const controls = () => fold('Controls', el('dl', 'ui-keys', ...KEYS.flatMap(([a, k]) => [el('dt', '', a), el('dd', '', k)])));

  const syncs = [];
  function segmented(legend, name, options, get, set) {
    const inputs = Object.entries(options).map(([v, label]) => [v, radio(name, v, get() === v, () => set(v)), label]);
    syncs.push(() => inputs.forEach(([v, i]) => { i.checked = get() === v; }));
    return el('fieldset', '', el('legend', 'ui-legend', legend), el('div', 'ui-seg', ...inputs.map(([, i, label]) => el('label', '', i, el('span', '', label)))));
  }
  let formId = 0;
  function settings() {
    const s = ctx.settings; if (!s) return null;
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
    return fold('Settings', el('div', 'ui-set',
      range('Mouse sensitivity', 'sensitivity', 0.2, 3, 0.1, (v) => v.toFixed(1)),
      toggle('Aim help', 'aimHelp'),
      range('Volume', 'volume', 0, 1, 0.05, (v) => `${Math.round(v * 100)}%`),
      toggle('Invert vertical look', 'invertY'),
      segmented('Graphics quality', `ui-q${formId++}`, { low: 'Low', medium: 'Medium', high: 'High' }, () => s.quality, (v) => { s.quality = v; changed(); })));
  }

  // --- menu ----------------------------------------------------------------
  const sheet = el('canvas'), map = el('div', 'ui-map');
  const marks = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  marks.setAttribute('viewBox', `0 0 ${SHEET.w} ${SHEET.h}`); marks.setAttribute('preserveAspectRatio', 'xMidYMid slice');
  function pencil() {
    const line = pick.side === 'poland' ? 'own' : 'foe', push = pick.side === 'poland' ? 'foe' : 'own';
    const p = (d, cls, delay) => `<path pathLength="1" class="${cls}" style="animation-delay:${delay}s" d="${d}"/>`;
    marks.innerHTML = LINE.map((d) => p(d, line, 0)).join('') + TEETH.map((d, i) => p(d, `${line} tip`, 0.12 + i * 0.07)).join('')
      + PUSH.map((d, i) => p(d, push, 0.35 + i * 0.12)).join('') + TIPS.map((d, i) => p(d, `${push} tip`, 0.98 + i * 0.12)).join('');
    map.classList.remove('draw'); void map.offsetWidth; map.classList.add('draw');
  }
  const start = () => {
    const { side, difficulty } = pick; save();
    ctx.weapons?.setKit?.(pick.kit);
    ctx.events.emit('game:start', { side, difficulty });
  };
  // Briefing and soldier class follow the chosen side.
  const briefing = el('section', 'ui-brief'), gunline = el('p', 'ui-gunline');
  const kits = () => ctx.weapons?.KITS?.[pick.side] || [];
  if (!kits().some((k) => k.id === pick.kit)) pick.kit = 'rifleman';
  function guns() {
    const kit = kits().find((k) => k.id === pick.kit);
    gunline.textContent = kit ? kit.weapons.slice(0, 2).map((id) => ctx.weapons.DEFS?.[id]?.name || id).join(' and ') : '';
  }
  function brief() {
    guns();
    const b = ctx.missions?.briefings?.[pick.side]; briefing.hidden = !b;
    if (!b) return;
    const [first, ...rest] = b.paragraphs;
    briefing.replaceChildren(el('b', '', b.title), el('p', '', first),
      fold('Full briefing', el('div', '', el('p', '', b.unit), ...rest.map((p) => el('p', '', p)), el('ul', '', ...b.orders.map((o) => el('li', '', o))))));
  }
  const kitPick = kits().length ? el('div', '', segmented('Soldier', 'ui-kit', Object.fromEntries(kits().map((k) => [k.id, k.name])), () => pick.kit, (v) => { pick.kit = v; guns(); }), gunline) : null;
  const sides = Object.entries(SIDES).map(([id, s]) => {
    const i = radio('ui-side', id, pick.side === id, () => { pick.side = id; pencil(); brief(); });
    const l = el('label', `ui-side ${id}`, i, el('b', '', s.name), el('span', '', s.order));
    l.insertAdjacentHTML('beforeend', '<svg class="mark" viewBox="0 0 400 140" preserveAspectRatio="none"><path pathLength="1" d="M60 10C170 -2 330 0 384 34S392 126 250 134S14 134 8 84S70 4 210 6"/></svg>');
    return l;
  });
  map.append(sheet, marks, ...sides);
  map.setAttribute('role', 'radiogroup'); map.setAttribute('aria-label', 'Side');
  const film = button('ui-act', 'Watch the intro', () => ctx.events.emit('intro:play', {}));
  film.hidden = true; // shown from update(): the intro part is created after this one
  const menu = el('div', 'ui-screen ui-menu',
    el('div', 'ui-sheet',
      el('header', '', el('h1', 'ui-title', 'II World War'), el('p', 'ui-sub', 'Mokra, Poland, 1 September 1939. Choose your side on the map.')),
      briefing, kitPick,
      segmented('Difficulty', 'ui-level', LEVELS, () => pick.difficulty, (v) => { pick.difficulty = v; }),
      button('ui-go', 'Start battle', start),
      el('div', '', film, controls(), settings())),
    map);
  // No <form>: sandboxed previews block form submission. Enter on a choice still starts the battle.
  menu.onkeydown = (e) => { if (e.key === 'Enter' && !e.repeat && e.target.type === 'radio') { e.preventDefault(); start(); } };

  // --- pause ---------------------------------------------------------------
  const goals = el('ul', 'ui-goals');
  const resume = button('ui-go', 'Resume', () => ctx.events.emit('game:resume', {}));
  const pause = el('div', 'ui-screen ui-over', el('div', 'ui-sheet',
    el('h2', 'ui-title', 'Paused'),
    el('section', '', el('p', 'ui-legend', 'Your orders'), goals),
    resume,
    el('div', 'ui-acts', button('ui-act', 'Restart battle', () => ctx.events.emit('game:restart', {})), button('ui-act', 'Quit to menu', () => ctx.events.emit('game:quit', {}))),
    el('div', '', controls(), settings())));

  // --- end -----------------------------------------------------------------
  const verdict = el('h2', 'ui-title'), reason = el('p', 'ui-sub'), tally = el('dl', 'ui-tally'), past = el('p', 'ui-history');
  const again = button('ui-go', 'Play again', () => ctx.events.emit('game:restart', {}));
  const end = el('div', 'ui-screen ui-over', el('div', 'ui-sheet',
    el('header', '', verdict, reason), tally, again,
    el('div', 'ui-acts', button('ui-act', 'Change side or difficulty', () => ctx.events.emit('game:quit', {}))), past));

  root.append(hud.root, menu, pause, end);

  // --- flow ----------------------------------------------------------------
  let shown = '';
  function show(name) {
    if (name === shown) return;
    shown = name;
    hud.root.hidden = name === 'menu' || name === 'ended';
    menu.hidden = name !== 'menu'; pause.hidden = name !== 'paused'; end.hidden = name !== 'ended';
    syncs.forEach((f) => f());
    if (name === 'menu') { pencil(); brief(); }
    if (name === 'paused') {
      const list = ctx.missions?.current?.objectives || [];
      goals.replaceChildren(...list.map((o) => el('li', o.done ? 'done' : '', o.text || o.name || '')));
      goals.parentElement.hidden = !list.length; resume.focus();
    }
    if (name === 'ended') again.focus();
    if (name === 'playing') document.activeElement?.blur?.();
  }
  function finish({ won, reason: why, history } = {}) {
    past.textContent = history || ctx.missions?.history || '';
    const s = hud.stats;
    verdict.textContent = won ? 'Victory' : 'Defeat';
    reason.textContent = why || (won ? 'Your side won the battle.' : 'Your side lost the battle.');
    const rows = [['Enemies killed', s.kills], ['Headshots', s.headshots], ['Accuracy', s.shots ? `${Math.min(100, Math.round((s.hits / s.shots) * 100))}%` : 'No shots fired'],
      ['Times killed', s.deaths], ['Time in battle', clock(s.seconds)]];
    tally.replaceChildren(...rows.flatMap(([a, b]) => [el('dt', '', a), el('dd', '', String(b))]));
    show('ended');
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
  events.on('game:start', fresh);
  events.on('game:restart', fresh);
  events.on('game:pause', () => { if (shown === 'playing') show('paused'); });
  events.on('game:resume', () => show('playing'));
  events.on('game:quit', () => show('menu'));
  events.on('game:end', finish);
  events.on('intro:done', ({ side } = {}) => {
    if (Object.hasOwn(SIDES, side ?? '')) {
      pick.side = side;
      map.querySelector(`input[value="${side}"]`).checked = true;
      pencil(); brief();
    }
    // The film hides this layer, and hidden elements cannot take focus, so wait a frame.
    requestAnimationFrame(() => { if (shown === 'menu') menu.querySelector('.ui-go').focus({ preventScroll: true }); });
  });

  const paint = () => drawSheet(sheet);
  paint(); document.fonts?.load('500 17px Poltawski', 'Młyn').then(paint, () => {});
  show(ctx.state === 'playing' ? 'playing' : 'menu');

  return {
    root, show, announce: hud.announce,
    // ctx.state is the truth: catch any change that came without an event.
    update(dt) {
      if (shown === 'menu' && film.hidden === !!ctx.intro) film.hidden = !ctx.intro;
      if (ctx.state && ctx.state !== shown && !(ctx.state === 'ended')) show(ctx.state);
      if (shown === 'playing') hud.update(dt);
    },
    reset() { hud.reset(); },
  };
}
