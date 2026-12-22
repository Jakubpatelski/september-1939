// Needs world-atlas and topojson-client in the folder you run it from.
import {createRequire} from 'module'; import fs from 'fs';
const r=createRequire(process.cwd()+'/x.js'); const topo=r('topojson-client');
const land=r('world-atlas/land-50m.json'), c=r('world-atlas/countries-50m.json');
// Lambert-like conic, metres dropped: map lon 3..38, lat 44..60 to a 2400 wide sheet
const R=Math.PI/180, p1=48*R,p2=57*R,l0=20*R,f0=52*R;
const n=Math.log(Math.cos(p1)/Math.cos(p2))/Math.log(Math.tan(Math.PI/4+p2/2)/Math.tan(Math.PI/4+p1/2)),F=Math.cos(p1)*Math.pow(Math.tan(Math.PI/4+p1/2),n)/n;
const rho=f=>F/Math.pow(Math.tan(Math.PI/4+f/2),n), r0=rho(f0*1), S=5200;
export const proj=([lo,la])=>{const q=rho(la*R),t=n*(lo*R-l0);return [1200+S*q*Math.sin(t),750+S*(q*Math.cos(t)-r0)]};
const box=[-500,-450,2900,1950];
function clip(poly){ // Sutherland-Hodgman
  const e=[[0,box[0],1],[0,box[2],-1],[1,box[1],1],[1,box[3],-1]];
  for(const [a,v,s] of e){const o=[];for(let i=0;i<poly.length;i++){const A=poly[i],B=poly[(i+1)%poly.length],ia=(A[a]-v)*s>=0,ib=(B[a]-v)*s>=0;
    if(ia)o.push(A); if(ia!==ib){const t=(v-A[a])/(B[a]-A[a]);o.push([A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t]);}} poly=o; if(!poly.length)break;} return poly;}
function simp(p){const o=[p[0]];for(const q of p){const l=o[o.length-1];if(Math.hypot(q[0]-l[0],q[1]-l[1])>3)o.push(q);}return o;}
const area=p=>Math.abs(p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-b[0]*a[1]},0)/2);
function path(geom,filter){let d='';const polys=geom.type==='Polygon'?[geom.coordinates]:geom.coordinates;
  for(const poly of polys){if(filter&&!filter(poly[0]))continue;for(const ring of poly){
    // skip rings far away (Antarctica, date line)
    let q=ring.filter(([lo,la])=>la>30&&la<75&&lo>-25&&lo<80);if(q.length<4)continue;
    q=clip(simp(q.map(proj)));if(q.length<3||area(q)<60)continue;d+='M'+q.map(a=>a.map(v=>v.toFixed(0)).join(' ')).join('L')+'Z';}}return d;}
