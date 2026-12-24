import { genMap, scatter, GW, GH, CELL } from '../src/map.js';
import { BIOMES } from '../src/data.js';
import { PNG } from 'pngjs'; import fs from 'fs';
const map = genMap(+process.argv[2]||3); const sc = scatter(map);
const png = new PNG({ width: GW*2, height: GH*2 });
for (let y=0;y<GH*2;y++) for (let x=0;x<GW*2;x++){ const i=x>>1,j=y>>1,k=j*GW+i; const h=map.heightAt(i*CELL+1,j*CELL+1);
 let c=[0,0,0]; const r=map.regionMap[k];
 if(map.water[k]===2)c=[30,60,110]; else if(map.water[k]===1)c=[70,110,140]; else {const g=BIOMES[map.regions[r].biome].ground; const l=0.7+h*0.03; c=g.map(v=>Math.min(255,v*255*l));
  const rr=map.regionMap[k+1]; if(rr!==r&&rr!==255)c=[20,20,20];}
 const o=(y*GW*2+x)*4; png.data[o]=c[0];png.data[o+1]=c[1];png.data[o+2]=c[2];png.data[o+3]=255;}
const dot=(x,z,c)=>{const px=Math.round(x/CELL*2),py=Math.round(z/CELL*2);for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const o=((py+a)*GW*2+px+b)*4;if(o>=0&&o<png.data.length){png.data[o]=c[0];png.data[o+1]=c[1];png.data[o+2]=c[2];}}};
sc.trees.forEach(t=>dot(t.x,t.z,[10,50,10])); sc.herds.forEach(t=>dot(t.x,t.z,[240,240,200])); sc.silver.forEach(t=>dot(t.x,t.z,[200,200,255])); sc.props.forEach(t=>dot(t.x,t.z,[90,80,70]));
fs.writeFileSync(process.argv[3]||'shots/map.png', PNG.sync.write(png));
