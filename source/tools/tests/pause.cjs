const {chromium}=require('/opt/node-tools/node_modules/playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:700,height:480}});p.on('pageerror',e=>console.log('PE',e.message));
await p.setContent('<body style="margin:0"><iframe sandbox="allow-scripts" style="border:0;width:100vw;height:100vh"></iframe>');await p.evaluate(h=>{document.querySelector('iframe').srcdoc=h},fs.readFileSync('new.html','utf8'));await p.waitForTimeout(1000);const f=p.frames()[1];
await f.waitForFunction('window.game?.ready',null,{timeout:110000});await f.evaluate(()=>game.setLoop(false));
const m=f.getByText('Go to the menu',{exact:true}).first();if(await m.isVisible())await m.click();const step=n=>f.evaluate(n=>{game.step(1/60,n);game.render();return game.state},n);await step(5);
await f.locator('.m-battle',{hasText:'Mokra'}).click();await p.waitForTimeout(500);await f.getByText('Start battle',{exact:true}).first().click({timeout:110000});await p.waitForTimeout(200);console.log('start',await step(90));fs.writeFileSync('small.jpg',await p.screenshot({type:'jpeg',timeout:110000}));
await p.keyboard.press('KeyP');console.log('P',await step(2));await f.getByRole('button',{name:/resume/i}).click({timeout:110000});console.log('resume',await step(5));
await p.keyboard.press('Escape');console.log('esc',await step(2));const R=f.getByRole('button',{name:/restart/i});await R.click({timeout:110000});console.log('restart',await step(5));
await p.keyboard.press('KeyP');await step(2);await f.getByRole('button',{name:/quit|menu/i}).last().click({timeout:110000});console.log('quit',await step(5));
await b.close()})().catch(e=>{console.log('FAIL',e.message.slice(0,500));process.exit(1)})
