const assert=require('node:assert/strict');
const v=require('../site/verification.js');
for(const [label,expected] of [
  ['AIFS Single','ECMWF AIFS'],['AIFS ENS','ECMWF AIFS ENS'],['IFS ENS','ECMWF IFS ENS'],
  ['IFS ENS (mean)','ECMWF IFS ENS (mean)'],['GFS','GFS'],['ECMWF AIFS','ECMWF AIFS']
])assert.equal(v.displayName(label),expected);
const meta={eligible_percent:90,stations:['A','B','C'].map(id=>({id})),vm:[['temperature_2m','RMSE']],
  scale:[100],order:['a','b','short'],leads:[0,1],windows:[7],statistics_sha256:'abc'};
const f={version:1,order:meta.order,start:0,stations:['A','B','C'],digest:'abc',rows:{
  a:[[100,200,300,400,500,600],[9,9,9,-1,9,9]],
  b:[[200,300,400,500,600,700],[9,9,9,9,9,9]],
  short:[[100,0,300,0,500,0],[9,-1,9,-1,2,-1]]}};
assert.throws(()=>v.check({...f,stations:['C','B','A']},meta,0));
assert.throws(()=>v.check({...f,rows:{a:[[0],[]]}},meta,0));
const data=v.data(v.check(f,meta,0),meta,{minimum:meta.order.map(()=>[5,5])},[0,1,2]);
const eligible=v.cohort(data,meta.order);
assert.deepEqual(eligible.excluded,['a','short']);
assert.deepEqual(eligible.indices,[0,1,2]);
assert.deepEqual(Object.keys(eligible.rows),['b']);
const fixed=v.cohort({...data,meta:{...meta,eligible_percent:30}},meta.order);
assert.deepEqual(fixed.indices,[0]);
assert.equal(fixed.rows.a[1].n,1);
assert.equal(fixed.rows.short[1],null);
assert.deepEqual(v.cohort(data,['a','b']).indices,[0,1,2]);
const ten={...data,indices:[0,1,2,3,4,5,6,7,8,9],rows:{x:{...data.rows.b,leads:[0],valid:i=>i<9}}};
assert.equal(v.cohort(ten,['x']).n,9);
const t=Array(53).fill(null);t[5]=2776445;t[8]=2364624;
const borderline=new Map([0,0,0,1,1,1,1,1].map((sum,i)=>[i,{sum,count:1}]));
// Use a sample with t between 2 and 2.365.
borderline.get(7).sum=4;
assert.equal(v.consistency(borderline,8,8,Array(9).fill(2000000)),1);
assert.equal(v.consistency(borderline,8,8,t),0);
assert.equal(v.horizon([{terms:5},{terms:6},{terms:4}],Array(3).fill({terms:10})).d,0);
assert.equal(v.horizon([{terms:1}],[{terms:0}]),null);
const clusters=new Map([1,2,3,4,5].map(i=>[i,{sum:i===1?100:1,count:i===1?100:1}]));
assert.equal(v.consistency(clusters,104,104,t),1);
clusters.get(1).sum=-100;
assert.equal(v.consistency(clusters,104,-96,t),-1);
clusters.set(null,{sum:1,count:1});
assert.equal(v.consistency(clusters,105,-95),0);
assert.equal(v.consistency(new Map([[1,{count:100,sum:100}]]),100,100),0);
console.log('Passed fixed station intersections, unequal cluster sizes, missing geography and exact horizon boundaries');
