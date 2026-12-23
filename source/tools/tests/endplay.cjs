// A battle really played to its end by the bot (or lost by standing still), then the scene, the card and one button. Sandboxed.
const {chromium}=require('/opt/node-tools/node_modules/playwright');const fs=require('fs');
const src=fs.readFileSync('/root/w/botb.cjs','utf8');const a=src.indexOf("await p.evaluate(()=>{const g=game")+"await p.evaluate(".length;const z=src.indexOf("s('reload',false)}})")+"s('reload',false)}}".length;const BOT=src.slice(a,z);
(async()=>{const [,,side,battle,how,level]=process.argv,tag=side+'-'+battle+'-'+how;const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:900,height:540}});
await p.addInitScript(()=>{const A=window.AudioContext;window.AudioContext=class extends A{constructor(o){super({...o,sampleRate:48000})}}});
p.on('pageerror',e=>console.log(tag,'PE',e.message));p.on('console',m=>{if(/error|warn/.test(m.type())&&!/GPU stall|pointer lock|focus-without/.test(m.text()))console.log(tag,m.text().slice(0,250))});
await p.setContent('<body style="margin:0"><iframe sandbox="allow-scripts" style="border:0;width:100vw;height:100vh"></iframe>');await p.evaluate(h=>{document.querySelector('iframe').srcdoc=h},fs.readFileSync('new.html','utf8'));await p.waitForTimeout(800);const f=p.frames()[1];
await f.waitForFunction('window.game?.ready',null,{timeout:110000});await f.evaluate(()=>game.setLoop(false));await f.getByText('Go to the menu',{exact:true}).first().click({timeout:110000});
await f.locator('.m-battle',{hasText:new RegExp(battle,'i')}).click();await f.locator('.m-side.'+side).click();await f.locator('.m-level',{hasText:new RegExp(level,'i')}).click();await f.getByText('Start battle',{exact:true}).first().click({timeout:110000});
await f.evaluate('('+BOT+')()');const t0=Date.now();
const info=()=>f.evaluate(()=>JSON.stringify({st:game.state,b:game.battle,run:game.endings.running,hold:game.endings.holds('player'),fov:game.camera.fov|0,sim:sim|0,alive:game.player.alive}));
for(let i=0;i<90;i++){const s=await f.evaluate(play=>{const t=performance.now();while(performance.now()-t<2500&&game.state==='playing'){if(play)bot(1/30);else sim+=1/30;game.step(1/30)}return game.state},how==='play');if(s!=='playing')break}
console.log(tag,'fought',Date.now()-t0,await info(),await f.evaluate(()=>E.end));
const shot=async n=>{await f.evaluate(()=>game.render());fs.writeFileSync(`end-${tag}-${n}.jpg`,await p.screenshot({type:'jpeg',quality:75,timeout:110000}))};
let t=0;while(t<60&&await f.evaluate(()=>game.endings.running)){await f.evaluate(()=>game.step(1/30,75));t+=2.5;if(t%5===0)await shot(t)}
await f.evaluate(()=>game.step(1/30,30));await shot('card');console.log(tag,'scene s',t,await info(),await f.evaluate(()=>JSON.stringify([...document.querySelectorAll('button')].filter(b=>b.checkVisibility({visibilityProperty:true})).map(b=>b.textContent.trim()))));
const next=f.getByRole('button',{name:/next battle/i}),again=f.getByRole('button',{name:/again|retry/i});const g=await next.count()&&await next.first().isVisible()?next:again;console.log(tag,'press',await g.first().textContent());await g.first().click({timeout:110000});
await f.waitForFunction("game.state==='playing'",null,{timeout:110000});await f.evaluate(()=>game.step(1/60,30));await shot('after');console.log(tag,'after',await info());await b.close()})().catch(e=>{console.log('FAIL',e.message.slice(0,400));process.exit(1)})
