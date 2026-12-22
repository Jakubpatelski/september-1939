// The opening film: September 1939, one soldier's story, the victims, and the end of the war. See README.md.
import { LENGTH, LINES } from './timeline.js';
import { createPhotos, CREDITS } from './photos.js';
import { createReel } from './reel.js';
import { FONT_CSS } from './fonts.js';
import { createSheets } from './sheets.js';
import { SOUND } from './sound.js';

const CSS = FONT_CSS + `
.intro{position:fixed;inset:0;z-index:30;overflow:hidden;color:#ece7d8;font:400 clamp(17px,2.25vmin,27px)/1.45 "Sofia Semi","Arial Narrow",sans-serif;background:transparent;user-select:none;-webkit-user-select:none}
.intro *{box-sizing:border-box}.intro [hidden]{display:none!important}
.intro canvas{position:absolute;inset:0;width:100%;height:100%}
.intro button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;text-align:left}
.intro :focus-visible{outline:3px solid #f0c75e;outline-offset:4px}
.intro h1,.intro p{margin:0}
.intro-card{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;gap:1.35em;padding:0 clamp(28px,7.4vw,140px);background:linear-gradient(90deg,rgba(12,15,14,.9),rgba(12,15,14,.45) 60%,rgba(12,15,14,.12))}
.intro-card h1{font:600 clamp(50px,7.4vw,112px)/1 Poltawski,Georgia,serif;letter-spacing:-.015em}
.intro-card p{max-width:46ch;color:#d3d5c7}
.intro-acts{display:flex;flex-wrap:wrap;gap:14px 28px;align-items:center;margin-top:8px}
.intro .main{background:#d5dacb;color:#1f2622;font-weight:600;font-size:1.1em;padding:.65em 1.05em;border-radius:2px}
.intro .main:hover{background:#eef1e6}
.intro .side{padding:12px 2px;border-bottom:1px solid #a9b3a4;font-size:1.05em}
.intro .side:hover{border-color:#fff;color:#fff}
.intro-sub{position:absolute;left:50%;transform:translateX(-50%);bottom:0;width:min(1120px,calc(100% - 170px));display:flex;align-items:center;justify-content:center;text-align:center;text-wrap:balance;font-size:clamp(15px,2.75vmin,28px);line-height:1.25;color:#f3efe2;text-shadow:0 1px 3px #000}
.intro-skip{position:absolute;right:22px;bottom:max(0px,calc(4.6vh - 21px));padding:9px 12px!important;color:#c9ccbe!important;font-size:17px!important}
.intro-skip:hover{color:#fff!important;text-decoration:underline;text-underline-offset:4px}
.intro-credits{position:absolute;left:clamp(28px,7.4vw,140px);bottom:1.1em;right:2em;font-size:.72em;color:#c3c7b8}
.intro-credits summary{cursor:pointer;width:max-content;padding:4px 0}.intro-credits[open]{background:rgba(8,11,10,.94);padding:14px 18px;max-height:62vh;overflow:auto;left:clamp(12px,6vw,120px)}
.intro-credits ul{margin:8px 0 0;padding:0;list-style:none;columns:26em 2;column-gap:2.5em}.intro-credits li{margin:0 0 5px;break-inside:avoid}
`;

const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter((k) => k != null)); return e; };

