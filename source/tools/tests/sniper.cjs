const {chromium}=require('/opt/node-tools/node_modules/playwright');const fs=require('fs');
(async()=>{const [,,side,file]=process.argv;
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const p=await b.newPage({viewport:{width:900,height:560}});
 await p.addInitScript(()=>{const A=window.AudioContext;window.AudioContext=class extends A{constructor(o){super({...o,sampleRate:48000})}}});
 p.on('pageerror',e=>console.log(side,'PAGE ERROR',e.message));p.on('console',m=>{if(m.type()==='error')console.log(side,'console',m.text().slice(0,200))});
 await p.setContent('<body style="margin:0"><iframe sandbox="allow-scripts" style="border:0;width:100vw;height:100vh"></iframe>');await p.evaluate(h=>{document.querySelector('iframe').srcdoc=h},fs.readFileSync(file,'utf8'));await p.waitForTimeout(1500);const f=p.frames()[1];
 await f.waitForFunction('window.game?.ready',null,{timeout:50000});
 await f.evaluate(()=>game.setLoop(false));
 const menu=f.getByText('Go to the menu',{exact:true}).first();if(await menu.isVisible())await menu.click({timeout:15000});
 await f.evaluate(()=>game.step(1/60,5));
 if(side==='germany')await f.locator('.m-side.germany').click({timeout:15000});
 await f.locator('.m-kit',{hasText:'Sniper'}).click({timeout:15000});
 await f.getByText('Start battle',{exact:true}).first().click({timeout:15000});await p.waitForTimeout(300);
 await f.evaluate(()=>{game.setLoop(false);game.td=game.player.takeDamage;game.player.takeDamage=()=>{};game.step(1/60,120);window.S=n=>{game.step(1/60,n);const w=game.weapons.playerState;let v=null;game.camera.traverse(o=>{if(o.name==='scope'){v=true;for(let q=o;q;q=q.parent)v=v&&q.visible}});return JSON.stringify({st:game.state,side:game.side,id:w.id,ammo:w.ammo,scoped:w.scoped,pic:v,fov:Math.round(game.camera.fov),ls:+w.lookScale.toFixed(2),alive:game.player.alive})}});
 const S=async(l,n)=>console.log(side,l.padEnd(9),await f.evaluate(n=>S(n),n));
 await S('start',1);await p.keyboard.press('KeyQ');await S('Q',60);
 await f.evaluate(()=>game.render());fs.writeFileSync('/root/w/sn-'+side+'.jpg',await p.screenshot({type:'jpeg',timeout:30000}));
 await p.keyboard.press('KeyF');await S('fire',30);await S('settled',100);
 await p.keyboard.press('KeyR');await S('reload',30);await S('reloaded',420);
 await p.keyboard.press('Digit2');await S('slot 2',15);await S('slot 2 up',80);await p.keyboard.press('Digit1');await S('slot 1',100);
 if(!await f.evaluate(()=>game.weapons.playerState.scoped)){await p.keyboard.press('KeyQ');await S('Q again',60)}
 await f.evaluate(()=>{game.player.takeDamage=game.td;game.player.takeDamage(999)});await S('dead',10);await S('respawn',300);
 await b.close()})().catch(e=>{console.log('FAIL',process.argv[2],e.message.slice(0,600));process.exit(1)})
