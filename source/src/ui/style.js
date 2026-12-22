import { FONT_CSS } from './fonts.js';

export const CSS = FONT_CSS + `
.ui{--field:#29342f;--field-deep:#1b2420;--paper:#d5dacb;--paper-dim:#a9b3a4;--ink:#1f2622;--own:#1f4fa3;--enemy:#b5231c;
  --own-lit:#8db4f5;--enemy-lit:#ff8f80;
  position:fixed;inset:0;z-index:10;overflow:hidden;pointer-events:none;color:var(--paper);
  font:400 17px/1.4 "Sofia Semi","Arial Narrow",sans-serif;font-variant-numeric:tabular-nums;user-select:none;-webkit-user-select:none}
.ui *{box-sizing:border-box}
.ui [hidden]{display:none!important}
.ui h1,.ui h2,.ui p,.ui dl,.ui dd,.ui fieldset{margin:0;padding:0;border:0}
.ui-screen{position:absolute;inset:0;pointer-events:auto;display:flex}

/* Order sheet: the one panel used by menu, pause and end */
.ui-sheet{position:relative;z-index:2;width:min(380px,100%);flex:none;height:100%;overflow:auto;background:var(--field);
  padding:clamp(24px,5vh,52px) 36px 28px;display:flex;flex-direction:column;gap:clamp(18px,3.2vh,30px)}
.ui-title{font:600 50px/1 Poltawski,Georgia,serif;letter-spacing:-.01em;text-wrap:balance}
.ui-sub{color:var(--paper-dim);margin-top:10px!important;max-width:34ch}
.ui-legend{font-weight:600;padding:0;margin-bottom:8px;display:block}
.ui button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;text-align:left}
.ui .ui-go{background:var(--paper);color:var(--ink);font-weight:600;font-size:20px;padding:13px 18px;border-radius:2px}
.ui .ui-go:hover{background:#eef1e6}
.ui .ui-act{padding:10px 0;border-bottom:1px solid #47554d;width:100%}
.ui .ui-act:hover{color:#fff;border-color:var(--paper)}
.ui :focus-visible{outline:3px solid #f0c75e;outline-offset:3px}
.ui-brief b{display:block;font:600 23px/1.2 Poltawski,Georgia,serif;margin-bottom:8px}
.ui-brief p+p{margin-top:10px} .ui-brief ul{margin:12px 0 0;padding-left:18px}
.ui-history{font-size:15px;color:var(--paper-dim)}
.ui-gunline{margin-top:8px!important;color:var(--paper-dim)}
.ui-acts{display:flex;flex-direction:column}
.ui-seg{display:flex;background:var(--field-deep);border-radius:2px;padding:3px}
.ui-seg label{flex:1 0 auto;white-space:nowrap;position:relative;text-align:center;cursor:pointer}
.ui-seg:has(label:nth-child(4)){flex-wrap:wrap} .ui-seg:has(label:nth-child(4)) label{flex-basis:50%}
.ui-seg input,.ui-side input{position:absolute;inset:0;opacity:0;margin:0;cursor:pointer;width:100%;height:100%}
.ui-seg span{display:block;padding:8px 4px;border-radius:1px}
.ui-seg input:checked+span{background:#4b5d52;color:#fff;font-weight:600}
.ui-seg input:focus-visible+span{outline:3px solid #f0c75e}
.ui details summary{cursor:pointer;padding:10px 0;border-bottom:1px solid #47554d}
.ui details[open]>:last-child{padding-top:14px}
.ui-keys{display:grid;grid-template-columns:auto 1fr;gap:5px 18px}
.ui-keys dt{color:var(--paper-dim)} .ui-keys dd{font-weight:600}
.ui-set{display:grid;gap:14px}
.ui-set label{display:grid;grid-template-columns:1fr auto;gap:4px}
.ui-set input[type=range]{grid-column:1/-1;width:100%;accent-color:var(--paper);margin:0}
.ui-set input[type=checkbox]{width:19px;height:19px;accent-color:var(--paper)}

/* Menu map */
.ui-map{position:relative;flex:1;overflow:hidden;background:#d5dacb;color:var(--ink)}
.ui-map canvas,.ui-map svg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.ui-map path{fill:none;stroke-width:9;stroke-linecap:round;stroke-linejoin:round;opacity:.86;stroke-dasharray:1;stroke-dashoffset:0}
.ui-map .own{stroke:var(--own)} .ui-map .foe{stroke:var(--enemy)}
.ui-map.draw path{animation:ui-draw .7s cubic-bezier(.4,0,.3,1) backwards}
.ui-map.draw path.tip{animation-duration:.18s}
@keyframes ui-draw{from{stroke-dashoffset:1}}
.ui-side{position:absolute;left:clamp(24px,5vw,84px);width:min(400px,calc(100% - 48px));cursor:pointer;background:rgba(213,218,203,.9);
  padding:16px 20px 18px;border-radius:2px;border-left:0}
.ui-side.poland{top:clamp(24px,8vh,90px)} .ui-side.germany{bottom:clamp(24px,8vh,90px)}
.ui-side b{display:block;font:600 clamp(40px,5.2vw,68px)/1 Poltawski,Georgia,serif}
.ui-side span{display:block;margin-top:8px;font-size:18px;max-width:36ch}
.ui-side .mark{position:absolute;inset:-9px -12px;width:calc(100% + 24px);height:calc(100% + 18px);overflow:visible;pointer-events:none}
.ui-side .mark path{stroke:var(--own);stroke-width:5;opacity:0;stroke-dasharray:1;stroke-dashoffset:1;vector-effect:none}
.ui-side input:checked~.mark path{opacity:.9;stroke-dashoffset:0;transition:stroke-dashoffset .55s ease-out}
.ui-side input:focus-visible~b{outline:3px solid var(--ink);outline-offset:4px}
.ui-side:hover b{text-decoration:underline;text-decoration-thickness:3px;text-underline-offset:7px}
.ui-side:has(:checked):hover b{text-decoration:none}

/* Pause and end keep the battlefield in view */
.ui-over{background:rgba(20,28,24,.5)}
.ui-goals{list-style:none;margin:0;padding:0;display:grid;gap:6px}
.ui-goals .done{color:var(--paper-dim);text-decoration:line-through}
.ui-tally{display:grid;grid-template-columns:1fr auto;gap:0}
.ui-tally dt,.ui .ui-tally dd{padding:8px 0!important;border-bottom:1px solid #47554d}
.ui-tally dd{font-weight:600;text-align:right}

/* HUD */
.ui-hud{position:absolute;inset:0;text-shadow:0 1px 2px #000c,0 0 8px #0008}
.ui-hud>*{position:absolute}
.ui-cross{left:50%;top:50%}
.ui-cross i{position:absolute;background:#fff;box-shadow:0 0 0 1px #0009}
.ui-cross i:nth-child(1),.ui-cross i:nth-child(2){width:2px;height:9px;left:-1px}
.ui-cross i:nth-child(3),.ui-cross i:nth-child(4){height:2px;width:9px;top:-1px}
.ui-hit{left:50%;top:50%;width:44px;height:44px;margin:-22px;opacity:0;overflow:visible}
.ui-hit path{stroke:#fff;stroke-width:2.6;fill:none;filter:drop-shadow(0 0 1px #000)}
.ui-hit.kill path{stroke:var(--enemy-lit);stroke-width:4}
.ui-hurt{inset:0;opacity:0;background:radial-gradient(ellipse at center,transparent 45%,rgba(120,14,8,.8) 115%)}
.ui-from{left:50%;top:50%;width:0;height:0;opacity:0}
.ui-from svg{position:absolute;left:-90px;top:-190px;width:180px;height:60px;overflow:visible}
.ui-status{left:28px;bottom:28px}
.ui-status canvas{display:block;width:190px;height:190px;border-radius:2px;box-shadow:0 2px 14px #0007}
.ui-health{display:flex;align-items:center;gap:10px;margin-top:10px;width:190px}
.ui-health b{font-size:24px;line-height:1;min-width:38px}
.ui-bar{flex:1;height:8px;background:#0009;border-radius:1px;overflow:hidden}
.ui-bar i{display:block;height:100%;background:var(--paper);transform-origin:left}
.ui-health.low b{color:var(--enemy-lit)} .ui-health.low .ui-bar i{background:var(--enemy-lit)}
.ui-arms{right:28px;bottom:28px;text-align:right}
.ui-count{font-size:22px;line-height:1} .ui-count b{font-size:52px;font-weight:600;margin-right:8px}
.ui-count b.low{color:var(--enemy-lit)}
.ui-gun{font-size:20px;font-weight:600;margin-top:4px!important}
.ui-rounds{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:3px;max-width:232px;margin:0 0 8px auto}
.ui-rounds i{width:5px;height:19px;border-radius:3px 3px 0 0;background:#e2bd62;box-shadow:0 0 0 1px #0007}
.ui-rounds i.spent{background:#0006;box-shadow:inset 0 0 0 1px #d5dacb66}
.ui-rounds.many i{width:3px;height:9px;border-radius:1px} .ui-rounds.many{gap:2px;max-width:160px}
.ui-slots{display:flex;justify-content:flex-end;gap:16px;margin-top:8px;color:#d5dacbcc}
.ui-slots .on{color:#fff;font-weight:600}
.ui-orders{left:28px;top:26px;max-width:300px;display:grid;gap:7px}
.ui-orders li,.ui-orders div{font-size:18px;line-height:1.25}
.ui-orders .done{opacity:.6;text-decoration:line-through}
.ui-orders .ui-bar{height:5px;margin-top:5px;width:180px} .ui-orders .ui-bar i{background:var(--own-lit)}
.ui-clock{left:50%;top:22px;transform:translateX(-50%);display:flex;align-items:baseline;gap:18px;font-weight:600;font-size:22px}
.ui-clock time{font-size:28px} .ui-clock .own{color:var(--own-lit)} .ui-clock .foe{color:var(--enemy-lit)}
.ui-feed{right:28px;top:26px;display:grid;gap:5px;justify-items:end}
.ui-feed p{max-width:352px;background:#1b2420b3;padding:3px 9px;border-radius:2px;text-shadow:none;transition:opacity .4s}
.ui-feed p.me{background:var(--paper);color:var(--ink)}
.ui-feed .own{color:var(--own-lit);font-weight:600} .ui-feed .foe{color:var(--enemy-lit);font-weight:600}
.ui-feed .me .own{color:var(--own)} .ui-feed .me .foe{color:var(--enemy)}
.ui-note{left:50%;top:17%;transform:translateX(-50%);font:600 clamp(21px,2.2vw,32px)/1.2 Poltawski,Georgia,serif;text-align:center;width:clamp(300px,calc(100vw - 780px),640px);opacity:0;transition:opacity .25s}
.ui-note span,.ui-note small{display:block} .ui-note small{font:400 clamp(16px,1.4vw,19px)/1.35 "Sofia Semi","Arial Narrow",sans-serif;margin-top:6px}
.ui-note[data-tone=bad],.ui-note[data-tone=warning]{color:#ffc9bf}
.ui-nade{left:50%;top:50%;color:var(--enemy-lit);font-weight:600} .ui-nade b{position:absolute;transform:translate(-50%,-50%)}
.ui-nade i{position:absolute;width:0;height:0} .ui-nade i::before{content:"";position:absolute;left:-9px;top:-58px;border:9px solid transparent;border-bottom:14px solid var(--enemy-lit);border-top:0}
.ui-orders .later{opacity:.62;font-size:16px}
.ui-hint{left:50%;bottom:12%;transform:translateX(-50%);font-weight:600;font-size:19px;white-space:nowrap}
.ui-goal{position:absolute;left:0;top:0;width:0;height:0;font-weight:600;font-size:15px;line-height:1.1;will-change:transform}
.ui-goal span{position:absolute;left:0;top:0;transform:translate(-50%,10px);white-space:nowrap}
.ui-goal i{position:absolute;left:0;top:0;width:13px;height:13px;margin:-7px;border:3px solid #fff;border-radius:50%;box-shadow:0 0 0 1px #0008,inset 0 0 0 1px #0008}
.ui-dead{inset:0;display:grid;place-content:center;text-align:center;background:rgba(27,20,18,.62)}
.ui-dead h2{font:600 46px/1.1 Poltawski,Georgia,serif}

@media (max-width:820px){
  .ui-menu{flex-direction:column-reverse;overflow:auto}
  .ui-menu .ui-sheet{width:100%;height:auto;overflow:visible;padding:20px 24px;gap:16px}
  .ui-map{flex:1 0 400px} .ui-side.poland{top:20px} .ui-side.germany{bottom:20px}
  .ui-title{font-size:36px}
}
@media (max-height:620px){.ui-status canvas{width:130px;height:130px}.ui-health{width:130px}}
@media (max-width:1180px),(max-height:640px){
  .ui-orders{left:16px;top:14px;max-width:min(200px,30vw);gap:4px} .ui-orders div{font-size:14px} .ui-orders .later{display:none}
  .ui-orders .ui-bar{width:120px}
  .ui-clock{top:12px;flex-direction:column;align-items:center;gap:0;font-size:14px;line-height:1.25;white-space:nowrap} .ui-clock time{font-size:17px}
  .ui-feed{right:16px;top:14px;gap:3px} .ui-feed p{font-size:13px;padding:2px 7px;max-width:32vw} .ui-feed p:nth-last-child(n+4){display:none}
  .ui-note{top:104px;width:min(420px,60vw);font-size:20px} .ui-note small{font-size:14px;margin-top:2px}
  .ui-status{left:16px;bottom:14px} .ui-status canvas{width:110px;height:110px} .ui-health{width:110px;margin-top:6px} .ui-health b{font-size:18px;min-width:30px}
  .ui-arms{right:16px;bottom:14px} .ui-count{font-size:16px} .ui-count b{font-size:34px} .ui-gun{display:none} .ui-slots{font-size:13px;gap:10px;margin-top:4px}
  .ui-hint{font-size:15px} .ui-goal{font-size:13px} .ui-dead h2{font-size:32px}
}
@media (prefers-reduced-motion:reduce){.ui *{animation:none!important;transition:none!important}}
`;