const fs1=n=>topo.feature(c,c.objects.countries).features.find(f=>f.properties.name===n).geometry;
const L=topo.feature(land,land.objects.land);
const landPath=(L.features||[L]).map(f=>path(f.geometry)).join('');
const germ=['Germany','Austria','Czechia','Poland'].map(x=>path(fs1(x))).join('')+path(fs1('Russia'),q=>q[0][0]<23&&q[0][0]>19);
const slovak=path(fs1('Slovakia'));
const ussr=path(fs1('Russia'),q=>!(q[0][0]<23&&q[0][0]>19))+['Belarus','Ukraine'].map(x=>path(fs1(x))).join('');
const PL=[[18.06,54.83],[18.35,54.8],[18.8,54.6],[18.5,54.7],[18.45,54.62],[18.56,54.45],[18.4,54.25],[18.65,54.05],[18.93,53.95],[18.87,53.8],[18.93,53.62],[19.3,53.45],[19.6,53.27],[19.85,53.4],[20.3,53.28],[20.7,53.15],[21.0,53.3],[21.6,53.5],[22.1,53.55],[22.5,53.7],[22.78,53.98],[22.79,54.36],[23.3,54.25],[23.5,53.95],[24.1,53.93],[24.7,54.0],[24.8,54.4],[24.75,54.75],[25.05,55.05],[25.4,55.27],[26.1,55.33],[26.6,55.67],[27.6,55.8],[28.2,55.57],[27.7,55.15],[27.5,54.7],[27.15,54.25],[26.8,53.95],[26.8,53.6],[27.0,53.2],[27.35,52.85],[27.25,52.4],[27.6,52.1],[27.3,51.6],[27.25,50.9],[26.95,50.4],[26.4,50.15],[26.15,49.8],[26.25,49.2],[26.42,48.55],[25.85,48.62],[25.4,48.4],[25.1,48.1],[24.9,47.73],[24.5,47.96],[24.15,48.2],[23.5,48.58],[23.05,48.95],[22.55,49.09],[21.9,49.36],[21.1,49.42],[20.75,49.36],[20.4,49.4],[20.1,49.18],[19.8,49.2],[19.5,49.58],[19.15,49.42],[18.85,49.51],[18.55,49.5],[18.33,49.92],[18.6,50.12],[18.75,50.25],[18.95,50.35],[18.85,50.55],[18.65,50.75],[18.4,51.0],[18.1,51.2],[17.6,51.4],[17.4,51.6],[16.75,51.63],[16.4,51.8],[15.95,52.05],[15.87,52.4],[15.95,52.7],[16.5,52.82],[16.85,53.0],[17.1,53.2],[17.0,53.42],[17.4,53.5],[17.42,53.75],[17.3,53.98],[17.65,54.2],[17.85,54.5]];
const NEUTRAL=[[[22.1,48.4],[22.55,49.09],[23.05,48.95],[23.5,48.58],[24.15,48.2],[24.5,47.96],[24.9,47.73],[24.6,47.68],[23.2,48.0],[22.6,48.05]],[[24.9,47.73],[25.1,48.1],[25.4,48.4],[25.85,48.62],[26.42,48.55],[27.6,48.45],[27.4,48.2],[26.6,48.2],[26.2,47.95],[25.2,47.85]],[[28.1,45.45],[28.6,46.1],[29.6,46.4],[30.25,46.4],[30.55,46.1],[29.75,45.2],[28.7,45.2]]];
const pts=a=>a.map(p=>proj(p).map(v=>+v.toFixed(0)));
const poland='M'+pts(PL).map(p=>p.join(' ')).join('L')+'Z';
// Demarcation line of 28 September 1939: Pisa, Narew, Bug, San
const LINE=[[22.79,54.36],[22.78,53.98],[22.5,53.7],[21.95,53.5],[21.85,53.25],[21.6,53.08],[21.9,52.85],[22.4,52.65],[22.6,52.4],[23.2,52.25],[23.62,52.08],[23.55,51.55],[23.95,50.95],[24.05,50.5],[23.5,50.35],[22.9,50.3],[22.75,50.05],[22.78,49.75],[22.35,49.6],[22.55,49.09]];
// Rivers, rough: Vistula
const V=[[18.93,49.65],[19.2,50.03],[19.95,50.04],[20.7,50.25],[21.35,50.4],[21.8,50.65],[21.85,51.1],[21.75,51.45],[21.3,51.75],[21.05,52.2],[20.7,52.4],[20.1,52.4],[19.65,52.55],[19.0,52.7],[18.6,53.02],[18.2,53.15],[18.45,53.4],[18.75,53.5],[18.85,53.8],[18.8,54.1],[18.95,54.35]];
const C={warsaw:[21.01,52.23],berlin:[13.4,52.52],mokra:[18.91,50.99],auschwitz:[19.2,50.03],krakow:[19.94,50.06],treblinka:[22.05,52.63],sobibor:[23.59,51.45],belzec:[23.46,50.37],chelmno:[18.74,52.15],danzig:[18.65,54.35],lwow:[24.03,49.84],wilno:[25.28,54.69],moscow:[37.6,55.75],brest:[23.7,52.1],kock:[22.45,51.64],bochnia:[20.43,49.97],minsk:[27.56,53.9],kyiv:[30.52,50.45],bratislava:[19.3,48.75],konigsberg:[20.6,54.3],london:[-0.1,51.5]};
const cities=Object.fromEntries(Object.entries(C).map(([k,v])=>[k,pts([v])[0]]));
const out=`// Europe in September 1939 on a 2400 x 1500 sheet. Coasts and modern outlines: Natural Earth (public domain).\n// The 1939 Polish border and the demarcation line are drawn by hand from known points and are approximate.\nexport const LAND='${landPath}';\nexport const GERMANY='${germ}';\nexport const SLOVAKIA='${slovak}';\nexport const USSR='${ussr}';\nexport const POLAND='${poland}';\nexport const ROMANIA_HUNGARY='${NEUTRAL.map(q=>'M'+pts(q).map(p=>p.join(' ')).join('L')+'Z').join('')}';\nexport const LINE='M${pts(LINE).map(p=>p.join(' ')).join('L')}';\nexport const VISTULA='M${pts(V).map(p=>p.join(' ')).join('L')}';\nexport const PLACES=${JSON.stringify(cities)};\n`;
fs.writeFileSync(new URL('../../src/intro/mapdata.js',import.meta.url),out);console.log(out.length,cities);
