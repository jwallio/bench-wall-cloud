// Compare both fits on identical stations at every supported lead for each model.
const fs=require('node:fs'), z=require('node:zlib'), assert=require('node:assert/strict');
const V=require('../site/verification.js'), A=require('../site/analysis.js');
const root=process.argv[2]||'.cache/recent/data';
const read=path=>JSON.parse(path.endsWith('.bin')?z.gunzipSync(fs.readFileSync(root+'/'+path)):fs.readFileSync(root+'/'+path));
const m=read('meta.json'), mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
assert.deepEqual(m.recent_windows,{7:30,14:90,30:90,90:180});
const products=m.order.filter(id=>m.registry[id].enabled&&!m.registry[id].reference);
for(const area of ['US','NC']){
 const stats=read('support/'+area+'.bin'), sample=[];
 assert.equal(stats.digest,m.statistics_sha256);
 const indices=m.stations.flatMap((s,i)=>area==='US'||s.state===area?[i]:[]);
 for(const w of [7,14,30,90]){
  const sets=['RMSE','Bias','RMSE_prior','RMSE_recent'].map(metric=>{
   const vi=m.vm.findIndex(([v,x])=>v==='temperature_2m'&&x===metric);
   const start=(vi*m.windows.length+m.windows.indexOf(w))*m.leads.length;
   return V.data(V.check(read('lead/'+start+'.bin'),m,start),m,stats,indices);
  });
  for(const id of products){
   const rows=sets.map(ds=>ds.rows[id]), days=rows[0]?.leads;
   if(!days?.length||!rows.every(r=>r&&days.every(d=>
    indices.filter(i=>r.valid(i,d)).length*100>=m.eligible_percent*indices.length)))continue;
   const {ids}=A.fixed(indices,days,rows,(i,d)=>rows[0].tick(i,d)>0&&
    Math.abs(rows[1].tick(i,d))<=rows[0].tick(i,d)&&rows[0].count(i,d)===rows[1].count(i,d));
   assert(ids.length);
   const [raw,old,recent]=[0,2,3].map(k=>days.map(d=>
    Math.sqrt(mean(ids.map(i=>rows[k].tick(i,d)**2)))/sets[k].scale));
   if(w===90)assert.deepEqual(recent,old);
   sample.push({id,w,n:ids.length,leads:days.length,old:mean(old),recent:mean(recent),raw:mean(raw)});
  }
 }
 console.log(area);
 for(const w of [7,14,30,90,'all']){
  const groups=products.map(id=>sample.filter(r=>r.id===id&&(w==='all'||w===r.w))).filter(g=>g.length);
  const [raw,old,recent]=['raw','old','recent'].map(k=>mean(groups.map(g=>mean(g.map(r=>r[k])))));
  console.log(w,groups.length,'models',raw.toFixed(4),old.toFixed(4),recent.toFixed(4),
   'gain vs raw (%)', (100*(1-old/raw)).toFixed(2),(100*(1-recent/raw)).toFixed(2),
   'gain vs prior (%)', (100*(1-recent/old)).toFixed(2),'change (°C)',(recent-old).toFixed(4));
 }
 if(process.argv.includes('--detail'))console.table(sample.map(r=>({...r,id:m.registry[r.id].label,
  raw:r.raw.toFixed(3),old:r.old.toFixed(3),recent:r.recent.toFixed(3),change:(r.recent-r.old).toFixed(3)})));
}
