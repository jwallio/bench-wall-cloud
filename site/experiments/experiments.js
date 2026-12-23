'use strict';
const $=id=>document.getElementById(id);
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=x=>x.toLocaleString('en-US');
const fmt=x=>Number.isFinite(x)?x.toFixed(2):'—';
const signed=x=>Math.abs(x)<.005?'0.00':(x>0?'+':'')+fmt(x);
const opts=(choices,value)=>choices.map(([id,label])=>`<option value="${esc(id)}"${String(id)===String(value)?' selected':''}>${esc(label)}</option>`).join('');
const q=new URLSearchParams(location.search);
let mode=['offset','difficulty','pair','ensemble'].includes(q.get('mode'))?q.get('mode'):'offset';
let meta,geo,lookup,features,selection,token=0;
const cache=new Map();
async function fetchData(path){
 const res=await fetch('../'+path);
 if(!res.ok)throw Error(path);
 return path.endsWith('.bin')?new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).json():res.json();
}
function cached(path){
 if(!cache.has(path)){
   if(cache.size>=9)cache.delete(cache.keys().next().value);
   cache.set(path,fetchData(path).catch(e=>{cache.delete(path);throw e}));
 }
 return cache.get(path);
}
function configure(choice){
 const hard=mode==='difficulty',offset=mode==='offset',ens=mode==='ensemble';
 document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===mode));
 $('fitLabel').hidden=!offset;
 $('fieldLabel').hidden=offset;
 if(offset)$('field').value='temp';
 if(ens&&$('field').value!=='rain')$('field').value=$('contrast').value==='rmse'?'temp':'mae';
 $('field').options[0].disabled=false;
 $('choiceTitle').textContent=hard?'Ranking class':offset?'Forecast':'Comparison';
 const list=offset?meta.order.filter(id=>meta.registry[id].enabled&&!meta.registry[id].reference)
   .map(id=>[id,Verify.displayName(meta.registry[id].label)+' · '+meta.registry[id].category]):
   hard?[['raw','Raw single runs'],['ensemble','Ensembles'],['station','Station-trained']]:
   (ens?Analysis.siblings:Analysis.pairs).map(([a,b],k)=>[k,Verify.displayName(a)+' vs '+Verify.displayName(b)]);
 $('choice').innerHTML=opts(list,choice??(offset?'NOAA GFS':list[0][0]));
 $('filter').hidden=!hard;
 $('searchbox').hidden=!hard;
 $('search').value='';
}
async function update(){
 const fit=$('fit').value;
 const earlier=mode==='offset'&&fit!=='RMSE_bc';
 for(const o of $('window').options)o.disabled=earlier&&o.value==='180';
 if(earlier&&$('window').value==='180')$('window').value='90';
 const revision=++token,area=$('area').value,days=+$('window').value,field=$('field').value,choice=$('choice').value;
 const day=+$('day').value,variable=field==='rain'?'precipitation_surface':'temperature_2m';
 const us=$('unit').value==='us',rain=field==='rain';
 const metric=field==='temp'?'RMSE':'MAE',unit=rain?(us?'in/day':'mm/day'):(us?'°F':'°C');
 const factor=us?(rain?1/25.4:1.8):1;
 const rmseOption=$('contrast').querySelector('[value=rmse]');
 rmseOption.disabled=rain;
 if(rain&&$('contrast').value==='rmse')$('contrast').value='point';
 const indices=meta.stations.flatMap((s,i)=>area==='US'||s.state===area?[i]:[]);
 const support=cached('data/support/'+area+'.bin');
 async function read(m){
   const idx=meta.vm.findIndex(([v,name])=>v===variable&&name===m);
   const start=(idx*meta.windows.length+meta.windows.indexOf(days))*meta.leads.length;
   const [file,stats]=await Promise.all([cached('data/lead/'+start+'.bin'),support]);
   if(stats.schema!==meta.schema||stats.digest!==meta.statistics_sha256||stats.order.join()!==meta.order.join()||!stats.minimum)
     throw Error('Mismatched support');
   const ds=Verify.data(Verify.check(file,meta,start),meta,stats,indices,area==='US');
   // Keep original ticks for tests and matching. The divisor controls display units.
   return {...ds,scale:ds.scale/factor};
 }
 $('answer').textContent='';$('question').textContent='Matching station records…';$('status').hidden=false;$('status').textContent='Matching station records…';$('results').hidden=true;
 try{
   const metrics=mode==='offset'?['RMSE','Bias',fit]:mode==='ensemble'?(rain?['CRPS','MAE']:['CRPS','MAE','RMSE']):[metric];
   const [a,b,c]=await Promise.all(metrics.map(read));
   if(revision!==token)return;
   const hard=mode==='difficulty',offset=mode==='offset',ens=mode==='ensemble';
   const pair=(ens?Analysis.siblings:Analysis.pairs)[choice];
   const contrast=$('contrast').value;
   const both=ens?Analysis.ensemble(a,b,lookup[pair[0]],lookup[pair[1]]):null;
   if(ens&&c)both.rmse=Analysis.comparison(c,c,lookup[pair[0]],lookup[pair[1]]);
   const result=ens?both[contrast]:hard?Analysis.diagnostics(a,day,choice):offset?Analysis.offsets(a,b,c,choice):
     Analysis.comparison(a,b||a,lookup[pair[0]],lookup[pair[1]]);
   if(!hard&&!offset&&result.n){
     const left=lookup[pair[0]],right=lookup[pair[1]];
     // Paired experiment gaps are the mean of station differences.
     const matched=ens&&contrast==='rmse'?{...c,rms:false}:ens?{...a,rows:{[left]:(contrast==='point'?b:a).rows[left],[right]:b.rows[right]}}:{...a,rms:false};
     const fixedIds=result.byDay[result.days[0]].points.map(p=>p.i);
     for(const lead of result.days){
       result.byDay[lead].test=Verify.paired(matched,left,right,lead,fixedIds);
     }
   }
   const valid=hard?meta.leads:result.days;
   const d=valid.includes(day)?day:valid[valid.length-1]??day;
   $('day').value=d;
   for(const o of $('day').options)o.disabled=valid.length>0&&!valid.includes(+o.value);
   history.replaceState(null,'','?'+new URLSearchParams({mode,area,days,day:d,u:$('unit').value,field,choice,contrast,fit,omit:+$('omit').checked}));
   $('stamp').textContent=area+' · '+days+' days through '+meta.period_end+' · Day '+d+' · '+(hard?'Single lead':'Fixed stations across shared leads')+' · '+unit+(rain?' · six-hour mean rate per day':'');
   if(!hard&&!result.n){
     $('question').textContent='No comparable forecasts for this selection';
     $('status').textContent=earlier?'Insufficient earlier bias data or no matched stations. Try a shorter window or a different forecast.':'No shared station records for these products and scores. Try another comparison, field or region.';
     return;
   }
   selection={factor,area,earlier,days,fit,result,d,unit,choice,metric,pair,offset,hard,ens,both,contrast};
   $('status').hidden=true;$('results').hidden=false;
   render();
 }catch(error){
   if(revision!==token)return;
   console.error(error);$('question').textContent='Scores unavailable';$('results').hidden=true;$('status').hidden=false;
   $('status').textContent='The analysis files could not be verified. Reload to retry.';
 }
}
function summary(cells){
 $('summary').innerHTML=cells.map(([label,v,title])=>`<span title="${esc(title||'')}">${esc(label)}<b>${esc(v)}</b></span>`).join('');
}
function table(titles,rows){
 return '<table><thead><tr>'+titles.map(t=>'<th>'+esc(t)+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table>';
}
function render(){
 const {result:r,d,unit,choice,metric,pair,hard,offset,ens}=selection;
 $('contrasts').hidden=!ens;
 $('skew').hidden=offset||hard;
 if(hard)return renderDifficulty();
 const rmse=ens&&selection.contrast==='rmse';
 const measure=rmse?' RMSE':selection.contrast==='point'?' mean MAE':' CRPS';
 const row=r.byDay[d],name=Verify.displayName(meta.registry[choice]?.label);
 const [left,right]=offset?['Raw RMSE','Corrected RMSE']:pair.map(Verify.displayName);
 const samples=num(row.nl)+' and '+num(row.nr)+' samples';
 const value=x=>offset?fmt(x.value)+'%':signed(x.value);
 $('question').textContent=offset?'Does an offset improve '+name+'?':ens?'Does '+left+' improve on '+right+'?':'Which had lower error, '+left+' or '+right+'?';
 $('answer').textContent=offset?name+' RMSE '+(row.improvement>0?'fell by ':row.improvement<0?'rose by ':'was unchanged at ')+
    (row.improvement?fmt(Math.abs(row.improvement))+'% with the '+(selection.earlier?'earlier':'retrospective')+' offset.':fmt(row.left)+' '+unit+'.'):
    (Math.round(row.value*1e9)===0?'Both had the same average score.':(row.value<0?left:right)+' scored '+fmt(Math.abs(row.value))+' '+unit+
    ' lower on average across matched airports.')+(row.split?' Most airports favoured the other forecast.':'')+
    (ens&&selection.contrast==='probability'?' Only the ensemble gets credit for its range of outcomes.':'');
 $('sampleNote').textContent=num(r.n)+' matched airports · '+samples+'.';
 $('explain').textContent=offset?'Systematic share describes historical error. '+(selection.earlier?
     'The correction uses the '+((selection.fit==='RMSE_recent'?meta.recent_windows[selection.days]:180)-selection.days)+' days before this window, '+(selection.fit==='RMSE_pool'?'pooling samples across supported leads.':'fitting each lead separately.'):
     'Dynamical’s retrospective correction pools 180 days across leads and can include scored observations.'):
   ens?'Compare both point forecasts by MAE or mean station RMSE. The value of probabilistic information compares ensemble CRPS with the single run’s MAE. This favors the ensemble by construction because only it can express uncertainty. A fairer comparison would also fit a probability distribution to the single run.':
   pair[2]+'. '+metric+' difference is the first forecast minus the second. Negative values favor '+left+'.';
 summary([[offset?'Systematic share':'Difference · '+unit,value(row),samples],
   [left+(ens?measure:''),fmt(row.left)+' '+unit,num(row.nl)+' samples'],
   [right+(ens?(rmse?' RMSE':' MAE'):''),fmt(row.right)+' '+unit,num(row.nr)+' samples'],
   [offset?'RMSE reduction':left+' win rate',offset?signed(row.improvement)+'%':fmt(100*row.w/r.n)+'%',samples]]);
 $('plotTitle').textContent=offset?'Systematic share by lead':'Difference by lead · '+unit;
 $('plotNote').textContent=offset?'A larger share means a larger steady component during this window. Select a lead to see the map.':
   'Blue favors '+left+'. Orange favors '+right+'. Select a lead to inspect stations.';
 const max=offset?100:Math.max(.001,...r.days.map(k=>Math.abs(r.byDay[k].value)));
 $('plot').innerHTML=r.days.map(k=>{
   const t=r.byDay[k],v=t.value,size=Math.abs(v)/max*(offset?100:50);
   return `<button class="bar" data-day="${k}" aria-pressed="${d===k}" title="n=${r.n} · ${num(t.nl)} and ${num(t.nr)} samples"><span>Day ${k}</span><span class="track${offset?'':' split'}"><i style="left:${offset?0:v<0?50-size:50}%;width:${size}%;background:var(--${v>0&&!offset?'warm':'accent'})"></i></span><strong>${value(t)}</strong></button>`;
 }).join('');
 if(ens){
   $('both').innerHTML=table(['Comparison',left,right,'Difference','First wins'],
     [['point','Mean MAE vs single MAE'],['probability','Probabilistic value · CRPS vs MAE']].filter(([key])=>selection.both[key].byDay[d]).map(([key,label])=>{
       const z=selection.both[key].byDay[d];
       return `<tr class="${selection.contrast===key?'active':''}" title="${num(z.nl)} / ${num(z.nr)} samples"><td>${label}</td><td>${fmt(z.left)}</td><td>${fmt(z.right)}</td><td>${signed(z.value)}</td><td>${fmt(100*z.w/z.n)}%</td></tr>`;
     }));
 }
 if(!offset){
   $('skew').classList.toggle('alert',row.split);
   $('skew').textContent=(row.split?'The mean favors '+(row.value<0?left:right)+', while the station majority favors '+(row.value<0?right:left)+'. ':'')+
     'Median difference '+signed(row.median)+' '+unit+'. '+left+' wins at '+num(row.w)+' stations'+
     (row.w?' by '+fmt(row.avgWin)+' '+unit+' on average':'')+' and loses at '+num(row.lost)+
     (row.lost?' by '+fmt(row.avgLoss)+' '+unit+' on average':'')+'. '+num(row.ties)+(row.ties===1?' tie.':' ties.');
 }
 $('effect').textContent=
   offset?(row.improvement<0?'The adjustment increased RMSE. Negative reductions show deterioration.':'A negative reduction means the adjustment increased RMSE.'):
   'Ties stay in the win-rate denominator.';
 if(row.test){
   const p=row.test;
   $('effect').textContent+=' '+(p.direction===0?'Too close to call':(p.direction<0?left:right)+' has a consistent advantage')+
     (p.units?' across '+p.units+(selection.area==='US'?' states.':' climate divisions.'):' with incomplete geographic coverage.');
 }
 $('mapTitle').textContent=(offset?'Systematic share':'Station difference · '+unit)+' · Day '+d;
 drawMap(row.points);
 $('detailTitle').textContent='Shared lead days · '+num(r.n)+' stations';
 $('detail').innerHTML=table(['Day',left+(ens?measure:''),right+(ens?(rmse?' RMSE':' MAE'):''),offset?'Share':'Difference',offset?'RMSE reduction':'Win rate','Samples A / B'],
   r.days.map(k=>{const t=r.byDay[k];return `<tr class="${d===k?'active':''}"><td>${k}</td><td>${fmt(t.left)}</td><td>${fmt(t.right)}</td><td>${value(t)}${t.split?'<small>Mean and majority differ</small>':''}</td><td>${offset?signed(t.improvement):fmt(100*t.w/t.n)}%</td><td>${num(t.nl)} / ${num(t.nr)}</td></tr>`}));
 $('caveat').textContent=offset?'Raw and corrected RMSE use the same stations across all plotted leads, weighting each station’s MSE equally. Historical systematic share is not a guaranteed gain. '+(selection.earlier?'Each lead needs at least 50% of expected earlier samples. The split uses valid dates. Some early forecasts may have been issued before training ended. MAE cannot be corrected from these summaries.':'Scored observations may enter the retrospective fit.'):
   'Paired stations can have different forecast cycles and valid times. These are descriptive comparisons. Product changes can also involve resolution, training data or initialization.';
}

const locationText=s=>(s.elev==null?'Elevation unknown':num(s.elev)+' m')+' · '+(s.coast_tenths_km==null?'Coast distance unknown':fmt(s.coast_tenths_km/10)+' km to coast');
function renderDifficulty(){
 const {result:r,d,unit,metric}=selection;
 $('question').textContent='Where do forecasts struggle together?';
 $('explain').textContent='Each station’s '+metric+' is divided by each model’s regional median. The median of these ratios measures shared difficulty. A flag requires every eligible single-run and ensemble product to reach at least 1.50× its own median.';
 $('answer').textContent=r.points.length?num(r.flags.size)+' airports showed unusually large errors across all eligible models. These locations warrant investigation.':'Too few common observations to assess shared difficulty.';
 $('sampleNote').textContent=num(r.points.length)+' airports evaluated across '+r.consensus.length+' forecasts.';
 $('summary').innerHTML='';
 $('mapTitle').textContent='Relative difficulty · Day '+d;
 drawMap(r.points);
 $('plotTitle').textContent='Regional ranking · '+metric+' · '+unit;
 $('plotNote').textContent='Rank changes use the same eligible forecasts. Only flagged stations are removed from their shared set.';
 const omit=$('omit').checked,list=omit?r.after:r.before;
 $('plot').innerHTML=list.length?'<div class="scroll">'+table(['Forecast','Rank','Score','Change in rank'],
    list.map(x=>{
      const old=r.before.find(o=>o.id===x.id),delta=old.rank-x.rank;
      return `<tr><td>${esc(Verify.displayName(meta.registry[x.id].label))}</td><td>${x.rank}</td><td title="${num(x.samples)} samples">${fmt(x.value)}<small>n=${num(x.n)}</small></td><td>${!omit?'—':delta>0?'↑ '+delta:delta<0?'↓ '+(-delta):'Same'}</td></tr>`;
    }))+'</div>':'No eligible forecasts with a common station set.';
 $('effect').textContent='With all stations n='+num(r.before[0]?.n||0)+'. Excluding flags n='+num(r.after[0]?.n||0)+'. '+(r.after.length?r.after.filter(x=>x.rank!==r.before.find(y=>y.id===x.id).rank).length+' forecasts change rank.':'');
 $('detailTitle').textContent='Station diagnostics · '+metric+' · '+unit;
 $('caveat').textContent='Flags are candidates for investigation. A shared failure can reflect unusual weather, observation quality or differences between the site and the grid. The diagnostic cannot identify the cause. Spread is the range of station errors across models. At least three eligible products with positive medians are required.';
 renderStations();
}
function renderStations(){
 const {points,consensus}=selection.result,term=$('search').value.trim().toUpperCase();
 const shown=points.filter(p=>{
   const s=meta.stations[p.i];return (s.name+' '+s.id).toUpperCase().includes(term);
 });
 $('detail').innerHTML=shown.length?table(['Station','Difficulty','Spread','Elevation','Coast',...consensus.map(id=>Verify.displayName(meta.registry[id].label))],
   shown.map(p=>{
     const s=meta.stations[p.i];
     return `<tr class="${p.flagged?'active':''}" title="${num(p.samples)} samples across products · n=1"><td>${esc(s.id)}${p.flagged?' · flagged':''}<small>${esc(s.name)}</small></td><td>${fmt(p.value)}×</td><td>${fmt(p.spread)}</td><td>${s.elev==null?'—':s.elev+' m'}</td><td>${s.coast_tenths_km==null?'—':fmt(s.coast_tenths_km/10)+' km'}</td>${p.errors.map(x=>'<td>'+fmt(x)+'</td>').join('')}</tr>`;
   })):'No stations match the search and coverage criteria.';
}
function drawMap(points){
 const {area,hard,offset,unit}=selection;
 const us=area==='US',shape=us?features:features.features.find(f=>f.properties.name===stateName(area));
 if(!shape||!points.length){
   $('map').textContent='No shared stations to map.';$('key').textContent='';$('point').textContent='';return;
 }
 const projection=us?d3.geoAlbersUsa():d3.geoMercator();
 if(!us)projection.rotate([-d3.geoCentroid(shape)[0],0]);
 projection.fitExtent([[12,12],[688,418]],shape);
 const path=d3.geoPath(projection);
 const colors=hard?['#5394c5','#abbfc7','#d89938','#c05928','#9c2346']:
    offset?['#bbd7ee','#70abd5','#3883bd','#155699','#172d58']:['#155699','#508bb9','#a6b4c4','#d99250','#b4451d'];
 const threshold=.5*selection.factor;
 const breaks=hard?[1,1.25,1.5]:offset?[5,10,25,50]:[-threshold,0,threshold];
 const labels=hard?['<1×','1–1.25×','1.25–1.5×','≥1.5×','Flagged']:offset?['<5%','5–10%','10–25%','25–50%','≥50%']:['≤−'+fmt(threshold),'Below 0','Tie','Above 0','≥'+fmt(threshold)];
 const color=p=>hard&&p.flagged?4:hard||offset?breaks.filter(x=>p.value>=x).length:
    p.value<=-threshold?0:p.value<0?1:p.value===0?2:p.value<threshold?3:4;
 const sorted=hard?[...points].reverse():points;
 const dots=sorted.map((p,k)=>{
   const s=meta.stations[p.i],pos=projection([s.lon,s.lat]);
   if(!pos)return '';
   return `<circle data-k="${k}" cx="${pos[0].toFixed(1)}" cy="${pos[1].toFixed(1)}" r="${(us?3:7)+(p.flagged?2:0)}" fill="${colors[color(p)]}"/>`;
 });
 $('map').innerHTML=`<svg viewBox="0 0 700 430" role="img" aria-label="${esc($('mapTitle').textContent)}"><path d="${path(shape)}" stroke="var(--line)" fill="var(--field)"/>${dots.join('')}</svg>`;
 $('key').innerHTML=labels.map((text,i)=>`<span><i style="background:${colors[i]}"></i>${text}</span>`).join('');
 const inspect=e=>{
   if(!e?.dataset.k)return;
   const p=sorted[+e.dataset.k],s=meta.stations[p.i];
   $('map').querySelector('.on')?.classList.remove('on');e.classList.add('on');
   const desc=hard?fmt(p.value)+'× · spread '+fmt(p.spread)+' '+unit+(p.flagged?' · flagged':''):
     (offset?fmt(p.value)+'% · bias '+signed(p.bias)+' '+unit:signed(p.value)+' '+unit)+' · '+fmt(p.left)+' vs '+fmt(p.right);
   $('point').textContent=s.id+' · '+s.name+' · '+locationText(s)+' · '+desc+' · n=1 · '+num(p.samples)+(p.other?' / '+num(p.other):'')+' samples';
 };
 $('map').onpointerover=e=>inspect(e.target);$('map').onclick=e=>inspect(e.target);
 inspect($('map').querySelector(hard?'circle:last-child':'circle'));
}
const states='AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' ');
const fips='01 02 04 05 06 08 09 10 11 12 13 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 44 45 46 47 48 49 50 51 53 54 55 56'.split(' ');
function stateName(code){return features.features.find(f=>f.id===fips[states.indexOf(code)])?.properties.name}
async function start(){
 [meta,geo]=await Promise.all([fetchData('data/meta.json'),fetchData('geo/us-counties-10m.json')]);
 if(meta.schema!==5||meta.lead_version!==2||meta.rmse_aggregation!=='equal_station_mse'||meta.prior_coverage_percent!==50)throw Error('Incompatible data');
 lookup=Object.fromEntries(meta.order.map(id=>[meta.registry[id].label,id]));
 features=topojson.feature(geo,geo.objects.states);
 features.features=features.features.filter(f=>fips.includes(f.id));
 const areas=new Set(meta.stations.map(s=>s.state));
 $('area').innerHTML=opts([['US','United States'],...states.filter(s=>areas.has(s)).map(s=>[s,stateName(s)])],q.get('area')||'US');
 $('window').innerHTML=opts(meta.windows.map(w=>[w,w+' days']),q.get('days')||90);
 $('day').innerHTML=opts(meta.leads.map(d=>[d,'Day '+d]),q.get('day')||1);
 if(['temp','mae','rain'].includes(q.get('field')))$('field').value=q.get('field');
 $('omit').checked=q.get('omit')==='1';
 if(['probability','rmse'].includes(q.get('contrast')))$('contrast').value=q.get('contrast');
 let preference;try{preference=localStorage.getItem('bench-units')}catch{}
 $('unit').value=(q.get('u')||preference)==='si'?'si':'us';
 $('unit').onchange=()=>{try{localStorage.setItem('bench-units',$('unit').value)}catch{}};
 if(!meta.recent_windows)$('fit').querySelector('[value="RMSE_recent"]').remove();
 if([...$('fit').options].some(o=>o.value===q.get('fit')))$('fit').value=q.get('fit');
 configure(q.get('choice'));
 document.querySelector('nav[aria-label="Analysis"]').onclick=e=>{if(e.target.dataset.mode){mode=e.target.dataset.mode;configure();update()}};
 $('controls').onchange=e=>{
   if(mode==='ensemble'&&e.target===$('field'))$('contrast').value=$('field').value==='temp'?'rmse':'point';
   update();
 };
 $('contrast').onchange=()=>{
   if($('field').value!=='rain')$('field').value=$('contrast').value==='rmse'?'temp':'mae';
   update();
 };
 $('omit').onchange=()=>{const url=new URL(location.href);url.searchParams.set('omit',+$('omit').checked);history.replaceState(null,'',url);renderDifficulty()};$('search').oninput=renderStations;
 $('plot').onclick=e=>{const b=e.target.closest('button');if(b){$('day').value=b.dataset.day;update()}};
 await update();
}
start().catch(error=>{console.error(error);$('status').textContent='Failed to load the analysis. Reload to retry.'});
