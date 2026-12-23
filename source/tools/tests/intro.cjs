const {chromium}=require('/opt/node-tools/node_modules/playwright');const fs=require('fs');
(async()=>{const part=process.argv[2];const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:960,height:540}});
await p.addInitScript(()=>{const A=window.AudioContext;window.AudioContext=class extends A{constructor(o){super({...o,sampleRate:48000});window.AC=this}}});
p.on('pageerror',e=>console.log(part,'PE',e.message));p.on('console',m=>{if(/error|warn/.test(m.type())&&!/GPU stall|pointer lock/.test(m.text()))console.log(part,m.type(),m.text().slice(0,200))});
await p.setContent('<body style="margin:0"><iframe sandbox="allow-scripts" style="border:0;width:100vw;height:100vh"></iframe>');await p.evaluate(h=>{document.querySelector('iframe').srcdoc=h},fs.readFileSync('new.html','utf8'));await p.waitForTimeout(1000);const f=p.frames()[1];
await f.waitForFunction('window.game?.ready',null,{timeout:50000});await f.evaluate(()=>{game.setLoop(false);window.D=0;game.events.on('intro:done',()=>D++)});
const st=async l=>console.log(part,l,await f.evaluate(()=>[game.state,'film',game.intro.active,'t',(+game.intro.time||0).toFixed(1),'done',D,window.AC?.state,'videos',document.querySelectorAll('video').length,'go',!!document.querySelector('.ui-go')?.getClientRects().length].join(' ')));
await f.getByText('Watch the intro',{exact:true}).last().click({timeout:10000});
if(part==='skip'){for(let i=0;i<20;i++){await f.evaluate(()=>game.step(1/30,3));await p.waitForTimeout(100)}await st('playing');await p.keyboard.press('Escape');await f.evaluate(()=>game.step(1/30,3));await st('after Esc')}
else{for(const t of [20,45,75,100,125]){await f.evaluate(t=>{game.intro.time=t;game.step(1/30,1)},t);await p.waitForTimeout(700);await f.evaluate(()=>game.step(1/30,1));fs.writeFileSync('i'+t+'.jpg',await p.screenshot({type:'jpeg',quality:60,timeout:30000}))}
 await st('t=125');await f.evaluate(()=>{game.intro.time=146});await f.evaluate(()=>game.step(1/30,120));await st('at the end')}
await f.getByText('Start battle',{exact:true}).first().click({timeout:10000});await f.evaluate(()=>game.step(1/60,60));await st('battle');console.log(part,await f.evaluate(()=>[game.side,game.battle,game.ai.actors.length].join(' ')));
await b.close()})().catch(e=>{console.log('FAIL',e.message.slice(0,500));process.exit(1)})
