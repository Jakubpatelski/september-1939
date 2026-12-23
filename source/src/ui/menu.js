// The map table: the battle, your side and an order slip lie on the staff map.
import { TEXT } from './theme.js';
import { el } from './hud.js';

const RING = '<svg class="ring" viewBox="0 0 400 140" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M60 10C170 -2 330 0 384 34S392 126 250 134S14 134 8 84S70 4 210 6"/></svg>';
const TICK = '<svg class="tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13l6 6L20 5"/></svg>';

export function createMenu(ctx, kit) {
  const { pick, art, map, button, radio, controls, settings, onStart } = kit;
  const battles = () => ctx.missions?.battles || [];
  const battle = () => battles().find((b) => b.id === pick.battle);
  const kits = () => ctx.weapons?.KITS?.[pick.side] || [];
  const briefing = () => (ctx.missions?.briefingsFor?.(pick.battle) || ctx.missions?.briefings)?.[pick.side];
  if (!battle()) pick.battle = battles()[0]?.id || 'mokra';
  if (!kits().some((k) => k.id === pick.kit)) pick.kit = 'rifleman';

  // Every choice is a paper card. The chosen one is lighter, ticked and circled, so colour is never the only sign.
  function card(cls, group, key, value, ...inside) {
    const input = radio(group, value, pick[key] === value, () => { pick[key] = value; refresh(); });
    const label = el('label', `m-card ${cls}`, input, el('div', 'm-in', ...inside));
    label.insertAdjacentHTML('beforeend', TICK + RING);
    return label;
  }
  const group = (name, cls, ...cards) => { const g = el('div', cls, ...cards); g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-label', name); return g; };

  const dates = {};
  const battleRow = battles().length > 1
    ? group('Battle', 'm-battles', ...battles().map((b) => card('m-battle', 'ui-battle', 'battle', b.id, el('b', '', b.name), dates[b.id] = el('span')))) : null;
  const orders = {};
  const side = (id) => card(`m-side ${id}`, 'ui-side', 'side', id, el('b', '', TEXT.sides[id]), orders[id] = el('span'));
  const sideRow = group('Side', 'm-sides', side('poland'), side('germany'));
  const title = el('h2'), lead = el('p', 'm-lead'), soldiers = group('Soldier', 'm-kits');
  const levels = group('Difficulty', 'm-levels', ...Object.entries(TEXT.levels).map(([id, name]) => card('m-level', 'ui-level', 'difficulty', id, el('span', '', name))));
  // Only the Polish side can hold out without end.
  const modes = group('Length', 'm-levels m-modes', ...Object.entries(TEXT.modes).map(([id, name]) => card('m-level', 'ui-mode', 'mode', id, el('span', '', name)))), modeCards = [...modes.children];
  const holding = () => pick.side === 'poland' && pick.mode === 'holdout';
  const saved = () => (holding() ? null : ctx.missions?.saved?.(pick.battle, pick.side, pick.difficulty));
  const go = button('ui-go', TEXT.start, () => begin()), fresh = button('m-link', TEXT.over, () => begin(true));
  modes.append(fresh);
  // The big button goes on from the last checkpoint when there is one.
  function begin(over = false) {
    ctx.missions?.setMode?.(holding() ? 'holdout' : 'battle');
    if (!over && saved()) ctx.missions.resume(pick.battle, pick.side, pick.difficulty);
    onStart();
  }

  const page = el('div', 'm-page-body'), sheet = el('div', 'm-page', page, button('ui-go', TEXT.close, () => close()));
  sheet.setAttribute('role', 'dialog'); sheet.hidden = true;
  let opener = null;
  const keysPage = el('div', '', el('h2', '', TEXT.controls), controls()), settingsPage = el('div', '', el('h2', '', TEXT.settings), settings());
  function open(content, from) { opener = from; page.replaceChildren(content); page.scrollTop = 0; sheet.hidden = false; sheet.lastChild.focus({ preventScroll: true }); }
  function close() { sheet.hidden = true; opener?.focus({ preventScroll: true }); }
  function briefingPage() {
    const b = briefing(); if (!b) return el('div');
    return el('div', '', el('h2', '', b.title), el('p', 'm-where', [b.place, b.date].filter(Boolean).join(', ')), el('p', 'm-where', b.unit || ''),
      ...(b.paragraphs || []).map((t) => el('p', '', t)), el('ul', '', ...(b.orders || []).map((t) => el('li', '', t))));
  }
  const link = (label, fn) => { const b = button('m-link', label, () => fn(b)); return b; };
  const film = link(TEXT.intro, () => ctx.events.emit('intro:play', {})); film.hidden = true;
  const films = link(TEXT.films, () => ctx.events.emit('films:open', {})); films.hidden = true;
  const links = el('nav', 'm-links', link(TEXT.briefing, (b) => open(briefingPage(), b)), link(TEXT.controls, (b) => open(keysPage, b)), link(TEXT.settings, (b) => open(settingsPage, b)), film, films);

  const root = el('div', 'ui-screen ui-menu',
    el('div', 'm-left', el('header', 'm-title', el('h1', '', TEXT.title), el('p', 'm-credit', TEXT.credit)), battleRow, sideRow),
    el('div', 'm-slip', title, lead, soldiers, levels, modes, go), links, sheet);
  // No <form>: sandboxed previews block form submission. Enter on a choice still starts the battle.
  root.onkeydown = (e) => {
    if (e.key === 'Escape' && !sheet.hidden) { close(); e.stopPropagation(); }
    if (e.key === 'Enter' && !e.repeat && e.target.type === 'radio' && sheet.hidden) { e.preventDefault(); begin(); }
  };

  let shownSide = '', shownMap = '';
  function refresh() {
    const b = briefing(), now = battle();
    root.querySelectorAll('.m-left input,.m-levels input').forEach((i) => { i.checked = Object.values(pick).includes(i.value); });
    // Under each battle its date, or that it has been won with the chosen side.
    for (const x of battles()) if (dates[x.id]) dates[x.id].textContent = ctx.missions?.won?.(x.id, pick.side) ? TEXT.wonAs[pick.side] : (x.date || '').replace(/ 1939$/, '');
    for (const id of ['poland', 'germany']) orders[id].textContent = now?.sides?.[id] || '';
    const best = holding() && ctx.missions?.record?.(pick.battle, pick.difficulty), step = saved();
    title.textContent = b?.title || ''; lead.textContent = holding() ? `${TEXT.holdout}${best ? ` ${TEXT.record}: ${best.text}.` : ''}` : b?.orders?.[0] || '';
    modeCards.forEach((c) => { c.hidden = pick.side !== 'poland' || !ctx.missions?.setMode; }); fresh.hidden = !step; modes.hidden = [...modes.children].every((c) => c.hidden);
    go.textContent = step ? `${TEXT.resumeFrom}: ${step.label}` : TEXT.start;
    if (shownSide !== pick.side) {
      shownSide = pick.side;
      soldiers.replaceChildren(...kits().map((k) => {
        const src = art.gun(k.weapons[0]), name = ctx.weapons.DEFS?.[k.weapons[0]]?.name || '';
        return card('m-kit', 'ui-kit', 'kit', k.id, el('b', '', k.name), src ? Object.assign(el('img'), { src, alt: name, title: name }) : el('span', '', name));
      }));
    }
    const key = `${pick.battle}|${pick.side}`;
    if (shownMap !== key || map.root.parentNode !== root) { shownMap = key; map.set(pick.battle, pick.side); }
    if (map.root.parentNode !== root) root.prepend(map.root);
  }
  return {
    root, refresh, focusStart: () => go.focus({ preventScroll: true }),
    choose(id) { pick.side = id; refresh(); },
    closeSlip() { sheet.hidden = true; },
    update() { film.hidden = !ctx.intro; films.hidden = !ctx.films; },
  };
}
