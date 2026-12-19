import { buildGarden } from '../src/flower/garden.js';
import { computeExposure } from '../src/flower/exposure.js';
import { layoutFlower } from '../src/flower/layout.js';
import { buildShell } from '../src/flower/shell.js';
import { rng } from '../src/util/rng.js';
let t=performance.now(); const lap=(l)=>{const n=performance.now();console.log(l,(n-t).toFixed(0)+'ms');t=n;};
const g = buildGarden(); lap('garden');
const sh = buildShell(g.surfaces,1); lap('shell '+sh.count+' verts');
const ex = computeExposure(g.surfaces); lap('exposure');
const r = rng(5);
const info = Array.from({length:117},()=>{const w=3+r()*6; return {inkW:w,inkH:0.9+r()*0.3,cellW:w+0.4,cellH:1.5,baselineShift:0.1,fs:1,rect:[0,0,.1,.1]}});
const L = layoutFlower(g,{info},ex,{budget:17000,em0:0.03}); lap('layout');
console.log('count',L.count,'em',L.em.toFixed(4),'pitch',L.pitch.toFixed(4));
let nan=0; for(const k in L.arrays) for(const v of L.arrays[k]) if(!Number.isFinite(v)) nan++;
console.log('nan',nan);
const per={}; for(let i=0;i<L.count;i++){const s=g.surfaces[L.inst.sid[i]];per[s.kind]=(per[s.kind]||0)+1}
console.log('per kind',per);
// bbox of petals
let mn=[9,9,9],mx=[-9,-9,-9];for(let i=0;i<L.count;i++)for(let k=0;k<3;k++){const v=L.inst.center[i*3+k];mn[k]=Math.min(mn[k],v);mx[k]=Math.max(mx[k],v)}
console.log('bbox',mn.map(v=>v.toFixed(2)),mx.map(v=>v.toFixed(2)));
