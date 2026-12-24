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
.m-when{line-height:1.3;margin-top:.8u!important} .ui .m-left .m-when{background:#eceadbe6;padding:.2u .8u .3u;width:max-content;max-width:100%}
.m-left>header,.ui .m-back{flex:none} .m-table header{margin-bottom:1.6u} .ui .m-letter{scrollbar-width:thin} .ui .m-back{display:flex;align-items:center;gap:.7u;align-self:flex-start;background:var(--ink);color:var(--card);font-weight:600;padding:0 1.6u 0 1.1u;min-height:max(4u,34px);margin-bottom:1.8u} .ui .m-back:hover{background:#36413b} .m-back svg{width:2.2u;height:2.2u;fill:none;stroke:currentColor;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}
.m-letter p{font:500 max(1.9u,15px)/1.42 ${FONTS.title};margin-bottom:.9u} .ui .m-letter .l-date,.ui-post .l-date{font-weight:600} .ui .l-from{text-align:right;font-weight:600;margin-bottom:0}
.ui section.m-letter{margin-top:auto;background:var(--card);box-shadow:var(--shade);padding:2.4u 2.8u;transform:rotate(-.7deg);min-height:0;overflow:auto}
.ui .ui-post{padding-top:.4u} .ui-post p{font:500 max(1.8u,14px)/1.4 ${FONTS.title};margin-bottom:.7u!important}

/* The map of the war */
.m-war,.m-table{position:absolute;inset:0} .w-map canvas{left:0;width:100%}
.w-pins{position:absolute;inset:0;pointer-events:none} .w-pins>*{position:absolute!important;left:0;top:0;pointer-events:auto;will-change:transform}
.ui .w-dot{width:28px;height:28px;margin:-14px;display:grid;place-items:center} .w-dot::before{content:"";width:9px;height:9px;border-radius:50%;background:var(--card);border:2px solid var(--ink);opacity:.75} .w-dot:hover::before{background:var(--own);opacity:1}
.ui .m-battle{display:flex;align-items:center;gap:.7u;height:36px;margin:-18px 0 0 -18px;white-space:nowrap;z-index:1} .m-battle.left{flex-direction:row-reverse;margin-left:calc(18px - var(--w,0px))}
.m-battle i{position:relative;flex:none;display:grid;place-items:center;width:36px;height:36px;border-radius:50%;background:var(--card);border:2px solid var(--ink);font:600 18px/1 ${FONTS.title}} .m-battle.won i{background:var(--own);border-color:var(--own)} .m-battle.if i{border-style:dashed}
.w-map .m-battle i>svg:not(.ring){position:static;width:22px;height:22px} .w-map .m-battle i>svg:not(.ring) path{stroke:#fff;stroke-width:3.6;opacity:1;animation:none;stroke-dasharray:none}
.w-map .m-battle .ring{position:absolute;left:-13px;top:-11px;width:60px;height:56px;overflow:visible;pointer-events:none} .m-battle .ring path{fill:none;stroke:var(--own);stroke-width:4;vector-effect:non-scaling-stroke;stroke-linecap:round;stroke-dasharray:1;animation:ui-draw .6s .55s ease-out backwards}
.m-battle b{font-size:max(2.2u,16px);line-height:1;padding:.5u .9u .6u;background:var(--card);box-shadow:var(--shade)} .m-battle:hover b,.m-battle:hover i{background:var(--ink);color:var(--card)} .m-battle.won:hover i{background:var(--own)}
.w-left{position:absolute;left:4.4u;top:3.4u;bottom:3.4u;width:33u;display:flex;flex-direction:column;pointer-events:none} .w-left>*{pointer-events:auto} .w-left h1{font-size:6.6u;line-height:1;white-space:nowrap}
.w-chapters{margin-top:2.6u;display:grid;gap:.8u;overflow:auto;min-height:0;padding:1u 1.2u 1u 1u;margin-left:-1u}
.w-chapter .m-in{display:grid;grid-template-columns:1fr auto;align-items:center;gap:.1u 1u;padding:.9u 1.4u 1u} .w-chapter b{font-size:max(2.2u,16px);line-height:1.15} .w-chapter .w-dates{grid-column:1;line-height:1.2} .w-chapter .w-dates:empty,.w-chapter .w-about:empty{display:none}
.w-marks{grid-column:2;grid-row:1/3;display:flex;gap:.5u} .w-marks i{width:1.1u;height:1.1u;min-width:8px;min-height:8px;border-radius:50%;border:1.5px solid var(--ink)} .w-marks .won{background:var(--own);border-color:var(--own)}
.w-chapter .w-about{grid-column:1/-1;display:none;line-height:1.25;margin-top:.5u} .w-chapter :checked~.m-in .w-about:not(:empty){display:block}
.w-card{position:absolute;right:5u;bottom:9.4u;width:37u;background:var(--card);box-shadow:var(--shade);padding:2.4u 2.8u 2.6u;transform:rotate(.8deg)}
.w-card h2{font-size:max(3.4u,22px);line-height:1.05} .ui .w-text{margin:1.3u 0 1.8u;line-height:1.35;display:-webkit-box;-webkit-line-clamp:6;-webkit-box-orient:vertical;overflow:hidden} .ui .w-text.quote{font:500 max(1.8u,14px)/1.42 ${FONTS.title}}
.ui .w-note{margin:-.6u 0 1.6u;font-weight:600} .w-card .ui-go{width:100%;font-size:max(2.4u,18px)}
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

/* Battle screen: light lettering straight on the picture, paper only for the map and for things to decide */
.ui-hud{position:absolute;inset:0;color:var(--light);text-shadow:0 0 .25em #0a0d0cd9,0 1px .16em #0a0d0ce6}
.ui-hud::before{content:"";position:absolute;inset:0;background:linear-gradient(#101412a6,#10141200 17%),linear-gradient(0deg,#10141266,#10141200 16%)}
.ui-hud .own{color:var(--lightOwn)} .ui-hud .foe{color:var(--lightEnemy)} .ui-hud svg,.ui-hud img{filter:drop-shadow(0 0 2px #0a0d0ccc)}
.ui-hud>*{position:absolute}
.ui-take{background:var(--card);color:var(--ink);text-shadow:none;box-shadow:var(--shade)} .ui-hud .ui-take img{filter:none}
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
.ui-orders{left:2.6u;top:2.2u;max-width:36u;display:grid;gap:.3u}
.ui-orders>div{line-height:1.25} .ui-orders>.lead{font:600 max(2.1u,15px)/1.2 ${FONTS.title}} .ui-orders>div:not(.lead){transition:opacity .6s} .ui-orders.calm>div:not(.lead){opacity:0} .ui-hud .ui-orders .done{display:none}
.ui-bar{height:.7u;background:#0f1412a6;overflow:hidden;box-shadow:0 0 0 1px #0f141259} .ui-bar i{display:block;height:100%;background:var(--light);transform-origin:left}
.ui-orders .ui-bar{height:.5u;margin-top:.7u;width:22u}
.ui-clock{left:50%;top:2u;transform:translateX(-50%);display:flex;align-items:baseline;gap:2.2u;white-space:nowrap;font:600 max(2.6u,18px)/1.1 ${FONTS.title}}
.ui-clock time{order:-1} .ui-clock small{font:400 max(1.6u,13px)/1 ${FONTS.text};margin-left:.7u}
.ui-feed{right:2.4u;top:2u;display:grid;gap:.5u;justify-items:end}
.ui-feed p{display:flex;align-items:center;gap:1u;transition:opacity .4s;white-space:nowrap;line-height:1.3}
.ui-feed p.me{font-weight:600;font-size:max(2u,15px);border-right:.4u solid var(--light);padding-right:.9u;margin-right:-1.3u} .ui-hud .ui-feed img{filter:brightness(1.9) drop-shadow(0 0 2px #0a0d0c)} .ui-feed img{width:8u;height:2.2u;object-fit:contain}
.ui-feed small{font-size:max(1.5u,12px)}
.ui-status{left:2.4u;bottom:2.4u;display:flex;flex-direction:column-reverse}
.ui-status canvas{display:block;width:17u;height:17u;box-shadow:0 0 0 .35u var(--card),0 .3u 1.4u #0a0d0c80}
.ui-health{display:flex;align-items:center;gap:1u;margin-bottom:1u;transition:opacity .5s} .ui-health.full{opacity:0} .ui-health b{font:600 max(2.8u,20px)/1 ${FONTS.title};min-width:1.7em}
.ui-health .ui-bar{flex:1} .ui-health.low{color:var(--lightEnemy)} .ui-health.low .ui-bar i{background:#ff6a5c}
.ui-arms{right:2.4u;bottom:2.2u;display:flex;align-items:center;gap:1.6u;white-space:nowrap}
.ui-count{font:600 max(1.9u,15px)/1 ${FONTS.title}} .ui-count b{font-size:max(4.4u,31px);margin-right:.5u} .ui-count span:not(:empty)::before{content:"/ ";opacity:.6} .ui-count b.low{color:var(--lightEnemy)}
.ui-bombs{display:flex;align-items:center;gap:.5u} .ui-bombs b{font-size:max(2.2u,17px);line-height:1} .ui-bombs svg{display:block;height:max(2.1u,16px)} .ui-bombs.none{opacity:.4}
.ui .ui-gun{font-weight:600}
.ui-note{left:50%;top:14%;transform:translateX(-50%);width:max-content;max-width:min(64u,calc(100vw - 80u));padding:0 2u;opacity:0;transition:opacity .25s;text-align:center} .ui-note::before{content:"";position:absolute;inset:-2.4u -9u;z-index:-1;background:radial-gradient(closest-side,#0f1412d9,#0f141299 45%,#0f141200)} .ui-note::after{content:"";display:block;width:7u;height:.4u;margin:1u auto 0;background:var(--light)}
.ui-note span{display:block;font:600 max(3.6u,22px)/1.1 ${FONTS.title}} .ui-note small{display:block;font-size:var(--read);line-height:1.25;margin-top:.3u} .ui-note small:empty{display:none}
.ui-note[data-tone=good]::after{background:#7fb0ff} .ui-note[data-tone=bad]::after,.ui-note[data-tone=warning]::after{background:#ff6a5c}
.ui-hint{left:50%;bottom:12%;transform:translateX(-50%);font-weight:600;font-size:max(2u,15px);white-space:nowrap}
.ui-hint .ui-bar{height:.5u;margin-top:.7u;min-width:16u}
.ui-watch{left:50%;bottom:56%;transform:translateX(-50%);display:grid;justify-items:center;gap:.8u;white-space:nowrap;font-weight:600;font-size:max(1.8u,14px)} .ui-watch .ui-bar{width:26u;height:.6u} .ui-watch .ui-bar i{transform-origin:center} .ui-watch[data-state=curious] i{background:#ffd76a} .ui-watch[data-state=alarm]{color:var(--lightEnemy)} .ui-watch[data-state=alarm] i{background:#ff6a5c}
.ui-take{left:50%;bottom:7%;transform:translateX(-50%);display:flex;align-items:center;gap:1.6u;padding:1u 1.8u 1u 1u;white-space:nowrap}
.ui-take kbd{display:grid;place-items:center;width:4.6u;height:4.6u;background:var(--ink);color:var(--card);font:600 max(2.8u,18px)/1 ${FONTS.text}}
.ui-take b{display:block;font-size:max(2.2u,16px);line-height:1.1} .ui-take span{display:block;line-height:1.2} .ui-take span:empty{display:none} .ui-take img{width:12u;height:4u;object-fit:contain}
.ui-subs{left:50%;bottom:max(17%,92px);transform:translateX(-50%);width:max-content;max-width:min(70u,calc(100vw - 250px));display:grid;gap:.4u;justify-items:center}
.ui .ui-subs p{font-size:max(2u,15px);line-height:1.25;text-wrap:balance} .ui-subs.one p:not(:last-child){display:none}
.ui-subs i{display:inline-block;width:.55em;height:.55em;margin-right:.55em} .ui-subs .foe i{transform:rotate(45deg)} .ui-subs b{font-family:inherit;margin-right:.6em}
.ui-hud .ui-subs p{color:var(--light)} .ui-subs .own i{background:var(--lightOwn)} .ui-subs .foe i{background:var(--lightEnemy)} .ui-subs .civil i{border:.14em solid var(--light);border-radius:50%} .ui-subs .own b{color:var(--lightOwn)} .ui-subs .foe b{color:var(--lightEnemy)}
.ui-gain{right:2.4u;opacity:0;transition:opacity .2s;display:grid;gap:.4u;justify-items:end} .ui-gain span{font-weight:600;font-size:max(2.2u,16px);line-height:1}
.ui-nade{left:50%;top:50%} .ui-nade b{position:absolute;transform:translate(-50%,-50%);font:600 max(1.8u,14px)/1 ${FONTS.text};background:var(--enemy);color:#fff;text-shadow:none;padding:.5u .9u}
.ui-nade i{position:absolute;width:0;height:0} .ui-nade i::before{content:"";position:absolute;left:-9px;top:-58px;border:9px solid transparent;border-bottom:14px solid #ff6a5c;border-top:0}
.ui-goal{position:absolute;left:0;top:0;width:0;height:0;will-change:transform}
.ui-goal i{position:absolute;left:-.9u;top:-.9u;width:1.8u;height:1.8u;background:var(--card);border:.4u solid var(--own);border-radius:50%;box-shadow:0 0 0 1px #f7f4e6cc,0 0 6px #0a0d0c80}
.ui-goal span{position:absolute;left:0;top:0;transform:translate(-50%,1.6u);white-space:nowrap;font-weight:600;font-size:max(1.6u,13px);line-height:1}
.ui-goal i.part{background:conic-gradient(var(--own) var(--part),var(--card) 0)}
.ui-goal.losing i{border-color:var(--enemy)} .ui-goal.losing i.part{background:conic-gradient(var(--enemy) var(--part),var(--card) 0);transform:scale(1.35)} .ui-goal.losing span{background:var(--enemy);color:#fff;text-shadow:none;padding:.5u .9u}
.ui-goal.side i{border-radius:0;transform:scale(.75) rotate(45deg)} .ui-goal.side span{transform:translate(-50%,calc(-100% - 1.6u))}
.ui-dead{inset:0;display:grid;place-content:center;justify-items:center;text-align:center;background:rgba(31,38,34,.5)}
.ui-dead h2{font-size:6.6u;line-height:1;margin-bottom:.16em} .ui-dead p{font-size:max(2u,15px)} .ui-dead p:empty{display:none}

@media (max-width:1100px),(max-height:600px){
  .m-left{left:2.4u;top:2u;bottom:2u;width:43u} .m-left h1{font-size:4.8u} .m-when{margin-top:.3u!important} .ui .m-back{margin-bottom:1u}
  .w-left{left:2.4u;top:2u;bottom:2u;width:30u} .w-left h1{font-size:4.8u} .w-chapters{margin-top:.8u;gap:.6u} .w-chapter .m-in{padding:.6u 1u .7u} .w-chapter .w-dates,.w-chapter :checked~.m-in .w-about:not(:empty){display:none} .w-marks{grid-row:1;gap:.3u}
  .w-card{right:2.4u;bottom:8.6u;width:31u;padding:1.6u 1.8u 1.8u;transform:none} .ui .w-text{margin:.8u 0 1.2u;-webkit-line-clamp:4} .w-card .ui-go{padding:1.2u 1.4u;font-size:16px} .m-battle b{padding:.3u .7u .4u}
  .ui .m-battle{height:30px;margin:-15px 0 0 -15px} .m-battle i{width:30px;height:30px;font-size:16px} .w-map .m-battle .ring{left:-11px;top:-9px;width:50px;height:46px}
  .ui section.m-letter{padding:1.6u 1.8u}
  .m-sides{padding-top:2.4u} .m-side b{font-size:5.6u} .m-side .m-in{padding:.9u 1.6u 1.2u}
  .m-slip{right:2.4u;top:1.8u;width:49u;padding:1.6u 2u 1.8u;transform:none} .ui .m-lead{display:none} .m-kits{margin-top:1.2u;gap:1.2u} .m-kit .m-in{height:9.6u;padding:.6u 1u .7u} .m-kit img{height:4.8u}
  .m-levels{margin:1.4u 0;gap:1.2u} .m-links{right:2.4u;bottom:1.6u;max-width:49u;gap:0} .ui .m-link{padding:0 .8u}
  .ui-sheet{left:2.4u} .ui-title{font-size:4.6u}
  .ui-orders{left:1.6u;top:1.4u;max-width:31vw} .ui-clock{top:1.4u;flex-direction:column;align-items:center;gap:.1u}
  .ui-feed{right:1.6u;top:1.4u} .ui-feed p:nth-last-child(n+3){display:none} .ui-feed p{gap:.7u;font-size:13px} .ui-feed img{width:5.4u} .ui-feed small{display:none}
  .ui-note{top:15.2u;max-width:54vw}
  .ui-status{left:1.6u;bottom:1.6u} .ui-status canvas{width:14u;height:14u}
  .ui-arms{right:1.6u;bottom:1.6u}
  .ui-take img{display:none}
}
@media (prefers-reduced-motion:reduce){.ui *{animation:none!important;transition:none!important}}
`);
