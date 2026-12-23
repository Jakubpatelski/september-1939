// The game's own loop, as a player gets it: start from the menu, let it run, switch battle, look for errors.
const {chromium}=require('/opt/node-tools/node_modules/playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:640,height:400}});p.on('pageerror',e=>console.log('PE',e.message));p.on('console',m=>{if(m.type()==='error'||/light/.test(m.text()))console.log(m.text().slice(0,200))});
await p.goto('file:///root/w/new.html?nolock=1&auto=germany&battle='+process.argv[2],{timeout:110000});await p.waitForFunction('window.game?.ready',null,{timeout:110000});
await p.evaluate(()=>{window.F=0;const r=game.renderer.render.bind(game.renderer);});
for(let i=0;i<4;i++){await p.waitForTimeout(20000);console.log(process.argv[2],i,await p.evaluate(()=>JSON.stringify({st:game.state,ratio:+game.renderer.getPixelRatio().toFixed(2),frame:game.renderer.info.render.frame,live:game.ai.actors.filter(a=>a.alive).length})))}
fs.writeFileSync('live-'+process.argv[2]+'.jpg',await p.screenshot({type:'jpeg',timeout:110000}));await b.close()})().catch(e=>{console.log('FAIL',e.message.slice(0,300));process.exit(1)})
