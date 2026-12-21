/* Derived only from verified station ticks. No tab or chart visibility in the matching key. */
const BenchData=((Verify)=>{
 const normal='Climatology',persist='Persistence',partial='ECCC HRDPS';
 const median=a=>{
   if(!a.length)return null;
   a.sort((x,y)=>x-y);
   return (a[(a.length-1)>>1]+a[a.length>>1])/2;
 };
 function summary(ds,id,d,indices){
   const row=ds.rows[id];
   if(!row)return null;
   let terms=0,absolute=0,samples=0,n=0;
   const values=[];
   for(const i of indices){
     if(!row.valid(i,d))continue;
     const v=row.tick(i,d);
     n++;terms+=ds.rms?v*v:v;samples+=row.count(i,d);
     if(ds.metric==='FrequencyBias')values.push(v);
     if(ds.metric==='Bias')absolute+=Math.abs(v);
   }
   if(!n)return null;
   const center=ds.metric==='FrequencyBias'?median(values):ds.rms?Math.sqrt(terms/n):terms/n;
   return {id,n,samples,terms,value:center/ds.scale,
     typical:ds.metric==='Bias'?absolute/n/ds.scale:null};
 }
 function loss(metric,x){
   if(metric==='FrequencyBias')return x>0?Math.max(x,1/x):Infinity;
   return Verify.loss(metric,1,x);
 }
 function order(metric,items){
   const sorted=items.filter(Boolean).sort((a,b)=>loss(metric,a.value)-loss(metric,b.value));
   let rank=0,previous;
   return sorted.map((item,i)=>{
     const key=Math.round(loss(metric,item.value)*1e9);
     if(key!==previous)rank=i+1;
     previous=key;
     return {...item,rank};
   });
 }
 function products(ds,tier='all'){
   const {registry,order}=ds.meta;
   return order.filter(id=>{
     const item=registry[id];
     return item.enabled&&!item.reference&&ds.rows[id]?.leads.length&&
       (tier==='all'||item.tier===tier)&&(!ds.metric.startsWith('CRPS')||item.category==='Ensemble');
   });
 }
 // A dry airport cannot supply a frequency ratio. Use the amount forecast
 // to establish domain, then require actual ratios at every shared lead.
 function match(ds,{tier='all',footprint=ds,reference=true,indices=ds.indices,day=null}={}){
   const days=id=>day===null?ds.rows[id].leads:[day];
   const enough=id=>days(id).every(d=>indices.filter(i=>footprint.rows[id]?.valid(i,d)).length*100>=
     ds.meta.eligible_percent*indices.length);
   const candidates=products(ds,tier).filter(id=>day===null||ds.rows[id].leads.includes(day));
   const eligible=candidates.filter(id=>id!==partial&&enough(id));
   const excluded=candidates.filter(id=>!eligible.includes(id));
   const required=eligible.slice();
   const corrected=ds.metric.endsWith('_bc')||ds.metric.startsWith('RMSE_');
   if(!corrected&&reference&&ds.rows[normal]?.leads.length&&enough(normal))required.push(normal);
   const shared=eligible.length?indices.filter(i=>required.every(id=>days(id).every(d=>ds.rows[id].valid(i,d)))):[];
   const rows={};
   for(const id of corrected?eligible:[...eligible,normal,persist]){
     if(!ds.rows[id])continue;
     rows[id]=ds.leads.map(d=>day!==null&&d!==day?null:summary(ds,id,d,shared));
   }
   return {indices:shared,n:shared.length,eligible,excluded,rows};
 }
 function ranking(ds,set,d,tier='all',shown=null){
   return order(ds.metric,set.eligible.filter(id=>(tier==='all'||ds.meta.registry[id].tier===tier)&&(!shown||shown.has(id))).map(id=>set.rows[id][d]));
 }
 function partialPair(ds,set,id,other,d){
   const ids=(set.n?set.indices:ds.indices).filter(i=>ds.rows[id]?.valid(i,d)&&(!other||ds.rows[other]?.valid(i,d)));
   return {left:summary(ds,id,d,ids),right:summary(ds,other,d,ids)};
 }
 function verdict(ds,set,ranked,d){
   if(ranked.length<2)return {clear:false,pair:null};
   const [a,b]=ranked,pair=Verify.paired(ds,a.id,b.id,d,set.indices);
   return {pair,clear:b.rank>1&&pair?.direction===-1&&pair.n===set.n};
 }
 function leaders(ds,footprint,d,tier,shown){
   const states=new Map();
   ds.meta.stations.forEach(({state},i)=>{
     if(!states.has(state))states.set(state,[]);
     states.get(state).push(i);
   });
   return Array.from(states,([state,indices])=>{
     const set=match(ds,{indices,footprint,day:d,tier,reference:false});
     const r=ranking(ds,set,d,tier,shown);
     return {state,n:set.n,id:r[1]?.rank===1?null:r[0]?.id??null,tie:r[1]?.rank===1};
   });
 }
 function ranges(rows,ref){
   let strong=-1,useful=-1,last=-1;
   for(let d=0;d<rows.length;d++){
     const a=rows[d],b=ref?.[d];
     if(!a||!b?.terms||a.n!==b.n)break;
     last=d;
     if(strong===d-1&&2*a.terms<=b.terms)strong=d;
     if(useful===d-1&&a.terms<b.terms)useful=d;
   }
   return {strong,useful,last};
 }
 function mountain(ds,d,ids){
   const [single,...regional]=ids,out=[];
   for(const i of ds.indices){
     const s=ds.meta.stations[i];
     if(!(s.elev>=1000)||!ds.rows[single]?.valid(i,d))continue;
     const winner=regional.filter(id=>ds.rows[id]?.valid(i,d)).sort((a,b)=>ds.rows[a].tick(i,d)-ds.rows[b].tick(i,d))[0];
     if(!winner)continue;
     const local=ds.rows[winner].tick(i,d),ai=ds.rows[single].tick(i,d);
     out.push({s,winner,local:local/ds.scale,ai:ai/ds.scale,gap:ai-local});
   }
   const wins=out.filter(x=>x.gap>0).sort((a,b)=>b.gap-a.gap);
   return {n:out.length,wins};
 }
 return {summary,match,ranking,partialPair,verdict,leaders,ranges,mountain,loss,order,products};
})(typeof module!=='undefined'?require('./verification.js'):Verify);
if(typeof module!=='undefined')module.exports=BenchData;
