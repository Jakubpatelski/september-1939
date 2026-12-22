// The poster menu: two halves, one per side, and a bar with the choices.
import { TEXT } from './theme.js';
import { el } from './hud.js';

export function createMenu(ctx, kit) {
  const { pick, art, button, radio, segmented, controls, settings, onStart } = kit;
  const battles = () => ctx.missions?.battles || [];
  const kits = () => ctx.weapons?.KITS?.[pick.side] || [];
  const briefingOf = () => (ctx.missions?.briefingsFor?.(pick.battle) || ctx.missions?.briefings)?.[pick.side];
  if (!battles().some((b) => b.id === pick.battle)) pick.battle = battles()[0]?.id || 'mokra';
  if (!kits().some((k) => k.id === pick.kit)) pick.kit = 'rifleman';

  const halves = {}, sides = {}, pictures = {}, orders = {};
  for (const id of ['poland', 'germany']) {
    pictures[id] = el('div', 'p-man');
    halves[id] = el('div', `p-half ${id}`, el('div', 'p-band'), pictures[id]);
    halves[id].onclick = () => choose(id);
    orders[id] = el('p');
    sides[id] = el('label', `p-side ${id}`, radio('ui-side', id, pick.side === id, () => choose(id)), el('b', '', TEXT.sides[id]), orders[id]);
  }

  const date = el('span', 'p-date'), gunline = el('p', 'p-guns');
  const battleRow = battles().length > 1
    ? el('div', 'p-battles', segmented('Battle', 'ui-battle', Object.fromEntries(battles().map((b) => [b.id, b.name])), () => pick.battle, (v) => { pick.battle = v; refresh(); }), date)
    : el('div', 'p-battles', date);
  const soldierRow = kits().length
    ? segmented('Soldier', 'ui-kit', Object.fromEntries(kits().map((k) => [k.id, k.name])), () => pick.kit, (v) => { pick.kit = v; refresh(); }) : null;

  // One paper slip shows the briefing, the controls or the settings.
  const slipBody = el('div', 'p-slip-body'), slip = el('div', 'p-slip', slipBody, button('ui-go', TEXT.close, () => close()));
  slip.setAttribute('role', 'dialog'); slip.hidden = true;
  let opener = null;
  const keysPage = el('div', '', el('h2', '', TEXT.controls), controls()), settingsPage = el('div', '', el('h2', '', TEXT.settings), settings());
  function open(page, from) { opener = from; slipBody.replaceChildren(page); slipBody.scrollTop = 0; slip.hidden = false; slip.lastChild.focus({ preventScroll: true }); }
  function close() { slip.hidden = true; opener?.focus({ preventScroll: true }); }
  function briefingPage() {
    const b = briefingOf(); if (!b) return el('div');
    return el('div', '', el('h2', '', b.title), el('p', 'p-where', [b.place, b.date].filter(Boolean).join(', ')), el('p', 'p-where', b.unit || ''),
      ...(b.paragraphs || []).map((t) => el('p', '', t)), el('ul', '', ...(b.orders || []).map((t) => el('li', '', t))));
  }
  const link = (label, fn) => { const b = button('p-link', label, () => fn(b)); return b; };
  const film = link(TEXT.intro, () => ctx.events.emit('intro:play', {})); film.hidden = true;

  const go = button('p-go', TEXT.start, onStart);
  const root = el('div', 'ui-screen ui-menu', halves.poland, halves.germany,
    el('header', 'p-top', el('h1', '', TEXT.title),
      el('nav', '', link(TEXT.briefing, (b) => open(briefingPage(), b)), link(TEXT.controls, (b) => open(keysPage, b)), link(TEXT.settings, (b) => open(settingsPage, b)), film)),
    battleRow, sides.poland, sides.germany,
    el('div', 'p-bar', el('div', 'p-picks', soldierRow, segmented('Difficulty', 'ui-level', TEXT.levels, () => pick.difficulty, (v) => { pick.difficulty = v; }), gunline), go), slip);

  // No <form>: sandboxed previews block form submission. Enter on a choice still starts the battle.
  root.onkeydown = (e) => {
    if (e.key === 'Escape' && !slip.hidden) { close(); e.stopPropagation(); }
    if (e.key === 'Enter' && !e.repeat && e.target.type === 'radio' && slip.hidden) { e.preventDefault(); onStart(); }
  };

  function choose(id) { if (pick.side === id && root.dataset.side === id) return; pick.side = id; refresh(); }
  function refresh() {
    root.dataset.side = pick.side;
    const battle = battles().find((b) => b.id === pick.battle), b = briefingOf();
    date.textContent = battle?.date || b?.date || '';
    for (const id of ['poland', 'germany']) {
      const on = pick.side === id;
      sides[id].classList.toggle('on', on); halves[id].classList.toggle('on', on);
      sides[id].querySelector('input').checked = on;
      const own = ctx.weapons?.KITS?.[id]?.find((k) => k.id === pick.kit);
      const picture = art.soldier(id, own?.weapons[0]);
      if (picture && picture !== pictures[id].firstChild) pictures[id].replaceChildren(picture);
    }
    orders[pick.side].textContent = TEXT.orders[pick.battle]?.[pick.side] || battle?.sides?.[pick.side] || (b ? [b.title, b.orders?.[0]].filter(Boolean).join('. ') : '');
    const mine = kits().find((k) => k.id === pick.kit);
    gunline.textContent = mine ? mine.weapons.slice(0, 2).map((id) => ctx.weapons.DEFS?.[id]?.name || id).join(' and ') : '';
  }
  return {
    root, refresh, focusStart: () => go.focus({ preventScroll: true }),
    choose(id) { pick.side = id; refresh(); },
    closeSlip() { slip.hidden = true; },
    update() { if (film.hidden === !!ctx.intro) film.hidden = !ctx.intro; },
  };
}