export function create(ctx) {
  const style = el('style'); style.textContent = CSS; document.head.append(style);
  const photos = createPhotos(), reel = createReel(), sheets = createSheets(reel);
  let mode = 'off', t = 0; // off, card, film
  let hands = false; // true while a test or the video maker moves the clock itself
  let buffer = null, loading = null, ac = null, src = null, gain = null, startedAt = 0;

  const canvas = el('canvas'), c = canvas.getContext('2d');
  const button = (cls, label, fn) => { const b = el('button', cls, label); b.type = 'button'; b.onclick = fn; return b; };
  const subtitle = el('div', 'intro-sub'), skip = button('intro-skip', 'Skip (Esc)', () => finish());
  const watch = button('main', 'Watch the intro', () => play());
  const card = el('div', 'intro-card', el('h1', '', 'II World War'),
    el('p', '', 'A short film about what happened between 1939 and 1945. It tells of the crimes of Nazi Germany and of their victims.'),
    el('div', 'intro-acts', watch, button('side', 'Go to the menu', () => finish())),
    el('details', 'intro-credits', el('summary', '', 'Film and photo credits'), el('ul', '', ...CREDITS.map((s) => el('li', '', s)))));
  const root = el('div', 'intro', reel.video, canvas, subtitle, skip, card);
  root.hidden = true; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Introduction film');
  document.body.append(root);

  // --- sound ---------------------------------------------------------------
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  function load() {
    if (!AC || !SOUND) return Promise.resolve();
    return (loading ??= (async () => {
      const raw = atob(SOUND), bytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
      buffer = await new OfflineAudioContext(2, 1, 44100).decodeAudioData(bytes.buffer);
    })().catch((err) => console.warn('[intro] no sound:', err)));
  }
  const level = () => (ctx.settings?.volume ?? 0.8) / 0.8;
  function sound(from) {
    if (!ac || !buffer || src) return;
    src = ac.createBufferSource(); src.buffer = buffer; src.connect(gain);
    src.start(0, from); startedAt = ac.currentTime - from;
  }
  function silence(fade = 0.5) {
    const old = ac, s = src; if (!old) return;
    try { gain.gain.setTargetAtTime(0, old.currentTime, fade / 3); s?.stop(old.currentTime + fade * 1.5); } catch { /* not started */ }
    setTimeout(() => old.close?.().catch?.(() => {}), fade * 1500 + 200);
    ac = src = gain = null;
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) reel.stop(); if (!ac || mode === 'off') return; document.hidden ? ac.suspend().catch(() => {}) : ac.resume().catch(() => {}); });

  // --- flow ----------------------------------------------------------------
  function open() {
    if (mode !== 'off' || ctx.state !== 'menu') return;
    ctx.input?.clear?.(); if (ctx.ui?.root) ctx.ui.root.style.visibility = 'hidden';
    mode = 'card'; t = 0;
    root.hidden = false; card.hidden = false; skip.hidden = subtitle.hidden = true;
    load(); paint(0); setTimeout(() => watch.focus({ preventScroll: true }));
  }
  function play() {
    silence(0.1);
    mode = 'film'; t = 0; card.hidden = true; skip.hidden = subtitle.hidden = false; subtitle.textContent = '';
    document.activeElement?.blur?.();
    try { if (AC) { ac = new AC(); gain = ac.createGain(); gain.gain.value = level(); gain.connect(ac.destination); ac.resume?.().catch?.(() => {}); } } catch (err) { console.warn('[intro] no sound:', err); ac = null; }
  }
  function finish() {
    if (mode === 'off') return;
    silence(0.8); reel.stop(); mode = 'off'; root.hidden = true; root.style.background = '';
    if (ctx.ui?.root) ctx.ui.root.style.visibility = '';
    ctx.events.emit('intro:done', {});
  }
  ctx.events.on('intro:play', () => { open(); if (mode === 'card') play(); });
  ctx.events.on('game:start', () => { if (mode !== 'off') { silence(0.2); reel.stop(); mode = 'off'; root.hidden = true; if (ctx.ui?.root) ctx.ui.root.style.visibility = ''; } });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && mode === 'film') { e.preventDefault(); finish(); } });

  // --- picture ---------------------------------------------------------------
  let shownLine = null;
  function paint(time) {
    if (mode === 'card') reel.sync(0, true); else reel.sync(time, hands);
    const W = innerWidth, H = innerHeight, dpr = Math.min(globalThis.devicePixelRatio || 1, 2, 2560 / W), pw = Math.round(W * dpr), ph = Math.round(H * dpr);
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, pw, ph);
    const unit = Math.min(pw / 1600, ph / 900), ox = (pw - 1600 * unit) / 2, oy = (ph - 900 * unit) / 2;
    c.setTransform(unit, 0, 0, unit, ox, oy);
    c.fillStyle = '#0b0e0d'; c.fillRect(-ox / unit, -oy / unit, pw / unit, ph / unit);
    if (mode === 'card') photos.cover(c, 1600 + (2 * ox) / unit); else sheets(c, time, 1600 + (2 * ox) / unit, 900 + (2 * oy) / unit, unit, photos);
    c.setTransform(1, 0, 0, 1, 0, 0);
    // Film bars; subtitles sit on the lower one.
    const bar = Math.round(Math.max(oy, ph * 0.092)), black = 1 - Math.min(1, Math.max(0, (time - 0.4) / 2.6));
    c.fillStyle = '#060807'; c.fillRect(0, 0, pw, bar); c.fillRect(0, ph - bar, pw, bar);
    subtitle.style.height = `${bar / dpr}px`;
    if (mode === 'film' && black > 0) { c.fillStyle = `rgba(6,8,7,${black})`; c.fillRect(0, 0, pw, ph); }
    const line = mode === 'film' ? LINES.find(([, a, d]) => time > a - 0.15 && time < a + d + 0.55) : null;
    if (line !== shownLine) { shownLine = line; subtitle.textContent = line ? line[3] : ''; }
  }

  function update(dt) {
    if (mode === 'off') return;
    if (mode === 'card') { paint(0); return; }
    if (mode === 'film' && !hands && ac && !src && buffer && ac.state === 'running') sound(t);
    t += dt;
    // The sound leads. Without sound the film simply runs on its own clock.
    if (src && ac?.state === 'running') { const s = ac.currentTime - startedAt; if (Math.abs(s - t) > 0.06) t = s; }
    if (t >= LENGTH && !hands) { finish(); return; }
    paint(t);
  }

  return {
    get active() { return mode !== 'off'; }, open, update, play, finish,
    reset() {},
    // For making the video file: jump straight to a frame.
    get time() { return t; }, set time(v) { hands = true; silence(0.05); t = v; }, get mode() { return mode; }, get footage() { return reel.video; },
  };
}
