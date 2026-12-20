const fs=require('node:fs'),z=require('node:zlib'),assert=require('node:assert/strict');
const V=require('../site/verification.js'),A=require('../site/analysis.js');
const root=process.argv[2]||'.cache/phase3-final';
function read(path){
 const buf=fs.readFileSync(root+'/'+path);
 return JSON.parse(path.endsWith('.bin')?z.gunzipSync(buf):buf);
}
const m=read('meta.json'),name=Object.fromEntries(m.order.map(n=>[m.registry[n].label,n]));
assert.equal(m.statistics_sha256,require('../tests/fixtures/phase1.json').statistics_sha256);
console.log('# Forecast experiments · December 20, 2026\n\nAll results below use 90-day temperature scores in °C. The map and curves use one fixed set per comparison. The difficulty screen uses all eligible products at Day 1.\n');
for(const region of ['US','NC']){
 const stats=read('support/'+region+'.bin');
 const idx=m.stations.flatMap((s,i)=>region==='US'||region===s.state?[i]:[]);
 function series(metric){
   const start=m.vm.findIndex(([v,x])=>v==='temperature_2m'&&x===metric)*50+30;
   return V.data(V.check(read('lead/'+start+'.bin'),m,start),m,stats,idx,region==='US');
 }
 const [raw,bias,corrected,mae,crps]=['RMSE','Bias','RMSE_bc','MAE','CRPS'].map(series);
 console.log('## '+region+' · Day 1 offset analysis\n\n| Forecast | n | Systematic share | Raw | Retrospective | Reduction |\n|---|---:|---:|---:|---:|---:|');
 for(const id of m.order.filter(n=>m.registry[n].enabled&&!m.registry[n].reference)){
   const r=A.offsets(raw,bias,corrected,id),x=r.byDay[1];
   if(!x)continue;
   assert(r.days.every(d=>r.byDay[d].points.every((p,j)=>p.i===x.points[j].i)));
   assert(x.points.every(p=>p.value>=0&&p.value<=100));
   console.log('| '+[m.registry[id].label,x.n,x.value.toFixed(2)+'%',x.left.toFixed(2),x.right.toFixed(2),x.improvement.toFixed(2)+'%'].join(' | ')+' |');
 }
 const hard=A.diagnostics(raw,1,'raw');
 const order=a=>a.map(x=>m.registry[x.id].label).join(' → ');
 console.log('\n'+hard.flags.size+' flagged of '+hard.points.length+' complete stations across '+hard.consensus.length+' eligible products. Raw ranking before exclusions ('+hard.before[0].n+') '+order(hard.before)+'. After ('+hard.after[0].n+') '+order(hard.after)+'.\n');
 if(region==='NC'){
   for(const p of hard.points.filter(p=>p.flagged||['HSE','ECG'].includes(m.stations[p.i].id))){
     console.log('- '+m.stations[p.i].id+' · '+p.value.toFixed(2)+'× · range '+p.spread.toFixed(2)+' °C · '+(p.flagged?'flagged':'retained'));
   }
 }
 console.log('\n### Paired RMSE at Day 1\n\n| First | Second | n | First − second | First wins |\n|---|---|---:|---:|---:|');
 for(const [x,y] of A.pairs){
   const r=A.comparison(raw,raw,name[x],name[y]),p=r.byDay[1];
   assert(r.n>0&&p.w+p.ties<=r.n);
   assert(r.days.every(d=>r.byDay[d].points.every((pt,j)=>pt.i===p.points[j].i)));
   console.log('| '+[x,y,r.n,p.value.toFixed(2).replace('-0.00','0.00'),(100*p.w/r.n).toFixed(2)+'%'].join(' | ')+' |');
 }
 console.log('\n### Ensemble CRPS minus sibling MAE\n\n| Pair | n | Day 0 | Day 1 | First lower CRPS |\n|---|---:|---:|---:|---:|');
 for(const [x,y] of A.siblings){
   assert(!crps.rows[name[y]]);
   const r=A.comparison(crps,mae,name[x],name[y]);
   console.log('| '+[x+' vs '+y,r.n,r.byDay[0].value.toFixed(2),r.byDay[1].value.toFixed(2),r.first??'none'].join(' | ')+' |');
 }
 if(region==='US')console.log('');
}
