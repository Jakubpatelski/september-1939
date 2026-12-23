// What lies over the picture during a scene: film bars, eyelids, fades, subtitles and the way to skip.
import { TEXT } from '../ui/theme.js';

const CSS = `
.end-scene{position:fixed;inset:0;z-index:11;overflow:hidden;opacity:1;font:400 16px/1.35 "Sofia Semi","Arial Narrow",sans-serif;cursor:pointer;user-select:none;-webkit-user-select:none}
.end-scene[hidden]{display:none}
.end-scene .bar{position:absolute;left:0;right:0;height:9vh;background:#000} .end-scene .bar.t{top:0} .end-scene .bar.b{bottom:0}
.end-scene .lid{position:absolute;left:-15%;right:-15%;height:75%;background:#050302;filter:blur(18px)} .end-scene .lid.t{top:-22%;border-radius:0 0 50% 50%/0 0 24% 24%} .end-scene .lid.b{bottom:-22%;border-radius:50% 50% 0 0/24% 24% 0 0}
.end-scene .black{position:absolute;inset:0;background:#000}
.end-scene .say{position:absolute;left:50%;bottom:calc(9vh + 18px);transform:translateX(-50%);display:grid;gap:4px;justify-items:center;width:max-content;max-width:86vw}
.end-scene .say p{margin:0;padding:4px 12px 5px;background:#eceadbf0;color:#1f2622;font-size:clamp(16px,1.5vw,22px);line-height:1.25}
.end-scene .say b{margin-right:.6em;color:#b5231c} .end-scene .say .own b{color:#1f4fa3}
.end-scene button{position:absolute;right:18px;bottom:calc(4.5vh - 17px);height:34px;padding:0 10px;border:0;background:none;color:#e6dfcacc;font:inherit;cursor:pointer}
.end-scene button:hover{color:#fff} .end-scene button:focus-visible{outline:2px solid #c98a00}`;
const SKIP_KEYS = new Set(['Space', 'Enter', 'Escape']);
const NO_SKIP = 1.5; // seconds: a finger still on the trigger must not skip the scene

export function createOverlay(ctx, skip) {
  const el = (tag, cls, text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
  const root = el('div', 'end-scene'), style = el('style', '', CSS), top = el('div', 'lid t'), bottom = el('div', 'lid b'), black = el('div', 'black'), says = el('div', 'say'), button = el('button', '', TEXT.skip);
  button.type = 'button'; button.tabIndex = -1;
  root.append(top, bottom, black, el('div', 'bar t'), el('div', 'bar b'), says, button);
  root.hidden = true;
  document.head.append(style); document.body.append(root);
  let own = 'poland', age = 0;
  // Each runs from where it is to its goal in so many seconds.
  const slide = (v) => ({ v, goal: v, rate: 0, to(goal, seconds) { this.goal = goal; if (seconds > 0) this.rate = Math.abs(goal - this.v) / seconds; else this.v = goal; }, step(dt) { const d = this.goal - this.v; this.v += Math.sign(d) * Math.min(Math.abs(d), this.rate * dt); } });
  const lids = slide(1), dark = slide(0);

  const tryToSkip = (e) => { if (root.hidden) return; e.preventDefault(); e.stopPropagation(); if (age > NO_SKIP) skip(); };
  root.addEventListener('click', tryToSkip);
  addEventListener('keydown', (e) => { if (SKIP_KEYS.has(e.code) && !e.repeat) tryToSkip(e); }, true);

  function draw() {
    top.style.transform = `translateY(${-lids.v * 100}%)`; bottom.style.transform = `translateY(${lids.v * 100}%)`;
    top.hidden = bottom.hidden = lids.v >= 1; black.style.opacity = dark.v; button.hidden = age < NO_SKIP;
  }
  return {
    open(side) { own = side; age = 0; lids.to(1, 0); dark.to(0, 0); dark.to(1, 0.5); says.replaceChildren(); root.hidden = false; draw(); },
    close() { root.hidden = true; says.replaceChildren(); },
    eyes(open, seconds) { lids.to(open, seconds); },
    black(on, seconds) { dark.to(on ? 1 : 0, seconds); },
    say(side, { english, seconds }) {
      if (ctx.settings?.subtitles === false) return;
      if ([...says.children].some((p) => p.words === english)) return; // two men shouting the same
      const p = el('p', side === own ? 'own' : ''); p.append(el('b', '', TEXT.speaker[side]), english);
      p.left = seconds + 1; p.words = english; says.append(p);
      while (says.children.length > 2) says.firstChild.remove();
    },
    update(dt) { age += dt; lids.step(dt); dark.step(dt); for (const p of [...says.children]) if ((p.left -= dt) <= 0) p.remove(); draw(); },
  };
}
