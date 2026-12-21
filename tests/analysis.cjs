const assert=require('node:assert/strict');
const A=require('../site/analysis.js');
const model=(values,leads=[0,1])=>({leads,valid:(i,d)=>Number.isInteger(values[i]?.[d]),
  tick:(i,d)=>values[i][d],count:()=>100});
const ds=(rows,n=4)=>({leads:[0,1],rows,indices:Array.from({length:n},(_,i)=>i),scale:100});
const raw=ds({x:model([[100,200],[200,400],[900,800],[0,900]])});
const bias=ds({x:model([[-50,100],[0,100],[600,600],[0,100]])});
const corrected=ds({x:model([[90,160],[150,300],[900,null],[100,900]])});
const o=A.offsets(raw,bias,corrected,'x');
assert.equal(o.n,2); // missing correction at one lead and zero RMSE each exclude a site everywhere
assert.equal(o.byDay[0].value,12.5);
assert.equal(Math.round(o.byDay[0].left*1000),1581);
assert.equal(Math.round(o.byDay[0].right*1000),1237);
assert.equal(Math.round(o.byDay[0].improvement*100),2177);
assert(A.offsets(corrected,bias,raw,'x').byDay[0].improvement<0);
assert.equal(A.offsets(raw,bias,ds({}),'x').n,0);
const comparison=A.comparison(raw,corrected,'x','x');
assert.equal(comparison.n,3);
assert(comparison.byDay[0].split && comparison.byDay[0].value<0);
assert.equal(comparison.byDay[0].w,1);
const same=A.comparison(raw,raw,'x','x');
const point=ds({e:model([[0],[0],[0],[500]],[0]),x:model([[10],[10],[10],[10]],[0])});
const reversal=A.comparison(point,point,'e','x').byDay[0];
assert(reversal.split && reversal.w===3 && reversal.avgWin===0.1 && reversal.avgLoss===4.9);
const contrasts=A.ensemble(ds({e:model([[0],[0],[null],[100]],[0])}),point,'e','x');
assert.equal(contrasts.point.n,3);
assert.equal(contrasts.probability.n,3);
assert.deepEqual(contrasts.point.byDay[0].points.map(p=>p.i),[0,1,3]);
assert(contrasts.point.byDay[0].left>contrasts.probability.byDay[0].left);
assert.equal(same.byDay[0].ties,4);
assert(!same.byDay[0].split);
const stations=ds({a:model([[100],[100],[150],[100],[100]]),
 b:model([[200],[200],[300],[200],[200]]),c:model([[100],[100],[150],[500],[100]])},5);
stations.meta={order:['a','b','c'],registry:Object.fromEntries(['a','b','c'].map(id=>[id,{tier:'raw',enabled:true}])),eligible_percent:90};
const hard=A.diagnostics(stations,0,'raw');
assert.deepEqual([...hard.flags],[2]); // exactly 1.5 at every model, vs just one outlier at station 3
assert.equal(hard.after[0].n,4);
assert.equal(hard.points.find(p=>p.i===3).spread,4);
console.log('Passed systematic share, common raw/corrected support, ties, skew, both ensemble contrasts and shared-failure flags');
