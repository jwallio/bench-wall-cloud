/* Shared by the browser and the frozen-data replay. All comparisons use native ticks. */
const Verify = (() => {
  // Registry labels also key paired analyses. Only translate them for display.
  const displayNames = new Map([
    ['AIFS Single', 'ECMWF AIFS'],
    ['AIFS ENS', 'ECMWF AIFS ENS'],
    ['IFS ENS', 'ECMWF IFS ENS'],
    ['IFS ENS (mean)', 'ECMWF IFS ENS (mean)']
  ]);
  const displayName = label => displayNames.get(label) ?? label;

  function check(file, meta, start) {
    const size=meta.stations.length*meta.leads.length;
    if(file.version!==(meta.lead_version??1) || file.digest!==meta.statistics_sha256 || file.start!==start ||
       file.stations?.length!==meta.stations.length || !file.stations.every((id,i)=>meta.stations[i].id===id) ||
       !file.rows || !Array.isArray(file.order) || JSON.stringify(Object.keys(file.rows))!==JSON.stringify(file.order))throw Error('Incompatible lead file');
    for(const [id,row] of Object.entries(file.rows)){
      if(!meta.order.includes(id)||row.length!==2||row.some(a=>!Array.isArray(a)||a.length!==size)||
         !row[0].every(Number.isSafeInteger)||!row[1].every(x=>Number.isSafeInteger(x)&&x>=-1))
        throw Error('Invalid station series for '+id);
    }
    return file;
  }

  function data(file,meta,stats,indices,national=false){
    const width=meta.leads.length, start=file.start;
    const vi=Math.floor(start/(width*meta.windows.length)),metric=meta.vm[vi][1],scale=meta.scale[vi];
    const rows={};
    for(const [id,[q,c]] of Object.entries(file.rows)){
      const j=meta.order.indexOf(id),minimum=stats?.minimum[j];
      const valid=(i,d)=>c[i*width+d]>=(minimum?minimum[start+d]:1);
      rows[id]={valid,tick:(i,d)=>q[i*width+d],count:(i,d)=>c[i*width+d],
        leads:meta.leads.filter(d=>indices.some(i=>valid(i,d)))};
    }
    const unit=i=>national?meta.stations[i].state:meta.stations[i].division;
    const rms=meta.rmse_aggregation==='equal_station_mse'&&metric.startsWith('RMSE');
    return {rows,indices,scale,metric,unit,leads:meta.leads,meta,national,rms};
  }

  // The state/division mean gets weight n_g/N. Its cluster score is
  // sum(d_g) - n_g * mean(d). Use CR1 with the two-sided t cutoff for G-1 df.
  function consistency(groups,n,total,critical){
    const g=BigInt(groups.size),N=BigInt(n),T=BigInt(total);
    if(g<5n||groups.has(null)||groups.has(undefined))return 0;
    let ss=0n;
    for(const {sum,count} of groups.values()){
      const error=N*BigInt(sum)-BigInt(count)*T;
      ss+=error*error;
    }
    const t=critical[groups.size];
    if(!Number.isSafeInteger(t)||t<=0)throw Error('Missing geographic critical value');
    return (g-1n)*N*N*T*T*1000000000000n>BigInt(t)**2n*g*ss ? Math.sign(total):0;
  }

  function loss(metric,scale,x){
    if(['ETS','HSS','FSS'].includes(metric))return -x;
    if(metric==='Bias'||metric==='FrequencyBias')return Math.abs(x-(metric==='Bias'?0:scale));
    return x;
  }
  function paired(ds,left,right,d,indices=ds.indices,unit=ds.unit){
    const a=ds.rows[left],b=ds.rows[right];
    if(!a||!b)return null;
    let x=0,y=0,n=0,samples=0,referenceSamples=0,w=0,total=0;
    const groups=new Map();
    for(const i of indices){
      if(!a.valid(i,d)||!b.valid(i,d))continue;
      const l=a.tick(i,d),r=b.tick(i,d),diff=ds.rms?l*l-r*r:loss(ds.metric,ds.scale,l)-loss(ds.metric,ds.scale,r);
      n++;x+=ds.rms?l*l:l;y+=ds.rms?r*r:r;total+=diff;w+=Number(diff<0);
      samples+=a.count(i,d);referenceSamples+=b.count(i,d);
      const key=unit(i),g=groups.get(key)||{sum:0,count:0};
      g.sum+=diff;g.count++;groups.set(key,g);
    }
    if(!n)return null;
    const direction=consistency(groups,n,total,ds.meta.t975_micro);
    const score=v=>(ds.rms?Math.sqrt(v/n):v/n)/ds.scale;
    return {n,w,p:w/n,samples,referenceSamples,value:score(x),reference:score(y),
      direction,sig:direction!==0,units:groups.has(null)?0:groups.size};
  }

  function cohort(ds,ids){
    // Partial products remain available for targeted pairs. Never let their
    // smaller footprint define all the other models' lead curves.
    const candidates=[...new Set(ids)].filter(id=>ds.rows[id]?.leads.length);
    const models=candidates.filter(id=>{
      const row=ds.rows[id];
      return row.leads.every(d=>ds.indices.filter(i=>row.valid(i,d)).length*100>=
        ds.meta.eligible_percent*ds.indices.length);
    });
    const excluded=candidates.filter(id=>!models.includes(id));
    const indices=models.length?ds.indices.filter(i=>models.every(id=>{
      const a=ds.rows[id];return a.leads.every(d=>a.valid(i,d));
    })):[];
    const n=indices.length,rows={};
    for(const id of models){
      const a=ds.rows[id];
      rows[id]=ds.leads.map(d=>{
        if(!n||!a.leads.includes(d))return null;
        let sum=0,samples=0,terms=0;
        for(const i of indices){
          const q=a.tick(i,d);
          sum+=q;samples+=a.count(i,d);
          terms+=ds.metric.startsWith('RMSE')?q*q:q;
        }
        return {n,samples,value:(ds.rms?Math.sqrt(terms/n):sum/n)/ds.scale,terms};
      });
    }
    return {indices,n,rows,excluded};
  }

  function horizon(rows,normal){
    if(!rows||!normal)return null;
    let d=-1,last=-1;
    for(let i=0;i<rows.length;i++){
      if(!rows[i]||!normal[i]?.terms)break;
      last=i;
      if(d===i-1 && 2*rows[i].terms<=normal[i].terms)d=i;
    }
    return last<0?null:{d,last};
  }
  return {displayName,check,data,paired,consistency,loss,cohort,horizon};
})();
if(typeof module!=='undefined')module.exports=Verify;
