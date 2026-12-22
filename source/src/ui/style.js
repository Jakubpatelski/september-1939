// Layout of the screens. Colours and fonts come from theme.js.
// "12u" is 12 layout units: about 10 px each at 1440 x 810, smaller in a small window.
import { FONT_CSS } from './fonts.js';
import { COLORS, FONTS } from './theme.js';

const vars = Object.entries(COLORS).map(([k, v]) => `--${k}:${v}`).join(';');
const units = (css) => css.replace(/(-?\d*\.?\d+)u\b/g, 'calc(var(--u)*$1)');

export const CSS = FONT_CSS + units(`
.ui{${vars};--u:clamp(6.7px,min(.6944vw,1.2346vh),13px);--nat:var(--poland);--natText:var(--paper);
  position:fixed;inset:0;z-index:10;overflow:hidden;pointer-events:none;color:var(--paper);
  font:400 1.8u/1.35 ${FONTS.text};font-variant-numeric:tabular-nums;user-select:none;-webkit-user-select:none}
.ui[data-side=germany]{--nat:var(--germanyDark)}
.ui *{box-sizing:border-box}
.ui [hidden]{display:none!important}
.ui h1,.ui h2,.ui p,.ui dl,.ui dd,.ui ul,.ui fieldset,.ui legend{margin:0;padding:0;border:0;min-width:0}
.ui button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;text-align:left}
.ui :focus-visible{outline:3px solid var(--warning);outline-offset:2px}
.ui h1,.ui h2,.ui b{font-weight:400;font-family:${FONTS.poster}}
.ui-screen{position:absolute;inset:0;pointer-events:auto}

/* Choices, shared by the menu and settings */
.ui-pick{display:block} .ui-pick legend{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.ui-seg{display:flex;flex-wrap:wrap;gap:.4u}
.ui-seg label{position:relative;cursor:pointer;white-space:nowrap}
.ui-seg input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer}
.ui-seg span{display:block;font:400 2.6u/1 ${FONTS.poster};padding:.9u 1.3u .7u}
.ui-seg input:not(:checked)+span:hover,.ui-seg label:hover input:not(:checked)+span{text-decoration:underline;text-underline-offset:.4u}
.ui-seg input:checked+span{background:var(--paper);color:var(--ink)}
.ui-seg input:focus-visible+span{outline:3px solid var(--warning);outline-offset:2px}

/* Menu: the diagonal runs from --t (top) to --b (bottom) */
.ui-menu{--bar:12u;background:var(--ink)}
.p-half{position:absolute;inset:0 0 var(--bar);cursor:pointer;transition:clip-path .5s cubic-bezier(.3,.8,.3,1)}
.p-half.poland{background:var(--poland);clip-path:polygon(0 0,50% 0,34% 100%,0 100%)}
.p-half.poland.on{clip-path:polygon(0 0,66% 0,50% 100%,0 100%)}
.p-half.germany{background:var(--germany);clip-path:polygon(66% 0,100% 0,100% 100%,50% 100%)}
.p-half.germany.on{clip-path:polygon(50% 0,100% 0,100% 100%,34% 100%)}
.p-band{position:absolute;inset:0;opacity:0;transition:opacity .35s}
.on>.p-band{opacity:1}
.poland .p-band{background:var(--paper);clip-path:polygon(49.4% 0,63.8% 0,47.6% 100%,15.2% 100%)}
.germany .p-band{background:var(--germanyBand);clip-path:polygon(52.4% 0,84.8% 0,50.6% 100%,36.2% 100%)}
.p-man{position:absolute;top:9u;height:96u;aspect-ratio:.7;transform:translateX(-50%);transition:left .5s cubic-bezier(.3,.8,.3,1)}
.p-man canvas{width:100%;height:100%;display:block}
.poland .p-man{left:33%} .poland.on .p-man{left:51.5%}
.germany .p-man{left:80%} .germany.on .p-man{left:52%}
.on>.p-man{top:3u;height:112u}
.p-top{position:absolute;left:4.4u;top:3u;display:flex;align-items:baseline;gap:1u 3.6u;flex-wrap:wrap}
.p-top h1{font-size:3.6u;line-height:1;white-space:nowrap}
.p-top nav{display:flex;gap:2.2u;font-weight:600}
.ui .p-link{padding:.5u 0} .ui .p-link:hover{text-decoration:underline;text-underline-offset:.4u}
.p-battles{position:absolute;left:4.4u;top:8.6u;display:flex;align-items:center;gap:1.6u}
.p-battles .ui-seg input:checked+span{background:var(--ink);color:var(--paper)}
.p-date{white-space:nowrap}
.p-side{position:absolute;cursor:pointer;color:var(--ink)}
.p-side input{position:absolute;opacity:0;pointer-events:none}
.p-side b{display:block;font-size:11u;line-height:.86}
.p-side:not(.on):hover b{text-decoration:underline;text-decoration-thickness:.6u;text-underline-offset:.8u}
.p-side input:focus-visible~b{outline:3px solid var(--warning);outline-offset:4px}
.p-side p{display:none}
.p-side.on p{display:block;width:fit-content;max-width:32u;margin-top:1u;background:var(--ink);color:var(--paper);padding:.9u 1.4u 1u;font-size:2u;line-height:1.25}
.p-side.poland{left:4.4u;top:15.4u} .p-side.germany{right:4u;top:3.6u}
.p-side.on{top:auto;bottom:calc(var(--bar) + 2.6u)}
.p-side.on b{font-size:21u;line-height:.8} .p-side.germany.on b{font-size:17u}
.p-bar{position:absolute;inset:auto 0 0;height:var(--bar);background:var(--ink);display:flex}
.p-picks{flex:1;display:flex;flex-wrap:wrap;align-content:center;align-items:center;gap:.7u 4u;padding-left:3.1u}
.ui .p-guns{flex-basis:100%;padding-left:1.3u;opacity:.8}
.ui .p-go{flex:none;background:var(--paper);color:var(--poland);font:400 5u/1 ${FONTS.poster};padding:0 4u 0 7u;clip-path:polygon(4u 0,100% 0,100% 100%,0 100%);white-space:nowrap}
.ui-menu[data-side=germany] .p-go{color:var(--germanyDark)}
.ui .p-go:hover{background:#fff} .ui .p-go:focus-visible{outline-offset:-6px;text-decoration:underline;text-underline-offset:.6u;text-decoration-thickness:.4u}
.p-slip{position:absolute;inset:0 auto 0 0;width:min(60u,100%);background:var(--ink);padding:4u 9u 3u 4.4u;display:flex;flex-direction:column;gap:2u;
  clip-path:polygon(0 0,100% 0,calc(100% - 7u) 100%,0 100%)}
.p-slip-body{flex:1;overflow:auto;min-height:0} .p-slip h2{font-size:5u;line-height:1;margin-bottom:1.4u}
.p-slip p{margin-bottom:1.1u} .p-slip .p-where{margin-bottom:.2u;font-weight:600} .p-slip .p-where+p:not(.p-where){margin-top:1.4u}
.p-slip ul{padding-left:2u} .p-slip .ui-go{align-self:flex-start}
.ui-keys{display:grid;grid-template-columns:auto 1fr;gap:.5u 2.4u} .ui-keys dd{font-weight:600}
.ui-set{display:grid;gap:1.6u;max-width:36u}
.ui-set legend{position:static;width:auto;height:auto;clip-path:none;margin-bottom:.6u!important}
.ui-set label:not(.ui-seg label){display:grid;grid-template-columns:1fr auto;gap:.4u}
.ui-set input[type=range]{grid-column:1/-1;width:100%;margin:0;accent-color:var(--poland)}
.ui-set input[type=checkbox]{width:2u;height:2u;margin:0;accent-color:var(--poland)}

/* Pause and end keep the battlefield in view */
.ui-over{background:rgba(23,25,27,.45)}
.ui-sheet{height:100%;width:min(54u,100%);overflow:auto;background:var(--ink);padding:4u 11u 3u 4.4u;display:flex;flex-direction:column;gap:2.2u;
  clip-path:polygon(0 0,100% 0,calc(100% - 8u) 100%,0 100%)}
.ui-end.won .ui-sheet{background:var(--nat)}
.ui-title{font-size:11u;line-height:.86}
.ui-sub{margin-top:1u!important;font-size:2u}
.ui .ui-go{background:var(--paper);color:var(--ink);font:400 3.4u/1 ${FONTS.poster};padding:1.3u 2u 1u}
.ui .ui-go:hover{background:#fff}
.ui .ui-act{font:400 2.4u/1 ${FONTS.poster};padding:.9u 0} .ui .ui-act:hover{text-decoration:underline;text-underline-offset:.4u}
.ui-acts{display:flex;flex-direction:column;align-items:flex-start}
.ui details summary{cursor:pointer;font:400 2.4u/1 ${FONTS.poster};padding:.9u 0} .ui details[open]>:last-child{padding:.8u 0 1.2u}
.ui-goals{list-style:none;display:grid;gap:.5u} .ui-goals .done{opacity:.65;text-decoration:line-through}
.ui-tally{display:grid;grid-template-columns:1fr auto;font-size:2u}
.ui .ui-tally dt,.ui .ui-tally dd{padding:.55u 0;border-bottom:1px solid #e9e2d055}
.ui .ui-tally dd{font-weight:600;text-align:right}
.ui-history{font-size:max(1.6u,12.5px)}

/* Battle screen */
.ui-hud{position:absolute;inset:0}
.ui-hud>*{position:absolute}
.ui-cross{left:50%;top:50%}
.ui-cross i{position:absolute;background:#fff;box-shadow:0 0 0 1px #0009}
.ui-cross i:nth-child(1),.ui-cross i:nth-child(2){width:2px;height:9px;left:-1px}
.ui-cross i:nth-child(3),.ui-cross i:nth-child(4){height:2px;width:9px;top:-1px}
.ui-hit{left:50%;top:50%;width:44px;height:44px;margin:-22px;opacity:0;overflow:visible}
.ui-hit path{stroke:#fff;stroke-width:2.6;fill:none;filter:drop-shadow(0 0 1px #000)}
.ui-hit.kill path{stroke:var(--warning);stroke-width:4.5}
.ui-hurt{inset:0;opacity:0;background:radial-gradient(ellipse at center,transparent 45%,rgba(120,14,8,.8) 115%)}
.ui-from{left:50%;top:50%;width:0;height:0;opacity:0}
.ui-from svg{position:absolute;left:-90px;top:-190px;width:180px;height:60px;overflow:visible}
.ui-orders{left:0;top:0;background:var(--paper);color:var(--ink);padding:1.8u 6u 1.5u 3u;max-width:44u;clip-path:polygon(0 0,100% 0,calc(100% - 3.4u) 100%,0 100%);display:grid;gap:.5u}
.ui-orders:empty{display:none}
.ui-orders>div{font-size:1.8u;line-height:1.2;font-weight:600} .ui-orders>.lead{font:400 2.7u/1 ${FONTS.poster}}
.ui-orders .done{display:none}
.ui-bar{height:1.8u;background:#17191b33} .ui-bar i{display:block;height:100%;background:var(--nat);transform-origin:left}
.ui-orders .ui-bar{height:.7u;margin-top:.7u;width:22u}
.ui-clock{left:50%;top:0;transform:translateX(-50%);display:flex;font:400 3.4u/1 ${FONTS.poster};white-space:nowrap}
.ui-clock>*{padding:1.2u 1.8u .9u;background:var(--ink)} .ui-clock .own{background:var(--nat)} .ui-clock .foe{background:var(--ink)}
.ui-clock small{font:600 1.6u/1 ${FONTS.text};margin-left:.8u}
.ui-feed{right:0;top:2.4u;display:grid;gap:.5u;justify-items:end}
.ui-feed p{display:flex;align-items:center;gap:1u;background:var(--ink);font:400 2u/1 ${FONTS.poster};padding:.9u 2.4u .7u 3.2u;clip-path:polygon(1.4u 0,100% 0,100% 100%,0 100%);transition:opacity .4s;white-space:nowrap}
.ui-feed p.me{background:var(--nat)} .ui-feed img{height:auto;width:8u;max-height:2.2u;object-fit:contain}
.ui-feed small{font:600 1.5u/1 ${FONTS.text}}
.ui-status{left:0;bottom:0;background:var(--paper);color:var(--ink);padding:2u 8.6u 1.6u 2.4u;clip-path:polygon(0 0,76% 0,100% 100%,0 100%)}
.ui-status canvas{display:block;width:19u;height:19u}
.ui-health{display:flex;align-items:center;gap:1.2u;margin-top:.9u} .ui-health b{font-size:4.6u;line-height:.9;min-width:6u}
.ui-health .ui-bar{width:14u} .ui-health.low{color:var(--enemy)} .ui-health.low .ui-bar i{background:var(--enemy)}
.ui-arms{right:0;bottom:0;background:var(--nat);padding:1.8u 2.8u 1.6u 12u;text-align:right;clip-path:polygon(9u 0,100% 0,100% 100%,0 100%);min-width:36u}
.ui-count{font:400 4.6u/1 ${FONTS.poster}} .ui-count b{font-size:12u;line-height:.8;margin-right:1.2u} .ui-count b.low{color:var(--warning)}
.ui-gunpic{display:block;width:21u;max-height:6u;object-fit:contain;object-position:right center;margin:1u 0 0 auto}
.ui-gun{font-weight:600;margin-top:.8u!important}
.ui-slots{display:flex;justify-content:flex-end;gap:1.6u;font-weight:600;font-size:1.7u;margin-top:.4u} .ui-slots .on{text-decoration:underline;text-underline-offset:.3u;text-decoration-thickness:2px}
.ui-note{left:50%;top:15%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;width:max-content;max-width:min(64u,calc(100vw - 80u));opacity:0;transition:opacity .25s;text-align:center}
.ui-note span{background:var(--ink);font:400 3.6u/1 ${FONTS.poster};padding:1u 1.8u .7u} .ui-note small{background:var(--paper);color:var(--ink);font-size:1.8u;line-height:1.25;padding:.6u 1.4u}
.ui-note small:empty{display:none} .ui-note[data-tone=good] span{background:var(--nat)} .ui-note[data-tone=bad] span,.ui-note[data-tone=warning] span{background:var(--warning);color:var(--ink)}
.ui-hint{left:50%;bottom:12%;transform:translateX(-50%);background:var(--ink);font:400 2.2u/1 ${FONTS.poster};padding:.9u 1.4u .7u;white-space:nowrap}
.ui-take{left:50%;bottom:7%;transform:translateX(-50%);display:flex;align-items:center;gap:1.6u;background:var(--ink);padding:1.1u 2u 1.1u 1.1u;white-space:nowrap}
.ui-take kbd{display:grid;place-items:center;width:4.6u;height:4.6u;background:var(--warning);color:var(--ink);font:400 3.4u/1 ${FONTS.poster};padding-top:.3u}
.ui-take b{display:block;font-size:2.8u;line-height:1} .ui-take span{display:block;font-weight:600;font-size:1.8u;line-height:1.2} .ui-take span:empty{display:none} .ui-take img{width:11u;max-height:4u;object-fit:contain}
.ui-gain{right:2.8u;opacity:0;transition:opacity .2s;display:grid;gap:.4u;justify-items:end} .ui-gain span{background:var(--warning);color:var(--ink);font:400 2.8u/1 ${FONTS.poster};padding:.7u 1.3u .4u}
.ui-nade{left:50%;top:50%;color:var(--warning)} .ui-nade b{position:absolute;transform:translate(-50%,-50%);font-size:2.2u;background:var(--ink);padding:.5u .8u .3u}
.ui-nade i{position:absolute;width:0;height:0} .ui-nade i::before{content:"";position:absolute;left:-9px;top:-58px;border:9px solid transparent;border-bottom:14px solid var(--warning);border-top:0}
.ui-goal{position:absolute;left:0;top:0;width:0;height:0;will-change:transform}
.ui-goal i{position:absolute;left:-.8u;top:-.8u;width:1.6u;height:1.6u;background:var(--paper);box-shadow:0 0 0 .4u var(--nat);transform:rotate(45deg)}
.ui-goal span{position:absolute;left:0;top:0;transform:translate(-50%,2u);white-space:nowrap;background:var(--ink);font:400 1.7u/1 ${FONTS.poster};padding:.5u .8u .3u}
.ui-dead{inset:0;display:grid;place-content:center;justify-items:center;text-align:center;background:rgba(23,25,27,.55)}
.ui-dead h2{font-size:8u;line-height:1;background:var(--ink);padding:1.4u 2.4u .9u} .ui-dead p{background:var(--paper);color:var(--ink);font-weight:600;padding:.5u 1.4u} .ui-dead p:empty{display:none}

@media (max-width:1100px),(max-height:600px){
  .ui-menu{--bar:16u}
  .p-top{flex-direction:column;gap:.6u;top:2u} .p-top nav{gap:1.8u} .p-battles{top:10.4u;gap:1u} .p-date{display:none}
  .p-side.poland:not(.on){top:16.4u} .p-side b{font-size:9u}
  .p-side.on{bottom:calc(var(--bar) + 1.6u)} .p-side.on b{font-size:15u} .p-side.germany.on b{font-size:11.6u}
  .p-picks{gap:.6u 2u;flex-direction:column;align-items:flex-start;justify-content:center;flex-wrap:nowrap} .ui .p-guns{display:none}
  .ui-seg span{font-size:2.3u;padding:.9u 1.1u .7u}
  .ui .p-go{font-size:4u;padding:0 2.4u 0 5.4u}
  .on>.p-man{height:84u} .p-man{height:76u}
  .ui-orders{max-width:32vw;padding:1.4u 4.4u 1.1u 2u} .ui-orders>.lead{font-size:2.2u}
  .ui-clock{font-size:2.8u;flex-direction:column;align-items:center} .ui-clock>*{padding:.7u 1.4u .4u}
  .ui-feed p:nth-last-child(n+4){display:none} .ui-feed p{font-size:1.8u;padding:.8u 1.6u .6u 2.4u}
  .ui-feed img{width:6u}
  .ui-note{top:15u;max-width:56vw} .ui-note span{font-size:2.8u}
  .ui-status{padding:1.4u 6.6u 1.1u 1.6u} .ui-status canvas{width:16u;height:16u} .ui-health b{font-size:3.6u;min-width:5u} .ui-health .ui-bar{width:10.6u;height:1.4u}
  .ui-take img{display:none}
  .ui-arms{padding:1.4u 2u 1.2u 9u;clip-path:polygon(6u 0,100% 0,100% 100%,0 100%);min-width:0} .ui-count{font-size:3.4u} .ui-count b{font-size:8u} .ui-gunpic{width:16u;max-height:4u} .ui-gun{display:none}
}
@media (prefers-reduced-motion:reduce){.ui *{animation:none!important;transition:none!important}}
`);
