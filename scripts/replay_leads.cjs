// Replay Phase 2's displayed rankings. Change only the paired decision rule.
const fs=require('node:fs'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const V=require('../site/verification.js');
const root=process.argv[2]||'.cache/phase3-final';
function read(file){
  const raw=fs.readFileSync(file);
  return JSON.parse(file.endsWith('.bin')?zlib.gunzipSync(raw):raw);
}
const old=read('.cache/phase2/meta.json'),meta=read(root+'/meta.json');
assert.equal(meta.statistics_sha256,old.statistics_sha256);
assert.deepEqual(meta.order,old.order);
const scores=read('.cache/phase2/states.json');
assert.deepEqual(scores,read(root+'/states.json'));
const counts={},curves=[],examples=[];
let sensitivity;
for(const code of ['US','NC']){
 const stats=read('.cache/phase2/support/'+code+'.bin');
 const latest=read(root+'/support/'+code+'.bin');
 const indices=meta.stations.flatMap((s,i)=>code==='US'||s.state===code?[i]:[]);
 for(let k=0;k<meta.vm.length*meta.windows.length;k++){
  const start=k*10, [variable,metric]=meta.vm[Math.floor(k/5)], window=meta.windows[k%5];
  const file=V.check(read(root+'/lead/'+start+'.bin'),meta,start);
  const ds=V.data(file,meta,stats,indices,code==='US');
  const loss=v=>V.loss(metric,1,Math.round(v*1e6)/1e6);
  const val=(id,d)=>scores[code][id][start+d];
  function record(label,left,right,d){
    const key=code+' '+label;
    const r=counts[key]??={tested:0,named:0,lost:0,gained:0,now:0};
    const oldPair=V.paired(ds,left,right,d,indices,i=>i);
    const pair=V.paired(ds,left,right,d);
    if(!pair)return;
    if(code==='US'){
      const a=meta.order.indexOf(left),b=meta.order.indexOf(right);
      const stored=stats.pairs[Math.min(a,b)+'/'+Math.max(a,b)];
      const current=latest.pairs[Math.min(a,b)+'/'+Math.max(a,b)];
      assert.equal(pair.direction||0,(current[5][start+d]*(a<b?1:-1))||0);
      assert.equal(oldPair.direction||0,(stored[5][start+d]*(a<b?1:-1))||0);
    }
    const strict=label==='AIFS pair'?true:loss(val(left,d))<loss(val(right,d));
    const named=p=>strict&&(label==='AIFS pair'?p.direction!==0:p.direction===-1);
    r.tested++; r.named+=+named(oldPair); r.now+=+named(pair);
    if(named(oldPair)&&!named(pair))r.lost++;
    if(!named(oldPair)&&named(pair))r.gained++;
    if(label==='AIFS pair'&&metric==='RMSE'&&window===90&&[1,5,9].includes(d))
      examples.push([code,d,pair.n,pair.units,pair.value.toFixed(2),pair.reference.toFixed(2),
        ...[oldPair,pair].map(p=>p.direction===0?'Close':p.direction<0?'ENS':'Single')]);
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
        const wider=V.cohort(ds,[...ids.filter(id=>id!=='ECCC HRDPS'),'Climatology','Persistence']);
        const end=(set,id)=>V.horizon(set.rows[id],set.rows.Climatology).d;
        sensitivity='The short-range HRDPS footprint narrows the raw sample. Hiding HRDPS expands it to '+
          wider.n.toLocaleString('en-US')+' stations for this snapshot. '+
          ['NOAA GFS','ECMWF AIFS Single'].map(id=>meta.registry[id].label+' threshold lead '+end(fixed,id)+' → '+end(wider,id)+'.').join(' ');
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
table(['Region and class','Tested','Named before','Became close','Became named','Named now'],Object.entries(counts).map(([k,v])=>[k,...Object.values(v)]));
console.log('\n## AIFS ENS and Single · 90-day temperature RMSE (°C)\n');
table(['Area','Day','Stations','Units','ENS','Single','Before','After'],examples);
console.log('\nThe replay above uses the pair available on each individual day. The interactive paired curves require a fixed sample and can therefore have different counts.\n');
console.log('\n## National 90-day temperature RMSE (°C)\n\nPhase 2 → fixed. Default visible products include short-range models, partial products and both references. Each class uses a separate intersection over all available leads. Maximum absolute change covers Days 0–9 where available. A plus means the threshold holds to the product or display limit.\n');
console.log(sensitivity+'\n');
table(['Model','Fixed n','Day 1','Day 5','Day 9','Max absolute change','50% MSE lead'],curves);
