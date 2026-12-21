// Replay the frozen station, two-SE cluster and t-based decisions on identical scores.
const fs=require('node:fs'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const V=require('../site/verification.js');
const root=process.argv[2]||'.cache/phase3-revised';
function read(file){
  const raw=fs.readFileSync(file);
  return JSON.parse(file.endsWith('.bin')?zlib.gunzipSync(raw):raw);
}
const old=read('.cache/phase2/meta.json'),meta=read(root+'/meta.json');
assert.equal(meta.statistics_sha256,old.statistics_sha256);
assert.deepEqual(meta.order,old.order);
const scores=read('.cache/phase2/states.json');
assert.deepEqual(scores,read(root+'/states.json'));
const counts={},curves=[],examples=[],newlyNamed=[];
const legacy=Array(meta.stations.length+1).fill(2000000);
let sensitivity;
for(const code of ['US','NC']){
 const stats=read('.cache/phase2/support/'+code+'.bin');
 const phase3=read('.cache/phase3-final/support/'+code+'.bin');
 const latest=read(root+'/support/'+code+'.bin');
 const indices=meta.stations.flatMap((s,i)=>code==='US'||s.state===code?[i]:[]);
 for(let k=0;k<meta.vm.length*meta.windows.length;k++){
  const start=k*10, [variable,metric]=meta.vm[Math.floor(k/5)], window=meta.windows[k%5];
  const file=V.check(read(root+'/lead/'+start+'.bin'),meta,start);
  const ds=V.data(file,meta,stats,indices,code==='US');
  const previous={...ds,meta:{...meta,t975_micro:legacy}};
  const loss=v=>V.loss(metric,1,Math.round(v*1e6)/1e6);
  const val=(id,d)=>scores[code][id][start+d];
  function record(label,left,right,d){
    const key=code+' '+label;
    const r=counts[key]??={tested:0,named:0,lost:0,gained:0,now:0};
    const oldPair=V.paired(previous,left,right,d,indices,i=>i);
    const before=V.paired(previous,left,right,d);
    const pair=V.paired(ds,left,right,d);
    if(!pair)return;
    if(code==='US'){
      const a=meta.order.indexOf(left),b=meta.order.indexOf(right);
      const stored=stats.pairs[Math.min(a,b)+'/'+Math.max(a,b)];
      assert.equal(before.direction||0,(phase3.pairs[Math.min(a,b)+'/'+Math.max(a,b)][5][start+d]*(a<b?1:-1))||0);
      const current=latest.pairs[Math.min(a,b)+'/'+Math.max(a,b)];
      assert.equal(pair.direction||0,(current[5][start+d]*(a<b?1:-1))||0);
      assert.equal(oldPair.direction||0,(stored[5][start+d]*(a<b?1:-1))||0);
    }
    const strict=label==='AIFS pair'?true:loss(val(left,d))<loss(val(right,d));
    const named=p=>strict&&(label==='AIFS pair'?p.direction!==0:p.direction===-1);
    r.tested++; r.named+=+named(before); r.now+=+named(pair);
    if(named(before)&&!named(pair))r.lost++;
    if(!named(before)&&named(pair))r.gained++;
    if(code==='NC'&&label!=='AIFS pair'&&!named(oldPair)&&named(before)){
      newlyNamed.push([label,variable==='temperature_2m'?'Temperature':'Rain',metric,window,d,
        meta.registry[left].label,meta.registry[right].label,pair.units,named(pair)?'Retained':'Close']);
    }
    if(label==='AIFS pair'&&metric==='RMSE'&&window===90&&[1,5,9].includes(d))
      examples.push([code,d,pair.n,pair.units,pair.value.toFixed(2),pair.reference.toFixed(2),
        ...[before,pair].map(p=>p.direction===0?'Close':p.direction<0?'ENS':'Single')]);
  }
  for(const tier of ['raw','ensemble','station']){
    if((tier==='station'&&variable!=='temperature_2m')||(metric.startsWith('CRPS')&&tier!=='ensemble'))continue;
    const ids=meta.order.filter(id=>{
      const m=meta.registry[id];
      return m.enabled&&m.tier===tier&&(!metric.startsWith('CRPS')||m.category==='Ensemble');
    });
    for(const d of meta.leads){
      const ranked=ids.filter(id=>old.ranked[code][meta.order.indexOf(id)][start+d]==='1'&&val(id,d)!=null)
        .sort((a,b)=>loss(val(a,d))-loss(val(b,d)));
      if(ranked.length>=2)record(tier,ranked[0],ranked[1],d);
    }
    if(code==='US'&&metric==='RMSE'&&window===90){
      const fixed=V.cohort(ds,[...ids,'Climatology','Persistence']);
      if(tier==='raw'){
        const prior=V.cohort({...ds,meta:{...meta,eligible_percent:0}},[...ids,'Climatology','Persistence']);
        const end=(set,id)=>V.horizon(set.rows[id],set.rows.Climatology).d;
        sensitivity='Excluding '+fixed.excluded.map(id=>meta.registry[id].label).join(', ')+
          ' changes the raw sample from '+prior.n+' to '+fixed.n+' stations. '+
          ['NOAA GFS','ECMWF AIFS Single'].map(id=>meta.registry[id].label+' threshold lead '+end(prior,id)+' → '+end(fixed,id)+'.').join(' ');
      }
      for(const id of ids){
        const row=fixed.rows[id];
        if(!row)continue;
        const cells=[1,5,9].map(d=>!row[d]?'—':val(id,d).toFixed(2)+' → '+row[d].value.toFixed(2));
        const h=V.horizon(row,fixed.rows.Climatology);
        const max=Math.max(...ds.leads.filter(d=>row[d]).map(d=>Math.abs(val(id,d)-row[d].value)));
        curves.push([meta.registry[id].label,fixed.n,...cells,max.toFixed(2),h.d<0?'none':h.d+(h.d===h.last?'+':'')]);
      }
    }
  }
  for(const d of meta.leads)record('AIFS pair','ECMWF AIFS ENS','ECMWF AIFS Single',d);
 }
}
function table(labels,rows){
 console.log('| '+labels.join(' | ')+' |\n|'+labels.map(()=>'---').join('|')+'|');
 for(const r of rows)console.log('| '+r.join(' | ')+' |');
}
console.log('# Fixed-station curves and geographic consistency\n\nFrozen December 20, 2026 build. Each headline cell is one selectable class, variable, metric, window and lead with at least two eligible products. The separate AIFS pair covers all comparable cells, including partial coverage. Its direction uses paired mean station loss. It never entered the cross-class headline totals.\n');
for(const area of ['US','NC']){
 const total={tested:0,named:0,lost:0,gained:0,now:0};
 for(const tier of ['raw','ensemble','station']){
   for(const k of Object.keys(total))total[k]+=counts[area+' '+tier][k];
 }
 counts[area+' headlines']=total;
}
assert.equal(newlyNamed.length,11);
console.log('Before uses the approved Phase 3 two-SE rule. After uses t(0.975, G−1) with the same clusters and equal station weights.\n');
table(['Region and class','Tested','Named before','Became close','Became named','Named now'],Object.entries(counts).map(([k,v])=>[k,...Object.values(v)]));
console.log('\n## Eleven NC cells promoted by the previous geographic rule\n');
table(['Class','Field','Metric','Window','Day','Leader','Runner up','Divisions','Revised'],newlyNamed);
console.log('\n## AIFS ENS and Single · 90-day temperature RMSE (°C)\n');
table(['Area','Day','Stations','Units','ENS','Single','Before','After'],examples);
console.log('\nThe replay above uses the pair available on each individual day. The interactive paired curves require a fixed sample and can therefore have different counts.\n');
console.log('\n## National 90-day temperature RMSE (°C)\n\nSingle-day scores → revised fixed curves. Only products with ≥90% coverage at each available lead enter the curves. Each class uses a separate intersection over all available leads. Maximum absolute change covers Days 0–9 where available. A plus means the threshold holds to the product or display limit.\n');
console.log(sensitivity+'\n');
table(['Model','Fixed n','Day 1','Day 5','Day 9','Max absolute change','50% MSE lead'],curves);
