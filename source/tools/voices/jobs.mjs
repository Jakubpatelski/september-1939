import {LINES,CIVILIANS} from '../../src/fx/lines.js';import fs from 'fs';
// three men a side: Supertonic voices 5-9 are the male ones
const MEN={pl:[[6,185],[7,215],[9,170]],de:[[5,210],[8,180],[9,165]]},out=[];
for(const [id,l] of Object.entries(LINES))for(const lang of ['pl','de'])l[lang].forEach(([text],n)=>MEN[lang].forEach(([sid,pitch],m)=>out.push({key:`${id}_${lang}_${n}_${m}`,id,lang,n,m,text,sid,pitch,style:'shout'})));
const FOLK=[[1,300],[3,275],[5,190],[8,170]];
for(const [id,l] of Object.entries(CIVILIANS))l.forEach(([text],n)=>FOLK.forEach(([sid,pitch],m)=>out.push({key:`civ-${id}_pl_${n}_${m}`,id,lang:'pl',n,m,text,sid,pitch:id==='hide'?pitch*.85:pitch,style:id==='hide'?'whisper':'scared'})));
fs.writeFileSync('jobs.json',JSON.stringify(out));console.log(out.length);
