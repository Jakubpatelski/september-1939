// Layout of the screens. Colours and fonts come from theme.js.
// "12u" is 12 layout units: about 10 px each at 1440 x 810, smaller in a small window.
import { FONT_CSS } from './fonts.js';
import { COLORS, FONTS } from './theme.js';

const vars = Object.entries(COLORS).map(([k, v]) => `--${k}:${v}`).join(';');
const units = (css) => css.replace(/(-?\d*\.?\d+)u\b/g, 'calc(var(--u)*$1)');

export const CSS = FONT_CSS + units(`
.ui{${vars};--u:clamp(6.7px,min(.6944vw,1.2346vh),13px);--read:max(1.8u,14px);--shade:0 .2u .4u #1f262240,0 1u 2.4u #1f262238;
  position:fixed;inset:0;z-index:10;overflow:hidden;pointer-events:none;color:var(--ink);
  font:400 var(--read)/1.35 ${FONTS.text};font-variant-numeric:tabular-nums;user-select:none;-webkit-user-select:none}
.ui *{box-sizing:border-box}
.ui [hidden]{display:none!important}
.ui h1,.ui h2,.ui p,.ui dl,.ui dd,.ui ul,.ui fieldset,.ui legend{margin:0;padding:0;border:0;min-width:0}
.ui button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;text-align:left}
.ui :focus-visible{outline:3px solid var(--focus);outline-offset:3px}
.ui h1,.ui h2,.ui b{font-weight:600;font-family:${FONTS.title}}
.ui-screen{position:absolute;inset:0;pointer-events:auto}
.ui .ui-go{display:block;background:var(--ink);color:var(--card);font:600 max(2.8u,20px)/1 ${FONTS.title};padding:1.5u 2.2u;min-height:44px}
.ui .ui-go:hover{background:#36413b}

/* The map */
.ui-map{position:absolute;inset:0;background:var(--map);overflow:hidden}
.ui-map canvas,.ui-map svg{position:absolute;top:0;left:-12%;width:112%;height:100%;object-fit:cover}
.ui-map path{fill:none;stroke-width:9;stroke-linecap:round;stroke-linejoin:round;opacity:.88;stroke-dasharray:1;animation:ui-draw .7s cubic-bezier(.4,0,.3,1) backwards}
.ui-map path.tip{animation-duration:.18s} .ui-map .own{stroke:var(--own)} .ui-map .foe{stroke:var(--enemy)}
@keyframes ui-draw{from{stroke-dashoffset:1}}

/* Cards you can choose */
.m-card{position:relative;display:block;cursor:pointer;background:#eceadbd9;border:1px solid #1f262266}
.m-card input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer}
.m-card:hover{background:var(--card);border-color:var(--ink)} .m-card:has(:checked){background:var(--chosen);border-color:var(--own)}
.m-card:has(:focus-visible){outline:3px solid var(--focus);outline-offset:3px}
.m-card .ring{position:absolute;left:-1u;top:-.8u;width:calc(100% + 2u);height:calc(100% + 1.6u);overflow:visible;pointer-events:none}
.m-card .ring path{fill:none;stroke:var(--own);stroke-width:4;stroke-linecap:round;stroke-dasharray:1;stroke-dashoffset:1;opacity:0}
.m-card :checked~.ring path{opacity:.88;stroke-dashoffset:0;transition:stroke-dashoffset .5s ease-out}
.m-card .tick{position:absolute;right:.9u;top:.9u;width:2u;height:2u;opacity:0;pointer-events:none} .m-card .tick path{fill:none;stroke:var(--own);stroke-width:4;stroke-linecap:round;stroke-linejoin:round}
.m-card :checked~.tick{opacity:1}
.m-card b{display:block} .m-card span{display:block}

/* Menu */
.m-left{position:absolute;left:4.4u;top:3.4u;bottom:3.4u;width:39u;display:flex;flex-direction:column;pointer-events:none} .m-left>*{pointer-events:auto}
.m-left h1{font-size:6.6u;line-height:1;white-space:nowrap}
.m-title{display:flex;align-items:flex-end;gap:1.6u;width:max-content} .ui .m-credit{background:#eceadbe6;padding:.2u .8u .3u;margin-bottom:.5u;font-size:max(1.5u,13px);line-height:1.3;white-space:nowrap}
.m-battles{display:flex;gap:1.6u;margin-top:2.4u;width:max-content;min-width:100%} .m-battle{flex:1 0 auto;white-space:nowrap}
.m-battle .m-in{padding:1u 3.4u 1.1u 1.4u} .m-battle b{font-size:max(2.3u,17px);line-height:1.15} .m-battle span{line-height:1.2}
.m-sides{flex:1;display:flex;flex-direction:column;justify-content:space-between;padding-top:4u}
.m-side .m-in{padding:1.3u 2.2u 1.7u} .m-side b{font-size:6.6u;line-height:1.05} .m-side span{margin-top:.4u;line-height:1.25} .m-side .tick{width:3.2u;height:3.2u;right:1.6u;top:1.6u}
.m-slip{position:absolute;right:5u;top:3.6u;width:43u;background:var(--card);box-shadow:var(--shade);padding:2.6u 2.8u 2.8u;transform:rotate(1deg)}
.m-slip h2{font-size:max(2.9u,20px);line-height:1.1} .ui .m-lead{margin:.7u 0 1.8u;line-height:1.3}
.m-kits{display:grid;grid-template-columns:1fr 1fr;gap:1.4u}
.m-kit .m-in{padding:.9u 1.2u 1u;height:10.4u;display:flex;flex-direction:column;justify-content:space-between} .m-kit b{font:600 var(--read)/1.2 ${FONTS.text}}
.m-kit img{display:block;width:100%;height:5.6u;object-fit:contain} .m-kit .ring{left:-1.1u;top:-1u;width:calc(100% + 2.2u);height:calc(100% + 2u)}
.m-levels{display:grid;grid-template-columns:repeat(3,1fr);gap:1.4u;margin:1.8u 0}
.m-level .m-in{padding:.5u;min-height:max(4.4u,34px);display:grid;place-items:center} .m-level .ring{left:-.4u;top:-.4u;width:calc(100% + .8u);height:calc(100% + .8u)} .m-level .tick{width:1.6u;height:1.6u;right:.5u;top:50%;transform:translateY(-50%)}
.m-level :checked~.m-in{font-weight:600} .ui .m-modes .m-link{padding:0;text-align:center}
.m-slip .ui-go{width:100%}
.m-links{position:absolute;right:5u;bottom:2.4u;display:flex;gap:.6u;background:var(--card);box-shadow:var(--shade)}
.ui .m-link{padding:0 1.5u;min-height:max(4.4u,34px);font-weight:600;white-space:nowrap} .ui .m-link:hover{background:var(--chosen);text-decoration:underline;text-underline-offset:.4u}
.m-page{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) rotate(-.6deg);width:min(74u,calc(100% - 32px));max-height:calc(100% - 32px);background:var(--card);box-shadow:var(--shade),0 0 0 200vmax #1f262273;padding:3.4u 4u 3u;display:flex;flex-direction:column;gap:2u}
.m-page-body{overflow:auto;min-height:0} .m-page h2{font-size:4u;line-height:1.1;margin-bottom:1.2u} .m-page .ui-go{align-self:flex-start}
.m-page p{margin-bottom:1.1u;max-width:68ch} .m-page .m-where{margin-bottom:.2u;font-weight:600} .m-page .m-where+p:not(.m-where){margin-top:1.4u} .m-page ul{padding-left:2.2u}
.ui-keys{display:grid;grid-template-columns:auto 1fr;gap:.5u 3u} .ui-keys dd{font-weight:600}
.ui-set{display:grid;gap:1.6u;max-width:42u}
.ui-set>label{display:grid;grid-template-columns:1fr auto;gap:.4u;align-items:center}
.ui-set input[type=range]{grid-column:1/-1;width:100%;margin:0;accent-color:var(--own)} .ui-set input[type=checkbox]{width:22px;height:22px;margin:0;accent-color:var(--own)}
.ui .ui-set .ui-small{margin:-1u 0 0;font-size:max(1.6u,14px)}
.ui-pick legend{margin-bottom:.6u!important} .ui-seg{display:flex;gap:1u}
.ui-seg label{position:relative;flex:1;cursor:pointer;text-align:center} .ui-seg input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer}
.ui-seg span{display:block;padding:.8u;border:1px solid #1f262266} .ui-seg input:checked+span{background:var(--own);border-color:var(--own);color:#fff;font-weight:600} .ui-seg input:focus-visible+span{outline:3px solid var(--focus);outline-offset:2px}

/* Pause and end: the same paper */
.ui-over{background:rgba(31,38,34,.45)}
.ui-sheet{position:absolute;left:5u;top:50%;transform:translateY(-50%) rotate(-.6deg);width:46u;max-height:calc(100% - 28px);overflow:auto;background:var(--card);box-shadow:var(--shade);padding:3u 3.4u;display:flex;flex-direction:column;gap:1.7u}
.ui-end .ui-sheet{overflow:hidden} .ui-sheet>*{flex:none} .ui-sheet>.ui-read{flex:0 1 auto;min-height:0;overflow:auto;display:grid;gap:1.7u;padding-right:1u}
.ui-sheet footer{display:grid;gap:.9u;justify-items:start}
.ui-title{font-size:5.4u;line-height:1}
.ui-sub{margin-top:.8u!important}
.ui .ui-act{padding:.5u 0;min-height:36px;font-weight:600} .ui .ui-act:hover{text-decoration:underline;text-underline-offset:.4u}
.ui-acts{display:flex;flex-wrap:wrap;gap:0 3u}
.ui details summary{cursor:pointer;font-weight:600;padding:.8u 0} .ui details[open]>:last-child{padding:.6u 0 1.2u}
.ui-goals{list-style:none;display:grid;gap:.4u} .ui-goals .done{opacity:.6;text-decoration:line-through}
.ui-tally{display:grid;grid-template-columns:1fr auto} .ui .ui-tally dt,.ui .ui-tally dd{padding:.5u 0;border-bottom:1px solid #1f262240} .ui .ui-tally dd{font-weight:600;text-align:right}
.ui-history{font-size:max(1.6u,13px)}
.ui-finale{border-left:.4u solid var(--own);padding-left:1.4u} .ui-finale b{font-size:max(2u,15px)} .ui-finale p{margin-top:.4u}
.ui .ui-end .ui-go{align-self:flex-start} .ui .ui-go:disabled{opacity:.7}

/* Battle screen: straight paper cards, big numbers */
.ui-hud{position:absolute;inset:0}
.ui-hud>*{position:absolute}
.ui-orders,.ui-status,.ui-arms,.ui-take{background:var(--card);box-shadow:var(--shade)}
.ui-cross{left:50%;top:50%}
.ui-cross i{position:absolute;background:#fff;box-shadow:0 0 0 1px #0009}
.ui-cross i:nth-child(1),.ui-cross i:nth-child(2){width:2px;height:9px;left:-1px}
.ui-cross i:nth-child(3),.ui-cross i:nth-child(4){height:2px;width:9px;top:-1px}
.ui-hit{left:50%;top:50%;width:44px;height:44px;margin:-22px;opacity:0;overflow:visible}
.ui-hit path{stroke:#fff;stroke-width:2.6;fill:none;filter:drop-shadow(0 0 1px #000)}
.ui-hit.head path{stroke:#ffd76a;stroke-width:3.4}
.ui-hit.kill path{stroke:#ff6a5c;stroke-width:4.5}
.ui-hurt{inset:0;opacity:0;background:radial-gradient(ellipse at center,transparent 45%,rgba(120,14,8,.8) 115%)}
.ui-from{left:50%;top:50%;width:0;height:0;opacity:0}
.ui-from svg{position:absolute;left:-90px;top:-190px;width:180px;height:60px;overflow:visible}
.ui-orders{left:2.4u;top:2u;padding:1.1u 1.7u 1.2u;max-width:36u;display:grid;gap:.3u}
.ui-orders>div{line-height:1.25} .ui-orders>.lead{font:600 max(2.1u,15px)/1.2 ${FONTS.title}} .ui-orders .done{display:none}
.ui-bar{height:1.3u;background:#1f26222e;border-radius:1u;overflow:hidden} .ui-bar i{display:block;height:100%;background:var(--own);transform-origin:left;border-radius:1u}
.ui-orders .ui-bar{height:.6u;margin-top:.6u;width:22u}
.ui-clock{left:50%;top:2u;transform:translateX(-50%);display:flex;align-items:baseline;gap:2u;background:var(--card);box-shadow:var(--shade);padding:.7u 1.7u .8u;white-space:nowrap;font:600 max(2.6u,18px)/1.1 ${FONTS.title}}
.ui-clock time{order:-1} .ui-clock small{font:400 max(1.6u,13px)/1 ${FONTS.text};margin-left:.7u} .ui-clock .own{color:var(--own)} .ui-clock .foe{color:var(--enemy)}
.ui-feed{right:2.4u;top:2u;display:grid;gap:.5u;justify-items:end}
.ui-feed p{display:flex;align-items:center;gap:1u;background:#eceadbe6;padding:.35u 1.1u;transition:opacity .4s;white-space:nowrap;line-height:1.3}
.ui-feed p.me{background:var(--chosen);font-weight:600;box-shadow:inset 0 0 0 2px var(--ink)} .ui-feed img{width:8u;height:2.2u;object-fit:contain}
.ui-feed .own{color:var(--own)} .ui-feed .foe{color:var(--enemy)} .ui-feed small{font-size:max(1.5u,12px)}
.ui-status{left:2.4u;bottom:2.4u;padding:.9u .9u 1u}
.ui-status canvas{display:block;width:19u;height:19u}
.ui-health{display:flex;align-items:center;gap:1u;margin-top:.8u} .ui-health b{font-size:max(3.4u,24px);line-height:1;min-width:1.9em}
.ui-health .ui-bar{flex:1} .ui-health.low{color:var(--enemy)} .ui-health.low .ui-bar i{background:var(--enemy)}
.ui-arms{right:2.4u;bottom:2.4u;padding:.5u 1.2u .6u;display:flex;align-items:center;gap:1.6u;white-space:nowrap}
.ui-count{font:600 max(1.9u,15px)/1 ${FONTS.title}} .ui-count b{font-size:max(3.6u,27px);margin-right:.5u} .ui-count span:not(:empty)::before{content:"/ ";opacity:.6} .ui-count b.low{color:var(--enemy)}
.ui-bombs{display:flex;align-items:center;gap:.5u} .ui-bombs b{font-size:max(2.2u,17px);line-height:1} .ui-bombs svg{display:block;height:max(2.1u,16px)} .ui-bombs.none{opacity:.4}
.ui .ui-gun{font-weight:600}
.ui-note{left:50%;top:14%;transform:translateX(-50%);width:max-content;max-width:min(64u,calc(100vw - 80u));background:var(--card);box-shadow:var(--shade);padding:1u 2.2u 1.2u;opacity:0;transition:opacity .25s;text-align:center;border-top:.5u solid var(--ink)}
.ui-note span{display:block;font:600 max(2.7u,18px)/1.15 ${FONTS.title}} .ui-note small{display:block;font-size:var(--read);line-height:1.25;margin-top:.3u} .ui-note small:empty{display:none}
.ui-note[data-tone=good]{border-color:var(--own)} .ui-note[data-tone=bad],.ui-note[data-tone=warning]{border-color:var(--enemy)}
.ui-hint{left:50%;bottom:12%;transform:translateX(-50%);background:var(--ink);color:var(--card);font-weight:600;padding:.6u 1.4u;white-space:nowrap}
.ui-take{left:50%;bottom:7%;transform:translateX(-50%);display:flex;align-items:center;gap:1.6u;padding:1u 1.8u 1u 1u;white-space:nowrap}
.ui-take kbd{display:grid;place-items:center;width:4.6u;height:4.6u;background:var(--ink);color:var(--card);font:600 max(2.8u,18px)/1 ${FONTS.text}}
.ui-take b{display:block;font-size:max(2.2u,16px);line-height:1.1} .ui-take span{display:block;line-height:1.2} .ui-take span:empty{display:none} .ui-take img{width:12u;height:4u;object-fit:contain}
.ui-subs{left:50%;bottom:max(17%,92px);transform:translateX(-50%);width:max-content;max-width:min(70u,calc(100vw - 250px));display:grid;gap:.4u;justify-items:center}
.ui .ui-subs p{background:#eceadbf0;padding:.4u 1.2u .5u;font-size:max(2u,15px);line-height:1.25;text-wrap:balance} .ui-subs.one p:not(:last-child){display:none}
.ui-subs i{display:inline-block;width:.55em;height:.55em;margin-right:.55em} .ui-subs .foe i{transform:rotate(45deg)} .ui-subs b{font-family:inherit;margin-right:.6em}
.ui-subs .own i{background:var(--own)} .ui-subs .foe i{background:var(--enemy)} .ui-subs .civil i{border:.14em solid var(--ink);border-radius:50%} .ui-subs .own b{color:var(--own)} .ui-subs .foe b{color:var(--enemy)}
.ui-gain{right:2.4u;opacity:0;transition:opacity .2s;display:grid;gap:.4u;justify-items:end} .ui-gain span{background:var(--own);color:#fff;font-weight:600;font-size:max(2.2u,15px);line-height:1;padding:.7u 1.2u}
.ui-nade{left:50%;top:50%} .ui-nade b{position:absolute;transform:translate(-50%,-50%);font:600 max(1.8u,14px)/1 ${FONTS.text};background:var(--enemy);color:#fff;padding:.5u .9u}
.ui-nade i{position:absolute;width:0;height:0} .ui-nade i::before{content:"";position:absolute;left:-9px;top:-58px;border:9px solid transparent;border-bottom:14px solid #ff6a5c;border-top:0}
.ui-goal{position:absolute;left:0;top:0;width:0;height:0;will-change:transform}
.ui-goal i{position:absolute;left:-.9u;top:-.9u;width:1.8u;height:1.8u;background:var(--card);border:.4u solid var(--own);border-radius:50%}
.ui-goal span{position:absolute;left:0;top:0;transform:translate(-50%,1.6u);white-space:nowrap;background:var(--card);font-weight:600;font-size:max(1.5u,12.5px);line-height:1;padding:.4u .8u}
.ui-goal i.part{background:conic-gradient(var(--own) var(--part),var(--card) 0)}
.ui-goal.losing i{border-color:var(--enemy)} .ui-goal.losing i.part{background:conic-gradient(var(--enemy) var(--part),var(--card) 0);transform:scale(1.35)} .ui-goal.losing span{background:var(--enemy);color:#fff}
.ui-goal.side i{border-radius:0;transform:scale(.75) rotate(45deg)} .ui-goal.side span{transform:translate(-50%,calc(-100% - 1.6u))} .ui-hint.tip{background:var(--card);color:var(--ink)}
.ui-dead{inset:0;display:grid;place-content:center;justify-items:center;text-align:center;background:rgba(31,38,34,.5)}
.ui-dead h2{font-size:5.4u;line-height:1;background:var(--card);padding:1.6u 2.6u 1.4u} .ui-dead p{background:var(--card);width:100%;padding:0 2u .8u} .ui-dead p:empty{display:none}

@media (max-width:1100px),(max-height:600px){
  .m-left{left:2.4u;top:2u;bottom:2u;width:43u} .m-left h1{font-size:4.8u} .m-battles{margin-top:1.4u;gap:1.2u} .m-battles:has(>:nth-child(4)){display:grid;grid-template-columns:1fr 1fr;width:auto;gap:.9u 1.2u;margin-top:1u} .m-battle .m-in{padding:.6u 3.5u .7u .9u} .m-battle span{display:none}
  .m-sides{padding-top:2.4u} .m-side b{font-size:5.6u} .m-side .m-in{padding:.9u 1.6u 1.2u}
  .m-slip{right:2.4u;top:1.8u;width:49u;padding:1.6u 2u 1.8u;transform:none} .ui .m-lead{display:none} .m-kits{margin-top:1.2u;gap:1.2u} .m-kit .m-in{height:9.6u;padding:.6u 1u .7u} .m-kit img{height:4.8u}
  .m-levels{margin:1.4u 0;gap:1.2u} .m-links{right:2.4u;bottom:1.6u;max-width:49u;flex-wrap:wrap}
  .ui-sheet{left:2.4u} .ui-title{font-size:4.6u}
  .ui-orders{left:1.6u;top:1.4u;max-width:31vw} .ui-clock{top:1.4u;flex-direction:column;align-items:center;gap:.1u;padding:.5u 1.2u .6u}
  .ui-feed{right:1.6u;top:1.4u} .ui-feed p:nth-last-child(n+3){display:none} .ui-feed p{gap:.7u;font-size:13px} .ui-feed img{width:5.4u} .ui-feed small{display:none}
  .ui-note{top:15.2u;max-width:54vw}
  .ui-status{left:1.6u;bottom:1.6u} .ui-status canvas{width:15u;height:15u}
  .ui-arms{right:1.6u;bottom:1.6u}
  .ui-take img{display:none}
}
@media (prefers-reduced-motion:reduce){.ui *{animation:none!important;transition:none!important}}
`);
