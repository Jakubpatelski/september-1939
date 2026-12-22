import fs from 'fs'; import * as T from '../../src/intro/timeline.js';
// Writes sfx.f32 and lines_at.json into the current folder.
const S=await import('../../src/fx/synth.js');
const R=44100,N=Math.ceil(T.LENGTH*R),L=new Float32Array(N),RR=new Float32Array(N);
const put=(b,t,g,pan=0,rate=1)=>{const o=Math.floor(t*R),l=g*Math.cos((pan+1)*Math.PI/4),r=g*Math.sin((pan+1)*Math.PI/4),n=Math.floor(b.length/rate);
 for(let i=0;i<n&&o+i<N;i++){const x=i*rate,j=x|0,f=x-j,v=b[j]*(1-f)+(b[j+1]||0)*f;L[o+i]+=v*l;RR[o+i]+=v*r;}};
const loop=(b,a,z,env,pan=0,rate=1)=>{const o=Math.floor(a*R),n=Math.floor((z-a)*R);for(let i=0;i<n;i++){const x=(i*rate)%b.length,j=x|0,v=b[j]*env(a+i/R);L[o+i]+=v*(pan>0?1-pan:1);RR[o+i]+=v*(pan<0?1+pan:1);}};
const ramp=(pts)=>t=>{for(let i=1;i<pts.length;i++)if(t<pts[i][0]){const[a,x]=pts[i-1],[b,y]=pts[i];return x+(y-x)*Math.max(0,(t-a)/(b-a));}return pts[pts.length-1][1];};
loop(S.windLoop(),0,33,ramp([[0,0],[3,.32],[16,.2],[32,.12],[33,0]]));
loop(S.windLoop(),134,T.LENGTH,ramp([[134,0],[138,.3],[143,.3],[T.LENGTH,0]]));
// The battle, heard over the drawn village. The shells and bombs match BOMBS in src/intro/mokra.js. It fades under the map of the battle.
const SHELLS=[[17.55,-20,.7],[17.85,-12,.8],[19.75,12,.85],[20.4,16,.9],[21.9,-27,.75],[23.3,-4,1],[24.3,24,.7]], SHOTS=(()=>{const out=[];let s=1939;const r=()=>((s=(s*16807)%2147483647)/2147483647);
 for(let i=0;i<8;i++)for(let t=17.6+r()*2.4;t<25.3;t+=2.1+r()*1.6)out.push([t,'poland',i]);
 for(let i=0;i<8;i++)for(let t=18.4+r()*3;t<25;t+=2.4+r()*2.6)out.push([t,'germany',i]);return out.sort((a,b)=>a[0]-b[0]);})();
loop(S.engineLoop(),10.5,25.8,ramp([[10.5,0],[16,.16],[20,.24],[24,.24],[25.8,0]]),-.2,.9);
loop(S.planeLoop(),.6,24.8,ramp([[.6,0],[2,.3],[6.6,.26],[13,.12],[15.4,.12],[16.8,.34],[17.8,.14],[18.9,.34],[20,.14],[22.4,.36],[23.6,.12],[24.8,0]]),.2);
for(const [t,g] of [[7.3,.34],[8.1,.4],[8.9,.36],[9.8,.42],[11.7,.55],[13.6,.34],[14.7,.3],[26.6,.3],[27.7,.26],[121.35,.7]]) put(S.distantExplosion({seed:t*10|0}),t,g,(t%2)-1);
for(const [t,x,g] of SHELLS) put(S.explosion({seed:t*10|0}),t,g*.62,x/45);
const near={poland:[0,1,2].map(i=>S.gunshot({crack:1.1,body:1,boom:1,bodyTau:.05,bright:8200,boomHz:63,tail:.6,length:1.3,seed:200+i*97}))};
const far=[0,1,2,3].map(i=>S.distantShot({seed:40+i,low:950}));
SHOTS.forEach(([t,s,i],k)=>{const close=s==='poland'&&t<20.5;put(close?near.poland[k%3]:far[k%4],t+(s==='germany'?.12:0),close?.2+.12*(k%3)/2:.3,((i*37)%19)/9.5-1);});
// Faint fighting far away under the map, then gone.
for(let t=33;t<46;t+=1.7) put(far[(t*7|0)%4],t,.13,Math.sin(t*9)); for(let t=33.5;t<46;t+=3.1) put(S.distantExplosion({seed:t|0}),t,.18,Math.sin(t*5));
const b=Buffer.alloc(N*8);for(let i=0;i<N;i++){b.writeFloatLE(L[i],i*8);b.writeFloatLE(RR[i],i*8+4);}fs.writeFileSync('sfx.f32',b);
fs.writeFileSync('lines_at.json',JSON.stringify(T.LINES.map(l=>[l[0],l[1],l[2]])));console.log('ok');
