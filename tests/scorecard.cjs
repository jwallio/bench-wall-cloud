// Exercise the actual client against the frozen build, without a server or network.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const root = process.argv[2] || '.cache/verified';
const code = fs.readFileSync('site/app.js', 'utf8');
const dom = new Map();
const element = id => {
  if (!dom.has(id)) dom.set(id, {style:{}, querySelector:()=>({}), clientWidth:0});
  return dom.get(id);
};
const context = {
  Response, DecompressionStream, assert, console,
  fetch: async url => new Response(fs.readFileSync(root+'/'+url.replace(/^data\//,''))),
  document:{querySelector:element,createElement:element,body:{appendChild(){}}},
  ResizeObserver:class{observe(){}},
};
const checks = `
(async () => {
 META = await (await fetch('data/meta.json')).json();
 STATES = await (await fetch('data/states.json')).json();
 VM=META.vm; W=META.windows; L=META.leads;
 configureModels(META);
 assert.equal(Object.keys(META.registry).filter(n=>n.includes('WeatherNext 3')).length,4);
 assert(!MS.some(m=>m.id.includes('WeatherNext 3')));
 for(const st of META.stations) STI[st.id]=st;
 const g='NOAA GFS', p='Persistence';
 await loadSupport('US');
 R=REG.us;
 assert.equal(rankable(scope(), 'ECCC HRDPS', 1),false);
 assert.equal(rankable(scope(), g, 1),true);
 assert(!models(scope()).some(m=>m.id.includes('WeatherNext 3')));
 const us=paired(scope(),g,p,1), rev=paired(scope(),p,g,1);
 assert.equal(us.value,rev.reference);
 assert.equal(us.reference,rev.value);
 assert.equal(us.n,rev.n);
 assert(us.n>2000 && us.w+rev.w<=us.n);
 renderScores(); renderHead();
 assert(!$('#sc').innerHTML.includes('NaN'));
 S.region='nc'; R=REG.nc; NC=await loadStations('NC');
 assert.equal(Math.round(skillSeries(scope().obj,g)[1]*100),7387);
 assert.equal(paired(scope(),g,'Climatology',1).n,73);
 S.m='MAE'; S.w=7; S.lead=6;
 const nc=paired(scope(),g,p,6);
 assert.equal(nc.n,74);
 assert.equal(Math.round(nc.reference*1000),5344);
 assert.equal(paired(scope(),g,'ECMWF AIFS Single',6).n,77);
 S.ref=p; renderScores(); renderHead();
 assert(scorecardCSV().includes('GFS stations'));
 S.group='pied';
 assert(paired(scope(),g,p,6).n>0);
 assert(Number.isFinite(skillSeries(scope().obj,g)[6]));
 S.station='RDU';
 assert(Number.isFinite(skillSeries(scope().obj,g)[6]));
 renderScores(); renderHead();
 S.station=null; S.group='all'; S.v='precipitation_surface'; S.m='ETS'; S.lead=5;
 assert.equal(paired(scope(),g,p,5).n,70);
 S.scmode='win'; renderScores();
 assert(!$('#sc').innerHTML.includes('NaN'));
 console.log('Passed: US, state, terrain, station, coverage, paired scorecard, skill, CSV and win rates');
})()
}`;
vm.runInNewContext(code.slice(0,code.indexOf('let raf=0;'))+checks, context)
  .catch(error=>{console.error(error);process.exitCode=1});
