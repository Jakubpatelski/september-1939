// Two tables. The map of the war: chapters, and a pin for every mission. Then the map of one battle: your side and an order slip.
import { TEXT } from './theme.js';
import { el } from './hud.js';
import { createWarMap } from './warmap.js';

// Where the first four battles were fought, until the missions say so themselves: [latitude, longitude]
const PLACES = { mokra: [50.97, 18.93], westerplatte: [54.41, 18.67], warsaw: [52.21, 20.97], wizna: [53.16, 22.43] };
const RING = '<svg class="ring" viewBox="0 0 400 140" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M60 10C170 -2 330 0 384 34S392 126 250 134S14 134 8 84S70 4 210 6"/></svg>';
const TICK = '<svg class="tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13l6 6L20 5"/></svg>';

// A letter of the story: { from, date, paragraphs }
export const letterPage = ({ from = '', date = '', paragraphs = [] } = {}) => [el('p', 'l-date', date), ...paragraphs.map((t) => el('p', '', t)), el('p', 'l-from', from)];

export function createMenu(ctx, kit) {
  const { pick, art, map, button, radio, controls, settings, onStart } = kit;
  const battles = () => ctx.missions?.battles || [];
  const battle = () => battles().find((b) => b.id === pick.battle);
  const chapters = () => {
    const list = (ctx.missions?.chapters || []).filter((c) => battles().some((b) => b.chapter === c.id));
    return list.length ? list : [{ id: '', name: TEXT.chapter, dates: '', text: '' }];
  };
  const chapterOf = (b) => chapters().find((c) => c.id === b?.chapter) || chapters()[0];
  const inChapter = (c) => battles().filter((b) => chapterOf(b) === c || chapterOf(b).id === c.id);
  // A mission can be for one side only. Then it is played as that side, and your own choice comes back afterwards.
  let wish = pick.side;
  const sideFor = (id, want = wish) => { const s = battles().find((b) => b.id === id)?.sides || {}; return s[want] || !Object.keys(s).length ? want : Object.keys(s)[0]; };
  const attacker = (id) => battles().find((b) => b.id === id)?.attacker || 'germany';
  const wonAny = (b) => ['poland', 'germany'].some((s) => ctx.missions?.won?.(b.id, s));
  const nextUp = () => battles().find((b) => !wonAny(b));
  const kits = () => ctx.weapons?.KITS?.[pick.side] || [];
  const briefing = () => (ctx.missions?.briefingsFor?.(pick.battle) || ctx.missions?.briefings)?.[pick.side];
  if (!battle()) pick.battle = battles()[0]?.id || 'mokra';
  if (!kits().some((k) => k.id === pick.kit)) pick.kit = 'rifleman';

  // Every choice is a paper card. The chosen one is lighter, ticked and circled, so colour is never the only sign.
  function card(cls, group, key, value, ...inside) {
    const input = radio(group, value, pick[key] === value, () => { pick[key] = value; if (key === 'side') wish = value; refresh(); });
    const label = el('label', `m-card ${cls}`, input, el('div', 'm-in', ...inside));
    label.insertAdjacentHTML('beforeend', TICK + RING);
    return label;
  }
  const group = (name, cls, ...cards) => { const g = el('div', cls, ...cards); g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-label', name); return g; };

  const orders = {};
  const side = (id) => card(`m-side ${id}`, 'ui-side', 'side', id, el('b', '', TEXT.sides[id]), orders[id] = el('span'));
  const sideRow = group('Side', 'm-sides', side('poland'), side('germany'));
  const name = el('h1'), when = el('p', 'm-when'), mail = el('section', 'm-letter');
  const title = el('h2'), lead = el('p', 'm-lead'), soldiers = group('Soldier', 'm-kits');
  const levels = group('Difficulty', 'm-levels', ...Object.entries(TEXT.levels).map(([id, name]) => card('m-level', 'ui-level', 'difficulty', id, el('span', '', name))));
  // Only the Polish side can hold out without end, and only where it defends.
  const endless = () => pick.side === 'poland' && attacker(pick.battle) !== 'poland' && !battle()?.kind && battle()?.holdout !== false && !!ctx.missions?.setMode;
  const modes = group('Length', 'm-levels m-modes', ...Object.entries(TEXT.modes).map(([id, name]) => card('m-level', 'ui-mode', 'mode', id, el('span', '', name)))), modeCards = [...modes.children];
  const holding = () => endless() && pick.mode === 'holdout';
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
  const brief = link(TEXT.briefing, (b) => open(briefingPage(), b)), post = link(TEXT.letter, (b) => open(el('div', 'm-letter', ...letterPage(story())), b));
  const story = () => ctx.missions?.storyFor?.(pick.battle) || null;
  const links = el('nav', 'm-links', brief, post, link(TEXT.controls, (b) => open(keysPage, b)), link(TEXT.settings, (b) => open(settingsPage, b)), film, films);

  // --- the map of the war
  const warMap = createWarMap(), pins = {}, rows = {};
  let at = 'war', chapter = '', shownWar = '';
  const chapterList = el('div', 'w-chapters'); chapterList.setAttribute('role', 'radiogroup'); chapterList.setAttribute('aria-label', 'Chapter');
  const cardName = el('h2'), cardWhen = el('p', 'm-when'), cardText = el('p', 'w-text'), cardNote = el('p', 'w-note'), onward = button('ui-go', '', () => openBattle(offer().id));
  const warCard = el('div', 'w-card', cardName, cardWhen, cardText, cardNote, onward);
  // What the big button leads to: the first battle of this chapter that is not won yet.
  const offer = () => { const list = inChapter(chapters().find((c) => c.id === chapter) || chapters()[0]); return list.find((b) => !wonAny(b)) || list[0]; };
  for (const b of battles()) {
    const pin = button('m-battle', '', () => openBattle(b.id)); pin.append(el('i'), el('b', '', b.name)); pin.title = `${b.name}, ${b.date || ''}`;
    const dot = button('w-dot', '', () => openBattle(b.id)); dot.title = pin.title; dot.setAttribute('aria-label', pin.title); pins[b.id] = { pin, dot };
  }
  for (const c of chapters()) {
    const input = radio('ui-chapter', c.id || 'all', false, () => { chapter = c.id; refreshWar(); }), marks = el('div', 'w-marks'), label = el('label', 'm-card w-chapter', input, el('div', 'm-in', el('b', '', c.name), el('span', 'w-dates', c.dates || ''), marks, el('span', 'w-about', c.text || '')));
    label.insertAdjacentHTML('beforeend', RING); rows[c.id] = { input, marks }; chapterList.append(label);
  }
  const war = el('div', 'm-war', warMap.root, el('div', 'w-left', el('header', 'm-title', el('h1', '', TEXT.title), el('p', 'm-credit', TEXT.credit)), chapterList), warCard);
  function refreshWar() {
    if (war.hidden || !war.isConnected) return;
    if (!rows[chapter]) chapter = chapterOf(nextUp() || battle()).id;
    for (const c of chapters()) {
      const list = inChapter(c), n = list.filter(wonAny).length; rows[c.id].input.checked = c.id === chapter;
      rows[c.id].marks.replaceChildren(...list.map((b) => el('i', wonAny(b) ? 'won' : ''))); rows[c.id].marks.title = TEXT.tally(n, list.length); rows[c.id].marks.setAttribute('aria-label', TEXT.tally(n, list.length));
    }
    const b = offer(), up = nextUp(), letter = ctx.missions?.storyFor?.(b.id);
    battles().forEach((x, i) => {
      const { pin } = pins[x.id], w = wonAny(x), last = x === b && !w; pin.className = `m-battle${w ? ' won' : ''}${last ? ' next' : ''}${x.whatIf ? ' if' : ''}`;
      pin.querySelector('i').innerHTML = (w ? '<svg viewBox="0 0 24 24"><path d="M5 13l5 5L19 6"/></svg>' : i + 1) + (last ? RING : '');
    });
    cardName.textContent = b.name; cardWhen.textContent = [b.place && !b.name.includes(b.place) ? b.place.split(',')[0] : '', b.date].filter(Boolean).join(', ');
    cardText.textContent = letter?.paragraphs?.[0] || b.sides?.[sideFor(b.id)] || ''; cardText.classList.toggle('quote', !!letter);
    cardNote.textContent = !up ? TEXT.allWon : b.whatIf ? TEXT.whatIf : ''; cardNote.hidden = !cardNote.textContent;
    onward.textContent = `${wonAny(b) ? TEXT.replay : battles().some(wonAny) ? TEXT.goOn : TEXT.begin} ${b.name}`;
    const box = (e) => e.getBoundingClientRect(), all = box(war), key = `${chapter}|${all.width}x${all.height}|${battles().map((x) => +wonAny(x)).join('')}`;
    if (key === shownWar) return;
    shownWar = key;
    warMap.show(battles().map((x) => { const main = chapterOf(x).id === chapter; return { at: x.at || PLACES[x.id], el: main ? pins[x.id].pin : pins[x.id].dot, main, done: wonAny(x) }; }),
      { left: box(chapterList).right - all.left, right: box(warCard).left - all.left, top: box(war.querySelector('.m-title')).bottom - all.top - 14, bottom: all.height },
      [war.querySelector('.m-title'), ...chapterList.children, warCard, links].map((e) => { const r = box(e); return [r.left - all.left - 14, r.top - all.top - 6, r.right - all.left + 14, r.bottom - all.top + 6]; }));
  }
  new ResizeObserver(() => { if (at === 'war') refreshWar(); }).observe(war);

  // --- the map of one battle
  const table = el('div', 'm-table',
    el('div', 'm-left', button('m-back', TEXT.war, () => { go2('war'); onward.focus({ preventScroll: true }); }), el('header', '', name, when), mail, sideRow),
    el('div', 'm-slip', title, lead, soldiers, levels, modes, go));
  table.querySelector('.m-back').insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H5m6-7l-7 7 7 7"/></svg>');
  function go2(where) { at = where; war.hidden = at !== 'war'; table.hidden = at !== 'battle'; refresh(); refreshWar(); }
  function openBattle(id) { pick.battle = id; pick.side = sideFor(id); chapter = chapterOf(battle()).id; go2('battle'); go.focus({ preventScroll: true }); }
  const root = el('div', 'ui-screen ui-menu', war, table, links, sheet);
  // No <form>: sandboxed previews block form submission. Enter on a choice still starts the battle.
  root.onkeydown = (e) => {
    if (e.key === 'Escape') { if (!sheet.hidden) { close(); e.stopPropagation(); } else if (at === 'battle') { go2('war'); onward.focus({ preventScroll: true }); } }
    if (e.key === 'Enter' && !e.repeat && e.target.type === 'radio' && sheet.hidden) { e.preventDefault(); if (at === 'war') openBattle(offer().id); else begin(); }
  };

  let shownSide = '', shownMap = '';
  function refresh() {
    const b = briefing(), now = battle();
    root.querySelectorAll('.m-left input,.m-levels input').forEach((i) => { i.checked = Object.values(pick).includes(i.value); });
    const lone = Object.keys(now?.sides || {}).length === 1, letter = story();
    name.textContent = now?.name || ''; when.textContent = b ? [b.place, b.date].filter(Boolean).join(', ') : now?.date || '';
    sideRow.hidden = lone; mail.hidden = !lone; if (lone) mail.replaceChildren(...(letter ? letterPage(letter) : [el('p', '', now.sides[pick.side])]));
    brief.hidden = at === 'war'; post.hidden = at === 'war' || !letter || lone;
    for (const id of ['poland', 'germany']) orders[id].textContent = now?.sides?.[id] || '';
    const best = holding() && ctx.missions?.record?.(pick.battle, pick.difficulty), step = saved();
    soldiers.hidden = now?.kind === 'escape';
    title.textContent = b?.title || ''; lead.textContent = holding() ? `${TEXT.holdout}${best ? ` ${TEXT.record}: ${best.text}.` : ''}` : b?.orders?.[0] || '';
    modeCards.forEach((c) => { c.hidden = !endless(); }); fresh.hidden = !step; modes.hidden = [...modes.children].every((c) => c.hidden);
    go.textContent = step ? `${TEXT.resumeFrom}: ${step.label}` : now?.kind === 'escape' ? TEXT.startQuiet : TEXT.start;
    if (shownSide !== pick.side) {
      shownSide = pick.side;
      soldiers.replaceChildren(...kits().map((k) => {
        const src = art.gun(k.weapons[0]), name = ctx.weapons.DEFS?.[k.weapons[0]]?.name || '';
        return card('m-kit', 'ui-kit', 'kit', k.id, el('b', '', k.name), src ? Object.assign(el('img'), { src, alt: name, title: name }) : el('span', '', name));
      }));
    }
    if (at !== 'battle') return;
    const key = `${pick.battle}|${pick.side}`;
    if (shownMap !== key || map.root.parentNode !== table) { shownMap = key; map.set(pick.battle, pick.side, now?.kind === 'escape' ? 'none' : 'plan', attacker(pick.battle)); }
    if (map.root.parentNode !== table) table.prepend(map.root);
  }
  return {
    root, refresh, sideFor, attacker, focusStart: () => (at === 'war' ? onward : go).focus({ preventScroll: true }),
    // After a battle the menu opens where it was left; toMap() sends it to the map of the war.
    toMap() { at = 'war'; chapter = ''; },
    shown() { go2(at); },
    choose(id) { wish = pick.side = id; pick.side = sideFor(pick.battle); refresh(); },
    closeSlip() { sheet.hidden = true; },
    update() { film.hidden = !ctx.intro; films.hidden = !ctx.films; },
  };
}
