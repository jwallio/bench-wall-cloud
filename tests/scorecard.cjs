// Exercise the actual client against the frozen build, without a server or network.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const root = process.argv[2] || '.cache/offset/data';
const code = ['dashboard','app'].map(f=>fs.readFileSync('site/'+f+'.js','utf8')).join('\n');
const dom = new Map();
const element = id => {
  if (!dom.has(id)) dom.set(id, {style:{}, querySelector:()=>({replaceChildren(){}}), clientWidth:0,
    addEventListener(){},getBoundingClientRect:()=>({left:0,top:0,width:500,height:254})});
  return dom.get(id);
};
const context = {
  BenchData:require("../site/bench-data.js"), Response, DecompressionStream, assert, console,Verify:require('../site/verification.js'),
  fetch: async url => new Response(fs.readFileSync(root+'/'+url.replace(/^data\//,''))),
  URLSearchParams,location:{search:'',hash:''},innerWidth:1200,innerHeight:900,
  document:{addEventListener(){},getElementById:id=>element("#"+id),querySelector:element,createElement:element,body:{appendChild(){}}},
  ResizeObserver:class{observe(){}},
};
const checks = `
(async () => {
 META = await (await fetch('data/meta.json')).json();
 STATES = await (await fetch('data/states.json')).json();
 VM=META.vm; W=META.windows; L=META.leads;
 assert.throws(()=>configureModels({...META,schema:2}),/version 5/);
 assert.equal(S.m,'MAE');assert.equal(S.units,'us');
 S.m='RMSE';S.units='si';configureModels(META);
 assert.equal(Object.keys(META.registry).filter(n=>n.includes('WeatherNext 3')).length,4);
 assert(!MS.some(m=>m.ens||m.id.includes('WeatherNext 3')));
 for(const st of META.stations) STI[st.id]=st;
 const g='NOAA GFS', p='Persistence';
 await loadSupport('US');
 R=REG.us; await prepare(scope());
 assert.equal(rankable(scope(), 'ECCC HRDPS', 1),false);
 assert.equal(rankable(scope(), g, 1),true);
 assert.equal(domain(scope(),g,1),'CONUS');
 assert(domain(scope(),g,5).includes('AK'));
 assert.equal(coverage(scope(),g,1).n,2397);
 assert.equal(fixed.n,2211);
 assert(!fixed.rows['ECCC HRDPS']);
 assert.equal(Verify.horizon(fixed.rows[g],fixed.rows.Climatology).d,4);
 assert.equal(fmt(1.234),'1.23');
 assert(!models(scope()).some(m=>m.id.includes('WeatherNext 3')));
 const us=paired(scope(),g,p,1), rev=paired(scope(),p,g,1);
 assert.equal(us.value,rev.reference);
 assert.equal(us.reference,rev.value);
 assert.equal(us.n,rev.n);
 assert(us.n>2000 && us.w+rev.w<=us.n);
 renderScores(); renderHead();
 assert(!$('#sc').innerHTML.includes('NaN'));
 assert($('#sc').innerHTML.includes('samples'));
 assert(!$('#sc').innerHTML.includes('<small>n='));
 assert($('#scnote').textContent.includes('2,211 stations'));
 assert($('#sclegend').textContent.includes('consistent advantage'));
 assert($('#finding').textContent.includes('Consistent advantage across 48 states'));
 assert($('#board').innerHTML.includes('ECMWF AIFS'));
 assert($('#plotMeta').textContent.includes('2,289 airports'));
 let picked=null;
 Dashboard.wire({setLead:i=>{picked=i}});
 const chart=$('#trend'),hoverTip=$('#trendTip');
 assert.equal(chart.innerHTML.match(/data-day=/g).length,L.length);
 const hit=i=>({pointerType:'mouse',target:{dataset:{day:String(i)}}});
 chart.onpointerover(hit(1));
 assert(hoverTip.innerHTML.includes('HRRR')&&hoverTip.innerHTML.includes('°C'));
 chart.onpointerover(hit(5));
 assert(hoverTip.innerHTML.includes('Day 5')&&hoverTip.innerHTML.includes('GFS'));
 assert(!hoverTip.innerHTML.includes('HRRR')&&!hoverTip.innerHTML.includes('Persistence'));
 assert.equal(picked,null);
 assert.equal(S.lead,1);
 chart.onclick(hit(5));assert.equal(picked,5);
 chart.onpointerleave();assert(hoverTip.hidden);
 chart.onpointerover({...hit(9),pointerType:'touch'});assert(hoverTip.hidden);
 chart.onclick(hit(0));assert.equal(picked,0);
 const oldDigest=META.statistics_sha256;
 META.statistics_sha256='different';
 await assert.rejects(loadSupport('NC'),/Mismatched/);
 META.statistics_sha256=oldDigest;
 S.tier='station'; configureModels(META); await prepare(scope()); renderScores(); renderHead();
 assert.equal(MS.filter(m=>!m.base).length,2);
 assert(MS.filter(m=>!m.base).every(m=>m.kind==='Station-trained mean'));
 assert($('#subtitle').textContent.includes('United States'));
 assert($('#plotMeta').textContent.includes('2,289 airports'));
 S.tier='ensemble'; S.m='MAE'; configureModels(META); await prepare(scope()); renderHead();
 assert(S.plot.open);
 assert.equal(($('#board').innerHTML.match(/class="scoreRow"/g)||[]).length,8);
 for(const label of ['ECMWF AIFS ENS','ECMWF IFS ENS','GEFS'])assert($('#board').innerHTML.includes(label));
 assert($('#board').innerHTML.includes('Show top 6'));
 assert.equal(META.registry['ECMWF AIFS ENS'].label,'AIFS ENS');
 S.m='CRPS'; configureModels(META);
 assert(MS.some(m=>m.id.includes('WeatherNext 2')));
 assert(!MS.some(m=>m.id.includes('WeatherNext 3')));
 S.m='RMSE_bc'; configureModels(META);await prepare(scope());renderHead();
 assert(MS.every(m=>!m.base)); assert(!skillable());
 assert($('#tiernote').textContent.includes('scored window'));
 S.tier='raw'; S.m='RMSE'; S.ref=g; configureModels(META);
 S.region='nc'; R=REG.nc; NC=await loadStations('NC');
 await prepare(scope());assert(Number.isFinite(skillSeries(scope().obj,g)[1]));
 assert.equal(paired(scope(),g,'Climatology',1).n,73);
 S.m='RMSE_prior';configureModels(META);await prepare(scope());renderHead();
 assert(!MS.some(m=>m.base));assert(!skillable());
 assert.equal(coverage(scope(),g,1).n,73);
 assert.equal(fmt(series(scope().obj,g)[1]),'2.24');
 assert($('#tiernote').textContent.includes('90 prior days'));
 assert(!fixed.rows.Climatology);
 if(META.recent_windows){
   S.m='RMSE_recent';configureModels(META);await prepare(scope());renderHead();
   assert(!MS.some(m=>m.base));
   assert.equal(fmt(series(scope().obj,g)[1]),'2.24');
   S.w=7;await prepare(scope());renderHead();
   assert($('#tiernote').textContent.includes('23 prior days'));
   S.w=90;
 }
 S.m='RMSE_pool';configureModels(META);await prepare(scope());renderHead();
 assert($('#tiernote').textContent.includes('pooled across leads'));
 S.m='MAE';configureModels(META); S.w=7; S.lead=6;await prepare(scope());
 const nc=paired(scope(),g,p,6);
 assert.equal(nc.n,74);
 assert.equal(Math.round(nc.reference*1000),5344);
 assert.equal(paired(scope(),g,'ECMWF AIFS Single',6).n,77);
 S.ref=p; renderScores(); renderHead();
 assert(scorecardCSV().includes('GFS stations'));
 S.group='pied';await prepare(scope());
 assert(paired(scope(),g,p,6).n>0);
 assert(Number.isFinite(skillSeries(scope().obj,g)[6]));
 S.station='RDU';await prepare(scope());renderHead();assert($('#title').textContent.includes('too close to call'));
 assert(Number.isFinite(skillSeries(scope().obj,g)[6]));
 renderScores(); renderHead();
 S.station=null; S.group='all'; S.v='precipitation_surface'; S.m='ETS'; S.lead=5;await prepare(scope());
 assert.equal(paired(scope(),g,p,5).n,70);
 assert.equal(difference(.25,0),-.25);
 assert.equal(modelLabel(MSI['Climatology']),'Chance reference');
 S.scmode='win'; renderScores();
 assert(!$('#sc').innerHTML.includes('NaN'));
 assert($('#scnote').textContent.includes('0 by definition'));
 assert($('#sclegend').innerHTML.includes('linear-gradient'));
 assert($('#sclegend').innerHTML.includes('50%'));
 assert(!$('#sc').innerHTML.includes('<small>n='));
 assert($('#sc').innerHTML.includes('stations · '));
 assert($('#sc').innerHTML.includes('reference'));
 const shades=[0,25,45,49,50,51,55,75,100].map(w=>winShade(w,100)[0]);
 assert.equal(new Set(shades).size,shades.length);
 assert.deepEqual(winShade(1,2),winShade(50,100));
 for(const [pct,rgb] of WIN_STOPS)assert.equal(winShade(pct,100)[0],'rgb('+rgb+')');
 // Both entry pages must be able to restore the same query, including
 // hidden models (ranking) and muted series (chart only) independently.
 location.search='?d=nc&tier=raw&v=t&m=MAE&w=30&l=3&u=si&g=pied&st=RDU&tab=scorecard&line=rel&cells=win&caseMode=diff&sort=name&desc=1&expand=1&persist=1';
 const params=new URLSearchParams(location.search);
 params.set('mm','ECMWF AIFS Single');params.set('ref','ECMWF AIFS Single');
 params.append('hide','NOAA HRRR');params.append('hide','Persistence');params.append('mute',g);
 location.search='?'+params;
 readURL();configureModels(META);S.station=S._st;
 assert(S.plot.open);
 params.delete('expand'); // Legacy expand=1 is now the default.
 assert.deepEqual([...viewParams()].sort(),[...params].sort());
 location.search='?'+params;readURL();assert(S.plot.open);
 location.search+='&expand=0';readURL();assert(!S.plot.open);
 assert.equal(viewParams().get('expand'),'0');
 assert(S.shown.has(g)&&S.plot.hidden.has(g));
 assert(!S.shown.has('NOAA HRRR')&&!S.shown.has('Persistence'));
 assert.equal(S.tab,'scorecard');
 console.log('Passed: shared selection URL, US, state, terrain, station, coverage, paired scorecard, skill, CSV and win rates');
})()
}`;
vm.runInNewContext(code.slice(0,code.indexOf('let raf=0;'))+checks, context)
  .catch(error=>{console.error(error);process.exitCode=1});
