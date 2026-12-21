const assert=require('node:assert/strict'),fs=require('node:fs'),z=require('node:zlib'),crypto=require('node:crypto');
const B=require('../site/bench-data.js'),V=require('../site/verification.js');
const [root,source]=process.argv.slice(2);
const m=JSON.parse(fs.readFileSync(root+'/meta.json'));
const digest='9f4a5f7099da9e2143aff8d09095c3aafd5c0b3233b293a2859145b75bb9e1db';
assert.equal(crypto.createHash('sha256').update(fs.readFileSync(source)).digest('hex'),digest);
assert.equal(m.statistics_sha256,digest);assert.equal(m.period_end,'2026-12-20');
const name=id=>m.registry[id].label;
function read(key){
 const f=JSON.parse(z.gunzipSync(fs.readFileSync(root+'/lead/'+key+'.bin')));
 return V.data(V.check(f,m,key),m,null,m.stations.map((_,i)=>i),true);
}
const mae=read(130),t=B.match(mae),scores=B.ranking(mae,t,1);
const lookup=Object.fromEntries(m.order.map(id=>[name(id),id]));
const counts={};
for(const row of B.leaders(mae,mae,1,'raw')){const key=row.id?name(row.id):'unranked'; counts[key]=(counts[key]||0)+1;if(key!=='AIFS Single')console.log(row.state,key,row.n)}
console.log('State leaders',counts,'fixed',t.n);
const gaps=[];
function compare(key,value,expected){
 const delta=Math.abs(Math.round(value*1e6)-Math.round(expected*1e6));
 console.log(key,value.toFixed(4),'expected',expected,delta>20000?'GAP':'');
 if(delta>20000)gaps.push([key,Math.round(value*1e6)]);
}
const pair=B.partialPair(mae,t,lookup.HRDPS,lookup['AIFS Single'],1);
for(const [label,expected] of Object.entries({'AIFS Single':2.53,RRFS:2.94,HRRR:3.03,GFS:3.49,'AIFS ENS':2.49,'WN3 48h 0.05°':2.11,'WN3 15d 0.05°':2.14,Climatology:6.67,Persistence:7.25})){
 const x=t.rows[lookup[label]][1];compare(label+' n='+x.n,x.value*1.8,expected);
}
compare('HRDPS n='+pair.left.n,pair.left.value*1.8,2.88);
compare('AIFS on HRDPS subset',pair.right.value*1.8,2.48);
for(const [ds,targets] of [[read(380),{GFS:.342,RRFS:.339,HRRR:.327,'AIFS Single':.203}],[read(530),{HRRR:1.29,RRFS:1.33,GFS:1.46,'AIFS Single':3.31}]]){
 const footprint=read(580);
 for(const tier of ['all','raw']){
   const set=B.match(ds,{footprint,tier,reference:false});
   console.log(ds.metric,tier,set.n);
   assert.equal(set.n,({ETS:{all:2413,raw:2442},FrequencyBias:{all:2107,raw:2199}})[ds.metric][tier]);
   for(const [id,y] of Object.entries(targets))compare(ds.metric+' '+tier+' '+id,set.rows[lookup[id]][1].value,y);
 }
}
assert.equal(scores.length,14);assert.equal(t.n,2289);
// The supplied ratio is a single-run comparison (2,199 stations). The
// four-tab intersection has 2,107 stations. Flag any change to either.
assert.deepEqual(gaps,[['FrequencyBias all AIFS Single',3283000]]);
assert.deepEqual(counts,{'AIFS Single':44,GFS:1,HRRR:1,RRFS:3,unranked:1});
assert.equal(pair.left.n,1189);
assert.equal(t.rows.Persistence[1].n,2258);
const bias=B.match(read(230),{tier:'raw',reference:false});
assert.equal(bias.n,2448);
for(const [id,expected] of Object.entries({'AIFS Single':114,RRFS:96,HRRR:104,GFS:157})){
  assert.equal(Math.round(180*bias.rows[lookup[id]][1].typical),expected);
}
const rain=read(680),r=B.match(rain);
assert.equal(r.n,2278);
const ref=r.rows.Climatology[1].terms;
assert.equal(r.eligible.length,5);
assert.equal(r.eligible.filter(id=>r.rows[id][1].terms>ref).length,4);
const rmse=B.match(read(30));
assert.deepEqual(B.ranges(rmse.rows[lookup.GFS],rmse.rows.Climatology),{strong:4,useful:7,last:9});
assert.deepEqual(B.ranges(rmse.rows[lookup['AIFS Single']],rmse.rows.Climatology),{strong:6,useful:9,last:9});
console.log('Pinned replay passed. One documented cross-class gap over 0.02.');
