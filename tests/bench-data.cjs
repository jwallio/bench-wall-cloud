const assert=require('node:assert/strict'),B=require('../site/bench-data.js');
const indices=Array.from({length:10},(_,i)=>i);
const row=(x,valid=()=>true,leads=[0,1])=>({tick:i=>Array.isArray(x)?x[i]:x,valid,leads,count:()=>9});
const rows={a:row(2),b:row(3,(i,d)=>d===0||i>0),short:row(4,(_,d)=>d===0,[0]),
 'ECCC HRDPS':row(1,i=>i<5),Climatology:row(8),Persistence:row(6,i=>i>3)};
const order=Object.keys(rows),registry=Object.fromEntries(order.map(id=>[id,{enabled:true,
 reference:['Climatology','Persistence'].includes(id),tier:id==='b'?'ensemble':'raw'}]));
const t975_micro=[];t975_micro[9]=2306004;
const ds={indices,rows,scale:1,metric:'MAE',leads:[0,1],unit:i=>i,
 meta:{order,registry,eligible_percent:90,t975_micro,stations:indices.map(i=>({state:'AA',elev:i*400}))}};
const f=B.match(ds),rank=B.ranking(ds,f,0);
assert.equal(f.n,9);
assert.equal(f.rows.a[1].samples,81);
assert.equal(f.rows.Persistence[1].n,6);
assert.equal(f.rows.short[1],null);
assert.equal(B.ranking(ds,f,0,'raw')[0].n,9);
assert.deepEqual(rank.map(r=>r.id),['a','b','short']);
assert.equal(B.verdict(ds,f,rank,0).clear,true);
assert.equal(B.verdict({...ds,unit:()=>1},f,rank,0).clear,false);
const pair=B.partialPair(ds,f,'ECCC HRDPS','a',0);
assert.equal(pair.left.n,4);assert.equal(pair.right.n,4);
assert.equal(B.leaders(ds,ds,0,'raw')[0].id,'a');
const values=[-20,10,-1,1];const data={...ds,rows:{a:row(values)}};
const stat=(metric,rms=false)=>B.summary({...data,metric,rms},'a',0,[0,1,2,3]);
assert.equal(stat('Bias').typical,8);
assert.equal(B.match({...ds,metric:'RMSE_bc'}).rows.Climatology,undefined);
assert.equal(B.match({...ds,metric:'RMSE_recent'}).rows.Persistence,undefined);
assert.equal(stat('RMSE',true).value,Math.sqrt(502/4));
assert.equal(stat('FrequencyBias').value,0);
assert.equal(B.summary(ds,'a',0,[]),null);
assert.deepEqual(B.order('FrequencyBias',[2,.5,1,0].map(value=>({value}))).map(x=>x.rank),[1,2,2,4]);
assert.deepEqual(B.order('ETS',[.2,.4].map(value=>({value}))).map(x=>x.value),[.4,.2]);
const terms=a=>a.map(terms=>({terms,n:9}));
assert.deepEqual(B.ranges(terms([5,6,10,2]),terms([10,10,10,10])),{strong:0,useful:1,last:3});
assert.deepEqual(B.ranges([null],[]),{strong:-1,useful:-1,last:-1});
assert.equal(B.mountain(ds,0,['b','a','short']).wins.length,7);
console.log('Shared cohorts, partial coverage, ranks, medians, verdicts, leads and terrain passed');
