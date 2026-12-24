// Reads the meshes and expressions of one avatar. Usage: node read-avatar.mjs in.fbx out.json (needs three and a folder with node_modules)
import {readFileSync,writeFileSync} from 'fs';import {pathToFileURL} from 'node:url';const N=pathToFileURL(process.cwd()+'/node_modules/three/').href;const THREE=await import(N+'build/three.module.js');
globalThis.window=globalThis;globalThis.document={createElementNS:()=>({addEventListener(){},removeEventListener(){}, set src(v){}})};
const {FBXLoader}=await import(N+'examples/jsm/loaders/FBXLoader.js');
const b=readFileSync(process.argv[2]);const o=new FBXLoader().parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'');
o.updateMatrixWorld(true);const out=[];
o.traverse(m=>{if(!m.isMesh)return;const g=m.geometry;const mats=[].concat(m.material).map(x=>x.name);
 console.log(m.name,g.attributes.position.count/3,'tris',mats.join(),JSON.stringify(g.groups),'morphs',(g.morphAttributes.position||[]).length, g.morphTargetsRelative);
 const e=m.matrixWorld.elements;console.log('world',Array.from(e).map(v=>+v.toFixed(3)).join());
 const names=Object.keys(m.morphTargetDictionary||{});if(process.argv[4])console.log(names.join(' '));
 out.push({name:m.name,mats,groups:g.groups,world:Array.from(e),p:Array.from(g.attributes.position.array,v=>+v.toFixed(5)),u:Array.from(g.attributes.uv.array,v=>+v.toFixed(6)),morphs:Object.fromEntries((g.morphAttributes.position||[]).map((a,i)=>[names[i],Array.from(a.array,v=>+v.toFixed(5))]))});
 if(m.skeleton&&process.argv[4])console.log(m.skeleton.bones.map(b=>b.name+':'+b.getWorldPosition(new THREE.Vector3()).toArray().map(v=>v.toFixed(1))).filter(s=>/head|eye|jaw|neck/i.test(s)).join('\n'));
});
writeFileSync(process.argv[3],JSON.stringify(out));
