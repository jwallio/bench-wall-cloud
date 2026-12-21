/* Station summaries only. No claim of matching individual weather cases. */
const Analysis=(()=>{
 const pairs=[
  ['AIFS ENS','AIFS Single','Ensemble mean and single run from the same family'],
  ['AIFS ENS','IFS ENS','AI and physics ensembles from ECMWF'],
  ['WN3 15d 0.05°','WN3 15d 0.1°','Station training and resolution both change'],
  ['WN3 48h 0.05°','WN3 48h 0.1°','Station training and resolution both change'],
  ['WN3 15d 0.1°','WeatherNext 2','Forecast generation and configuration change'],
  ['WN3 48h 0.1°','WeatherNext 2','Short-range generation comparison'],
  ['RRFS','HRRR','New and legacy US regional systems'],
  ['GEFS','GFS','Global ensemble mean and single run'],
  ['REFS','RRFS ENS','Regional ensemble systems'],
  ['HRDPS','HRRR','Canadian and US regional systems'],
  ['RRFS ENS','RRFS','Regional ensemble mean and single run'],
  ['WN3 48h 0.05°','WN3 15d 0.05°','Forecast range with the same station training class'],
  ['WN3 48h 0.1°','WN3 15d 0.1°','Forecast range at the same grid spacing']
 ];
 const siblings=[['AIFS ENS','AIFS Single'],['GEFS','GFS'],['RRFS ENS','RRFS']];
 const mean=x=>x.reduce((t,v)=>t+v,0)/x.length;
 function median(values){
   const a=[...values].sort((l,r)=>l-r),i=Math.floor(a.length/2);
   return a.length?(a[i]+a[a.length-1-i])/2:NaN;
 }
 function fixed(indices,leads,rows,test=()=>true){
   if(rows.some(r=>!r))return {days:[],ids:[]};
   const days=leads.filter(d=>rows.every(r=>r.leads.includes(d)));
   const ids=days.length?indices.filter(i=>days.every(d=>rows.every(r=>r.valid(i,d))&&test(i,d))):[];
   return {days,ids};
 }
 function comparison(a,b,left,right,extra=[]){
   const x=a.rows[left],y=b.rows[right];
   const {days,ids}=fixed(a.indices,a.leads,[x,y,...extra]);
   const byDay={};
   if(ids.length)for(const d of days){
     let l=0,r=0,w=0,ties=0,nl=0,nr=0,gains=0,losses=0;
     const points=ids.map(i=>{
       const u=x.tick(i,d),v=y.tick(i,d);
       gains+=Math.max(v-u,0);losses+=Math.max(u-v,0);
       l+=u;r+=v;w+=Number(u<v);ties+=Number(u===v);nl+=x.count(i,d);nr+=y.count(i,d);
       return {i,value:(u-v)/a.scale,left:u/a.scale,right:v/b.scale,samples:x.count(i,d),other:y.count(i,d)};
     });
     const n=ids.length;
     const lost=n-w-ties;
     const split=(l<r&&2*lost>n)||(l>r&&2*w>n);
     byDay[d]={n,left:l/n/a.scale,right:r/n/b.scale,value:(l-r)/n/a.scale,w,ties,nl,nr,points,
       split,lost,median:median(points.map(p=>p.value)),
       avgWin:w?gains/w/a.scale:null,avgLoss:lost?losses/lost/a.scale:null};
   }
   return {days,byDay,n:ids.length};
 }
 function ensemble(crps,mae,left,right){
   // Require all three products on the same station × lead support.
   return {point:comparison(mae,mae,left,right,[crps.rows[left]]),
     probability:comparison(crps,mae,left,right,[mae.rows[left]])};
 }
 function offsets(raw,bias,corrected,name){
   const x=raw.rows[name],y=bias.rows[name],z=corrected.rows[name];
   const {days,ids}=fixed(raw.indices,raw.leads,[x,y,z],(i,d)=>
     x.tick(i,d)>0&&Math.abs(y.tick(i,d))<=x.tick(i,d)&&x.count(i,d)===y.count(i,d));
   const byDay={};
   if(ids.length)for(const d of days){
     const points=ids.map(i=>({i,value:100*(y.tick(i,d)/x.tick(i,d))**2,
       left:x.tick(i,d)/raw.scale,right:z.tick(i,d)/raw.scale,
       bias:y.tick(i,d)/raw.scale,samples:x.count(i,d),other:z.count(i,d)}));
     const rms=key=>Math.sqrt(mean(points.map(p=>p[key]**2)));
     const left=rms('left'),right=rms('right');
     byDay[d]={value:mean(points.map(p=>p.value)),left,right,improvement:100*(1-right/left),
        n:ids.length,nl:points.reduce((n,p)=>n+p.samples,0),nr:points.reduce((n,p)=>n+p.other,0),points};
   }
   return {days,n:ids.length,byDay};
 }

 function diagnostics(ds,day,tier){
   const {meta,indices,rows,scale}=ds;
   const eligible=meta.order.filter(id=>meta.registry[id].enabled&&rows[id]&&
      indices.filter(i=>rows[id].valid(i,day)).length*100>=meta.eligible_percent*indices.length);
   const consensus=eligible.filter(id=>['raw','ensemble'].includes(meta.registry[id].tier));
   const typical=consensus.map(id=>median(indices.filter(i=>rows[id].valid(i,day)).map(i=>rows[id].tick(i,day))));
   const points=[];
   if(typical.every(v=>v>0)&&consensus.length>=3)for(const i of indices){
     if(!consensus.every(id=>rows[id].valid(i,day)))continue;
     const errors=consensus.map(id=>rows[id].tick(i,day));
     const ratios=errors.map((v,k)=>v/typical[k]);
     points.push({i,value:median(ratios),spread:(Math.max(...errors)-Math.min(...errors))/scale,
       flagged:errors.every((v,k)=>2*v>=3*typical[k]),errors:errors.map(x=>x/scale),
       samples:consensus.reduce((n,id)=>n+rows[id].count(i,day),0)});
   }
   points.sort((a,b)=>b.value-a.value);
   const flags=new Set(points.filter(p=>p.flagged).map(p=>p.i));
   const models=eligible.filter(id=>meta.registry[id].tier===tier);
   const shared=indices.filter(i=>models.every(id=>rows[id].valid(i,day)));
   function ranks(ids){
     if(!ids.length)return [];
     const sorted=models.map(id=>({id,n:ids.length,sum:ids.reduce((n,i)=>n+(ds.rms?rows[id].tick(i,day)**2:rows[id].tick(i,day)),0),
       samples:ids.reduce((n,i)=>n+rows[id].count(i,day),0)})).sort((a,b)=>a.sum-b.sum);
     return sorted.map(r=>({...r,value:(ds.rms?Math.sqrt(r.sum/r.n):r.sum/r.n)/scale,rank:1+sorted.findIndex(x=>x.sum===r.sum)}));
   }
   return {points,consensus,flags,before:ranks(shared),after:ranks(shared.filter(i=>!flags.has(i)))};
 }
 return {pairs,siblings,comparison,ensemble,offsets,diagnostics,fixed};
})();
if(typeof module!=='undefined')module.exports=Analysis;
