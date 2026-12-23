'use strict';
const Dashboard=(()=>{
 const $=id=>document.getElementById(id),B=BenchData;
 const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const num=x=>x.toLocaleString('en-US'),fixed=(x,d=2)=>Number.isFinite(x)?x.toFixed(d).replace(/^-0\.00$/,'0.00'):'—';
 const tierLabel={raw:'Single run',ensemble:'Ensemble mean',station:'Station-trained'};
 const color=id=>id==='Climatology'?'var(--wc-secondary)':id==='Persistence'?'var(--wc-primary)':`var(--series${palette[id]})`;
 const dash=id=>id==='Climatology'?'8 4':id==='Persistence'?'1 4':({raw:'',ensemble:'7 5',station:'2 4'})[registry[id].tier];
 const name=id=>id==='Climatology'?(chance()?'Chance reference':'Seasonal normal'):id==='Persistence'?'Persistence':Verify.displayName(registry[id].label);
 const chance=()=>['ETS','HSS'].includes(state.m);
 const sample=x=>num(x.n)+' airports · '+num(x.samples)+' samples';
 const temp='temperature_2m',rain='precipitation_surface';
 let state,registry,palette={},data,set,ranked,scope,metric;
 const factor=(v,m)=>state.units!=='us'||['ETS','HSS','FrequencyBias','FSS'].includes(m)?1:v===temp?1.8:1/25.4;
 const unit=(v,m)=>['ETS','HSS','FrequencyBias','FSS'].includes(m)?'':v===temp?(state.units==='us'?'°F':'°C'):(state.units==='us'?'in/day':'mm/day');
 const fmt=(x,v=state.v,m=state.m)=>fixed(x*factor(v,m),['ETS','HSS','FSS'].includes(m)?3:2);
 const score=(x,v=state.v,m=state.m)=>fmt(x,v,m)+(unit(v,m)?' '+unit(v,m):'');
 const title=(m,v=state.v)=>({MAE:v===temp?'Typical miss':'Rain amount error',RMSE:'Big-miss error',Bias:'Average bias',CRPS:'Probability score',ETS:'Rain timing skill',FrequencyBias:'Rain frequency bias',RMSE_recent:'Locally corrected RMSE'})[m]||state.metrics[m].l;
 const rule=m=>({lower:'lower is better',higher:'higher is better',target:'closest to '+state.metrics[m].r+' is best'})[state.metrics[m].b];
 const current=id=>set.rows[id]?.[state.lead];
 const selected=id=>state.shown.has(id)&&!registry[id].reference;
 function render(ctx){
   state=ctx;registry=ctx.meta.registry;scope=ctx.scope;metric=ctx.metrics[ctx.m];data=ctx.ds;
   const counts={raw:0,ensemble:0,station:0};
   for(const id of ctx.meta.order)if(!registry[id].reference)palette[id]=[1,5,4,3,7,8,2,6][counts[registry[id].tier]++%8];
   set=B.match(data,{footprint:ctx.footprint,reference:!chance()&&ctx.m!=='FrequencyBias'});
   ranked=B.ranking(data,set,ctx.lead,ctx.tier,ctx.shown);
   const {pair,clear}=B.verdict(data,set,ranked,ctx.lead);
   const [a,b]=ranked,ref=current('Climatology');
   const gap=b?Math.abs(a.value-b.value):0;
   const date=new Date(ctx.meta.period_end+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
   const outside=['AK','HI','PR'].filter(code=>set.indices.some(i=>ctx.meta.stations[i].state===code));
   const area=scope.kind!=='us'?scope.name:!set.n?'United States':outside.length?'United States including '+outside.join(', '):'United States (CONUS)';
   const field=ctx.v===temp?'2-m temperature':'Precipitation';
   const when=ctx.lead===0?'in the first 24 hours':ctx.lead===1?'one day ahead':ctx.lead+' days ahead';
   $('subtitle').textContent=[area,field,'last '+ctx.w+' days','verified through '+date].join(' · ');
   $('title').textContent=!a?'No matched forecasts for Day '+ctx.lead:
     !b?name(a.id)+' is the only ranked forecast '+when+'.':
     !clear?name(a.id)+' and '+name(b.id)+' are too close to call '+when+'.':
     name(a.id)+(ctx.m==='MAE'&&ctx.v===temp?' had the smallest average temperature error ':' ranked first for '+title(ctx.m).toLowerCase()+' ')+when+'.';
   $('finding').textContent=!a?'Try another class, window or lead day.':
     !b?'A comparison needs a second eligible forecast.':
     (metric.b==='target'?name(a.id)+' scores '+score(a.value)+' and '+name(b.id)+' scores '+score(b.value)+'.':
     fmt(a.value)===fmt(b.value)?'Both scores round to '+score(a.value)+'.':
     Number(fmt(gap))===0?name(a.id)+' scores '+score(a.value)+' and '+name(b.id)+' scores '+score(b.value)+'.':
     name(a.id)+' and '+name(b.id)+' differ by '+score(gap)+'.')+
     (clear?' Consistent advantage across '+pair.units+(data.national?' states.':' climate divisions.'):
      pair?.units>=5?' The regional comparison is inconclusive.':' Too few geographic areas to confirm a lead.');
   const notes=[];
   if(ctx.tier==='all')notes.push('Ensemble means smooth forecasts. Station-trained products learn from airport data. Use a single class for a like-for-like comparison.');
   if(ctx.v===rain&&metric.u)notes.push('Six-hour average rain rate, expressed per day.');
   if(ctx.m.endsWith('_bc'))notes.push('Retrospective correction can use observations from the scored window.');
   if(ctx.m.startsWith('RMSE_')&&!ctx.m.endsWith('_bc'))notes.push(((ctx.m==='RMSE_recent'?ctx.meta.recent_windows[ctx.w]:180)-ctx.w)+' prior days · '+(ctx.m==='RMSE_pool'?'pooled across leads':'separate offset per lead')+'.');
   if(ctx.v===rain&&['FSS','CRPS'].includes(ctx.m))notes.push('Specialist diagnostic under review. Interpret with caution.');
   $('tiernote').textContent=notes.join(' ');
   $('stat').hidden=!a;
   if(a){
     const gain=ref?.value>0&&ref.n===a.n&&metric.b==='lower'?100*(1-a.value/ref.value):null;
     $('stat').innerHTML=`<span>${esc(title(ctx.m))} · Day ${ctx.lead}</span><strong>${score(a.value)}</strong>
       <span>${gain===null?esc(name(a.id))+' · '+rule(ctx.m):
       `<b>${fixed(Math.abs(gain),1)}% ${gain>=0?'smaller':'larger'}</b> than guessing the seasonal normal (${score(ref.value)})`}</span>`;
   }
   board();plot();
   if(ctx.current&&$('highlights').nodeType){
     for(const id of ['highlights','scores','insights'])$(id).textContent='Matching airports…';
     more(ctx).catch(error=>{
       if(!ctx.current())return;
       console.error(error);
       for(const id of ['highlights','scores','insights'])$(id).textContent='Additional scores unavailable. Reload to retry.';
     });
   }
   $('aboutBoard').innerHTML=`Ranked forecasts share ${num(set.n)} airports across classes and leads. Explore also screens out unusually sparse samples. <a href="methodology/#matching">How the comparison works</a> · <a data-explore="scorecard" href="/explore/?tab=scorecard">Full scorecard →</a>`;
 }
 function bars(rows,ref,v,m,tags=false){
   const ratio=m==='FrequencyBias',centered=m==='Bias'||ratio;
   const transform=x=>ratio?Math.log2(Math.max(x,1e-6)):x;
   const nums=rows.map(r=>transform(r.value));
   const low=centered?-Math.max(.01,...nums.map(Math.abs)):Math.min(0,...nums);
   const high=centered?-low:Math.max(.01,...nums);
   const position=x=>100*(transform(x)-low)/(high-low);
   const start=position(ratio?1:0);
   return rows.map(r=>{
     const end=position(r.value),id=r.id,base=registry[id].reference;
     const tag=r.note??(tags?tierLabel[registry[id].tier]:registry[id].category);
     const typical=r.typical!=null?' · Mean |bias| '+score(r.typical,v,m):'';
     const tick=ref&&ref.n===r.n&&ref.value>=0&&!centered?`<em style="left:${position(ref.value)}%"></em>`:'';
     return `<div class="scoreRow${base?' reference':''}" title="${sample(r)}">
       <span class="badge${r.rank===1?' first':''}">${r.rank??(base?'ref':'–')}</span>
       <div class="model">${esc(name(id))}<small>${esc(tag+typical)}</small>
       <span class="trackLine" aria-hidden="true"><i style="left:${Math.min(start,end)}%;width:${Math.abs(end-start)}%;${base?'':'background:'+color(id)}"></i>
       ${centered?`<b style="left:${start}%"></b>`:tick}</span></div>
       <span class="scoreVal">${fmt(r.value,v,m)}</span></div>`;
   });
 }
 function board(){
   const {lead:d,v,m}=state;
   const {open}=state.plot;
   const ref=current('Climatology'),pers=state.shown.has('Persistence')&&current('Persistence');
   const partial=set.excluded.filter(selected).map(id=>{
     const other=ranked[0]?.id;
     const {left,right}=B.partialPair(data,set,id,other,d);
     return left&&{...left,note:`Partial coverage · unranked · ${num(left.n)} airports${right?' · '+name(other)+' scores '+score(right.value)+' here':''}`};
   }).filter(Boolean);
   const ended=B.products(data,state.tier).filter(id=>selected(id)&&data.rows[id].leads.at(-1)<d);
   const rows=[...ranked,...partial];
   if(ref&&state.shown.has('Climatology'))rows.push({...ref,note:(chance()?'Zero by definition':'10-year average for this date and hour')+' · '+num(ref.n)+' airports'});
   if(pers)rows.push({...pers,note:`Same hour ${d+1} day${d?'s':''} earlier · own subset of ${num(pers.n)} airports`});
   const display=bars(rows,state.shown.has('Climatology')?ref:null,v,m,state.tier==='all');
   const expand=ranked.length>6;
   const hint=m==='Bias'?'Left of zero is low. Right is high.':m==='FrequencyBias'?'Median across airports. Equal distances from 1 show reciprocal ratios.':
    state.shown.has('Climatology')&&ref?.n===set.n&&!chance()?'The tick marks the seasonal normal on the same airports.':'All bars use the same scale.';
   $('board').innerHTML=`<h2>Ranking, Day ${d}</h2><p class="fine">${esc(title(m))} ${unit(v,m)} · ${rule(m)}</p>
     ${display.slice(0,open?ranked.length:Math.min(6,ranked.length)).join('')}
     ${expand?`<button class="more" aria-expanded="${open}">${open?'Show top 6':'Show all '+ranked.length+' forecasts'}</button>`:''}
     ${display.slice(ranked.length).join('')}
     ${ended.length?`<p class="aside">${esc(ended.map(name).join(', '))} · runs end before Day ${d}.</p>`:''}
     <p class="fine aside">${hint}</p>`;
 }
 function trace(id){
   return `<svg width="26" height="12" aria-hidden="true"><path d="M2,6 H24" fill="none" stroke="${color(id)}" stroke-width="3" stroke-linecap="round" stroke-dasharray="${dash(id)}"/></svg>`;
 }
 let inspectLead,dismissLead;
 function inspectDays(list,x,y,width){
   const chart=$('trend'),tip=$('trendTip'),guide=chart.querySelector('.guide');
   let inspecting=null;
   function dismiss(){
     if(inspecting===null)return;
     inspecting=null;
     tip.hidden=true;
     guide.replaceChildren();
   }
   function inspect(i){
     if(i===inspecting)return;
     inspecting=i;
     const rows=list.map(id=>set.rows[id][i]).filter(Boolean);
     const rankedRows=B.order(state.m,rows.filter(r=>!registry[r.id].reference));
     const ordered=[...rankedRows,...rows.filter(r=>registry[r.id].reference)];
     guide.innerHTML=`<path d="M${x(i)},8 V234" stroke="var(--wc-secondary)" stroke-dasharray="3 3"/>`+
       rows.map(r=>`<circle cx="${x(i)}" cy="${y(r.value*factor(state.v,state.m))}" r="4" fill="${color(r.id)}" stroke="var(--wc-surface)" stroke-width="1.5"/>`).join('');
     tip.innerHTML=`<b>Day ${i} · ${esc(title(state.m))}</b>`+(ordered.map(r=>
       `<div>${trace(r.id)}<span>${esc(name(r.id))}</span><strong>${score(r.value)}</strong></div>`
     ).join('')||'<div>No scores plotted</div>');
     tip.hidden=false;
     const box=chart.getBoundingClientRect(),anchor=box.left+x(i)*box.width/width;
     const left=anchor+16+tip.offsetWidth<=innerWidth-8?anchor+16:anchor-16-tip.offsetWidth;
     tip.style.left=Math.max(8-box.left,left-box.left)+'px';
     tip.style.top=Math.max(8-box.top,Math.min(innerHeight-box.top-tip.offsetHeight-8,(box.height-tip.offsetHeight)/2))+'px';
   }
   chart.onpointerover=e=>{
     if(e.pointerType==='touch')return;
     const day=e.target.dataset.day;
     if(day===undefined)dismiss();else inspect(+day);
   };
   chart.onpointerleave=chart.onpointercancel=dismiss;
   inspectLead=inspect;
   dismissLead=dismiss;
 }
 function plot(){
   const {hidden,persistence}=state.plot;
   const ids=set.eligible.filter(selected),active=ids.filter(id=>!hidden.has(id));
   const has=id=>state.shown.has(id)&&set.rows[id]?.some(Boolean);
   const list=[...active,...(has('Persistence')&&persistence?['Persistence']:[]),...(has('Climatology')?['Climatology']:[])];
   const {v,m,lead:d}=state;
   const values=list.flatMap(id=>set.rows[id].filter(Boolean).map(r=>r.value*factor(v,m)));
   const high=Math.max(.01,...values),low=Math.min(0,...values);
   const step=10**Math.floor(Math.log10((high-low)/4));
   const gap=Math.ceil((high-low)/4/step)*step,lo=Math.floor(low/gap)*gap,hi=Math.ceil(high/gap)*gap;
   const width=Math.max(265,Math.round($('trend').clientWidth||500)),stride=(width-62)/(data.leads.length-1);
   const x=i=>44+stride*i,y=a=>226-206*(a-lo)/(hi-lo);
   // A day owns the area halfway to its neighbours, including its axis label.
   const targets=data.leads.map(i=>{
     const left=i?x(i)-stride/2:30,right=i===data.leads.length-1?width:x(i)+stride/2;
     return `<rect data-day="${i}" x="${left}" width="${right-left}" height="254" fill="transparent"/>`;
   }).join('');
   const paths=list.map(id=>{
     let line='',points='';
     set.rows[id].forEach((r,i)=>{
       if(!r)return;
       const py=y(r.value*factor(v,m));
       line+=(i&&set.rows[id][i-1]?'L':'M')+x(i)+','+py;
       points+=`<circle cx="${x(i)}" cy="${py}" r="${i===d?4:2}"><title>${esc(name(id))} · Day ${i} · ${score(r.value)} · ${sample(r)}</title></circle>`;
     });
     return `<g fill="${color(id)}"><path d="${line}" stroke="${color(id)}" stroke-width="2.6" fill="none" stroke-dasharray="${dash(id)}" stroke-linecap="round"/>${points}</g>`;
   }).join('');
   const ticks=Array.from({length:Math.round((hi-lo)/gap)+1},(_,i)=>lo+gap*i);
   $('plotMeta').textContent=num(set.n)+' airports · same set every lead · '+title(m)+' '+unit(v,m);
   $('trend').innerHTML=`<svg viewBox="0 0 ${width} 254" role="img" aria-label="${esc(title(m)+' by lead day. '+list.map(name).join(', '))}">
     <rect x="${x(d)-13}" y="8" width="26" height="226" rx="5" fill="var(--wc-row)"/>
     <g font-size="12" fill="var(--wc-secondary)">${ticks.map(t=>`<path d="M39,${y(t)} H${width-5}" stroke="var(--wc-divider)"/><text x="34" y="${y(t)+4}" text-anchor="end">${+t.toFixed(4)}</text>`).join('')}
     ${data.leads.map(i=>`<text x="${x(i)}" y="248" text-anchor="middle">${i}</text>`).join('')}</g>${paths}
     <g class="guide" pointer-events="none"></g>
     ${targets}</svg><div id="trendTip" role="tooltip" hidden></div>`;
   inspectDays(list,x,y,width);
   $('plotted').textContent='Plotted: '+active.length+' of '+ids.length;
   $('traces').innerHTML=[...ids,...(has('Persistence')?['Persistence']:[])].map(id=>
     `<button class="trace" data-trace="${esc(id)}" aria-pressed="${list.includes(id)}">${trace(id)}${esc(name(id))}</button>`).join('')+
     (has('Climatology')?`<span class="fine">${trace('Climatology')} ${name('Climatology')}</span>`:'');
   const crossed=list.filter(id=>id!=='Climatology').map(id=>{
     const day=set.rows[id].findIndex((r,i)=>{
       const ref=has('Climatology')&&set.rows.Climatology?.[i];
       return r&&ref&&ref.n===r.n&&B.loss(m,r.value)>B.loss(m,ref.value);
     });
     return day<0?'':name(id)+' falls behind '+name('Climatology').toLowerCase()+' on Day '+day+'.';
   }).filter(Boolean);
   $('trendNote').textContent=[state.tier==='all'?'Solid lines show single runs, dashes show ensemble means and dots show station-trained forecasts.':'',
     ...crossed,!active.length?'Choose a forecast below the chart or press Show all.':'',
     persistence?'Persistence uses the airports with an earlier observation at each lead.':''].filter(Boolean).join(' ');
 }
 const tileRows=['AK -- -- -- -- -- -- -- -- -- -- ME','-- -- -- -- -- WI -- -- VT NH -- --','-- WA ID MT ND MN IL MI -- NY MA --','-- OR NV WY SD IA IN OH PA NJ CT RI','-- CA UT CO NE MO KY WV VA MD DE --','-- -- AZ NM KS AR TN NC SC -- -- --','-- -- -- -- OK LA MS AL GA -- -- --','HI -- -- -- TX -- -- -- -- FL -- --'];
 const link=(mode,choice,field='temp')=>{
   const q=new URLSearchParams({mode,area:state.region.toUpperCase(),day:state.lead,days:state.w,field,u:state.units});
   if(choice!=null)q.set('choice',choice);
   if(mode==='ensemble')q.set('contrast','rmse');
   return 'experiments/?'+q;
 };
 function tiles(ctx){
   const items=B.leaders(data,ctx.footprint,ctx.lead,ctx.tier,ctx.shown);
   const byState=Object.fromEntries(items.map(o=>[o.state,o])),counts=new Map();
   for(const r of items)if(r.id)counts.set(r.id,(counts.get(r.id)||0)+1);
   const winners=[...counts].sort((a,b)=>b[1]-a[1]);
   const sentence=winners.length?name(winners[0][0])+' leads in '+winners[0][1]+' '+(winners[0][1]===1?'state.':'states.'):'No unique state leaders.';
   return `<article><p class="eyebrow">By state · Day ${ctx.lead} · ${esc(ctx.m)}</p><h3>${esc(sentence)}</h3>
     <div class="tileGrid">${tileRows.flatMap(line=>line.split(' ')).map(abbr=>{
       const item=byState[abbr];if(!item)return '<span></span>';
       const {id,n,tie}=item,desc=abbr+' · '+(id?name(id):tie?'Tie':'Insufficient coverage')+' · '+n+' airports';
       // The shared WallCloud shell forces button colours, including on hover.
       return `<button data-state="${abbr.toLowerCase()}" aria-label="${esc(desc)}" title="${esc(desc)}" style="background-color:${id?color(id):'var(--wc-divider)'}!important">${abbr}</button>`;
     }).join('')}</div>
     <div class="legendKeys">${winners.map(([id,n])=>`<span><i style="background:${color(id)}"></i>${esc(name(id))} ${n}</span>`).join('')}</div>
     <p class="fine">Best measured score within each state. Select a tile to see its ranking. Grey marks ties or limited coverage.</p><a data-explore="map" href="/explore/?tab=map">Explore station map →</a></article>`;
 }
 const idFor=label=>state.meta.order.find(id=>registry[id].label===label);
 const dayText=(d,last)=>d<0?'none':'Day '+d+(d===last?'+':'');
 function rangeCard(raw){
   const cohort=B.match(raw),ref=cohort.rows.Climatology;
   const spans=cohort.eligible.filter(selected).map(id=>({id,...B.ranges(cohort.rows[id],ref)})).filter(r=>r.last>=0)
     .sort((a,b)=>b.strong-a.strong||b.useful-a.useful);
   const best=spans[0];
   const headline=!best?'No shared seasonal baseline.':best.strong<0?'No run starts above the skill threshold.':
     name(best.id)+' keeps strong skill through Day '+best.strong+'.';
   return `<article><p class="eyebrow">Useful range · Temperature</p><h3>${esc(headline)}</h3>
    ${spans.map(r=>`<div class="rangeItem"><b>${esc(name(r.id))}</b>
     <small>Strong to ${dayText(r.strong,r.last)} · Beats normal to ${dayText(r.useful,r.last)}</small>
     <span class="steps" aria-hidden="true">${raw.leads.map(d=>`<i style="--paint:${color(r.id)}" class="${d<=r.strong?'strong':d<=r.useful?'useful':''}"></i>`).join('')}</span></div>`).join('')}
    <p class="fine">${num(cohort.n)} airports. Filled blocks show at least 50% MSE skill. Outlined blocks still beat the seasonal normal. A + marks the end of a run.</p>
    <a data-explore="skill" href="/explore/?tab=scorecard">Compare skill by lead →</a></article>`;
 }
 function correctionCard(offsets){
   const results=Object.entries(offsets).filter(([id,r])=>id!=='ECCC HRDPS'&&selected(id)&&r.byDay[state.lead])
     .map(([id,r])=>({id,...r.byDay[state.lead]})).sort((a,b)=>b.improvement-a.improvement);
   const best=results[0],max=Math.max(.01,...results.map(r=>Math.abs(r.improvement)));
   const headline=!best?'No earlier fit for this selection.':best.improvement>0?
     name(best.id)+' cuts error by '+fixed(best.improvement,1)+'%.':'The offset did not reduce error.';
   return `<article><p class="eyebrow">Fixable error · Day ${state.lead}</p><h3>${esc(headline)}</h3>
    ${results.map(r=>`<div class="rangeItem"><b>${esc(name(r.id))}</b><small>${num(r.n)} airports · ${fixed(Math.abs(r.improvement),1)}% ${r.improvement>=0?'lower':'higher'}</small>
     <span class="trackLine"><i style="background:${color(r.id)};width:${50*Math.abs(r.improvement)/max}%;left:${50-50*Math.max(0,r.improvement)/max}%"></i><b style="left:50%"></b></span></div>`).join('')}
    <p class="fine">${state.w===180?'Select a shorter window to test an offset.':`Temperature RMSE after correcting with the preceding ${state.meta.recent_windows[state.w]-state.w} days. Left is lower error. Both scores use the same airports.`}</p>
    ${best?`<a href="${link('offset',best.id)}">Explore systematic error →</a>`:''}</article>`;
 }
 const questions=[
   [temp,'MAE','How close is it, hour by hour?','The average absolute temperature error. Each airport contributes equally.','Everyday forecast accuracy.','An occasional very large miss can get lost in the average.','Hourly'],
   [temp,'RMSE','Does it avoid big misses?','Squaring the misses gives large errors extra weight. The result is converted back to degrees.','Frost, extreme heat and outdoor plans.','A few bad days can change this score. Smoothing can help at longer leads.','Big misses'],
   [temp,'Bias','Does it run warm or cold?','Average forecast minus observation. Positive means warm.','Spotting a steady temperature offset.','Warm and cold sites can cancel. Mean |bias| shows the size of a typical airport’s offset.','Warm / cold'],
   [temp,'RMSE_recent','How good is it after a local correction?','Subtract the earlier average error at each airport and lead, then measure RMSE.','Checking how much an earlier offset actually helped.','The correction can make errors worse. A 180-day score leaves no earlier window.','Corrected'],
   [temp,'CRPS','How useful is the range of outcomes?','CRPS scores the distribution of ensemble members against the observation.','Comparing uncertainty in ensembles.','A narrow spread can miss the observation. A wide spread can be uninformative.','Range'],
   [rain,'ETS','Will it rain when it says it will?','Equitable threat score compares hits, misses and false alarms in wet six-hour periods, allowing for chance.','Rain timing. Zero means chance skill and one is perfect.','A wet period needs at least 0.1 mm/h. The score can be negative.','Rain timing'],
   [rain,'FrequencyBias','Does it forecast rain too often?','At each airport, divide forecast wet periods by observed wet periods. Take the median across airports.','Checking whether a model predicts too many or too few wet periods.','Above one means too often. Below one means too rarely. This says nothing about timing.','Frequency'],
   [rain,'MAE','How close are the amounts?','Average absolute error in the six-hour mean rain rate, expressed per day.','Comparing how well models estimate amounts.','Dry periods are common. A low average error can hide missed storms.','Amounts']
 ];
 const specialist={FSS:'The provider describes a spatial neighbourhood but does not specify the point-station footprint. Interpret cautiously.',
   CRPS:'The ensemble distribution is scored against six-hour rain rates. The seasonal baseline often scores better. Member-level scoring remains unverified.',
   HSS:'Heidke skill score credits wet and dry hits after allowing for chance.',
   Bias:'Average forecast minus observed rate per day. Wet and dry errors can cancel.'};
 function chooser(cache){
   const {v,m,lead:d,tier}=state;
   const cards=questions.filter(q=>q[0]===v),active=cards.find(q=>q[1]===m);
   const dataFor=(variable,key)=>{
     const ds=cache[variable+key];if(!ds)return null;
     const group=key==='CRPS'?'ensemble':tier;
     const footprint=key==='FrequencyBias'?cache[rain+'MAE']:ds;
     const subset=variable===temp&&key==='MAE'?B.match(ds):B.match(ds,{tier:group,footprint,reference:false});
     const rows=B.ranking(ds,subset,d,group,group===tier?state.shown:null);
     return {rows,n:subset.n};
   };
   const comparison=questions.map(([x,k])=>dataFor(x,k));
   const q=active?comparison[questions.indexOf(active)]:null;
   const cols=questions.map((item,j)=>({item,...comparison[j]})).filter(c=>!['CRPS','RMSE_recent'].includes(c.item[1]));
   const models=[...new Set(cols.flatMap(c=>c.rows.map(r=>r.id)))];
   const radio=cards.map(item=>{
     const [,key,label]=item,checked=m===key,rows=comparison[questions.indexOf(item)]?.rows;
     return `<label class="question"><input type="radio" name="question" value="${key}" ${checked?'checked':''}>
       <strong>${label}</strong><span>${esc(title(key,v))}${key==='RMSE_recent'?'':' · '+key.split('_')[0]}</span>
       <small>${rows?.length?esc(name(rows[0].id))+' · '+score(rows[0].value,v,key):'No shared scores'}</small></label>`;
   }).join('');
   const desc=active?`<div class="duo explanation"><article><p class="eyebrow">${esc(title(m))} · ${unit(v,m)||'unitless'}</p><h3>${active[2]}</h3>
      <dl>${['What it measures','How to read it','Best for','Watch out'].map((k,i)=>`<dt>${k}</dt><dd>${[active[3],rule(m)[0].toUpperCase()+rule(m).slice(1)+'.',active[4],active[5]][i]}</dd>`).join('')}</dl></article>
     <article><p class="eyebrow">${esc(state.tier==='all'?'All forecasts':tierLabel[state.tier])} · Day ${d} · ${num(q?.n||0)} airports</p>
     <h3>${esc(title(m))} ${unit(v,m)}</h3>${q?.rows.length?bars(q.rows,null,v,m,true).join(''):'<p>No comparable forecasts at this lead.</p>'}
     <p class="fine aside">${m==='FrequencyBias'?'Left is too rare, right is too often. Ratio scale centred on 1.':m==='Bias'?'Cold to the left, warm to the right.':'Scores use this question’s matched airports.'}</p></article></div>`:'';
   const special=state.meta.vm.filter(([x,k])=>x===v&&!cards.some(c=>c[1]===k));
   const more=special.map(([,k])=>`<div><button data-extra="${k}" aria-pressed="${m===k}">${esc(state.metrics[k].l)}</button> ${specialist[k]||(k.endsWith('_bc')?'Retrospective offsets can include scored observations.':'Uses earlier valid times only.')}</div>`).join('');
   $('scores').innerHTML=`<div class="sectionHead"><h2>What do you want to know about the forecast?</h2>
    <div class="classTabs"><button data-var="${temp}" aria-pressed="${v===temp}">Temperature</button><button data-var="${rain}" aria-pressed="${v===rain}">Precipitation</button></div></div>
    <div class="questions" role="radiogroup" aria-label="Choose a forecast question">${radio}</div>${desc}
    <article class="matrix"><h3>Same models, different questions</h3><p class="fine">Day ${d} · Rank within each column. Airport counts vary by question. A dash means no eligible score.</p>
    <div class="scroll"><table><thead><tr><th>Model</th>${cols.map(c=>`<th>${c.item[6]}<br>${num(c.n)} sites</th>`).join('')}</tr></thead><tbody>
    ${models.map(id=>`<tr><th scope="row">${esc(name(id))}</th>${cols.map(c=>{
       const r=c.rows.find(x=>x.id===id);
       return `<td class="${r?.rank===1?'topRank':''}">${r?.rank??'—'}</td>`;
    }).join('')}</tr>`).join('')}</tbody></table></div></article>
    <details class="box specialists" ${active?'':'open'}><summary>More scores for specialists</summary>${more}</details>`;
 }
 function mini(series,key,unitLabel){
   const points=data.leads.map(d=>series?.byDay[d]?.[key]??null);
   const extent=Math.max(.001,...points.map(Math.abs));
   return `<div class="mini" role="img" aria-label="${esc(points.map((x,d)=>'Day '+d+' '+(x==null?'missing':fixed(x)+unitLabel)).join(', '))}">
    ${points.map((x,d)=>`<div title="Day ${d} · ${x==null?'No score':fixed(x)+unitLabel}"><i style="height:${44*Math.abs(x)/extent}%;${x>=0?'bottom':'top'}:50%;background:var(--wc-link)"></i><span>${d}</span></div>`).join('')}</div>`;
 }
 function experiments(raw,offsets){
   const {lead:d}=state,measure=x=>score(x,temp,'RMSE');
   const aifs=idFor('AIFS Single'),ens=idFor('AIFS ENS'),gfs=idFor('GFS');
   const a=Analysis.comparison(raw,raw,ens,aifs),e=a.byDay[d],g=offsets[gfs],o=g?.byDay[d];
   const diff=x=>Math.abs(x)<.00001?'equal':x<0?'lower':'higher';
   const scale=factor(temp,'RMSE'),u=unit(temp,'RMSE');
   const series={byDay:Object.fromEntries(a.days.map(k=>[k,{value:a.byDay[k]?a.byDay[k].value*scale:null}]))};
   const diagnostic=Analysis.diagnostics(raw,d,state.tier==='all'?'raw':state.tier);
   const moves=diagnostic.after.filter(x=>diagnostic.before.find(y=>x.id===y.id).rank!==x.rank);
   const mountain=B.mountain(raw,d,[aifs,idFor('HRRR'),idFor('RRFS')]);
   const small=mountain.wins.slice(0,4);
   const pairs=Analysis.pairs.map(([left,right,label],index)=>{
     const x=Analysis.comparison(raw,raw,idFor(left),idFor(right)).byDay[d];
     if(!x)return null;
     const [winner,other,w]=x.value<=0?[left,right,x.w]:[right,left,x.lost];
     return {index,label,winner:Verify.displayName(winner),other:Verify.displayName(other),w,...x};
   }).filter(Boolean).sort((x,y)=>Math.abs(y.value)-Math.abs(x.value));
   const show=pairs.slice(0,4),split=pairs.find(p=>p.split);
   if(split&&!show.includes(split))show.push(split);
   const generation=pairs.find(p=>p.label==='Forecast generation and configuration change');
   if(generation&&!show.includes(generation))show.push(generation);
   const card=(mode,choice,tag,question,finding,chart,caption,action,field)=>`<article>
    <p class="eyebrow">${tag}</p><h3>${question}</h3><p>${esc(finding)}</p>${chart}
    <p class="fine">${caption}</p><a href="${link(mode,choice,field)}">${action} →</a></article>`;
   const pairRows=show.map(p=>`<div class="pairLine"><b>${esc(p.winner)} vs ${esc(p.other)}</b>
     <small>${p.value?measure(Math.abs(p.value))+' lower':'Equal average error'} · wins at ${fixed(100*p.w/p.n,1)}% of ${num(p.n)} airports</small>
     <span class="trackLine"><i style="background:var(--wc-link);width:${100*Math.abs(p.value)/(Math.abs(pairs[0].value)||1)}%"></i></span>
     ${p.split?'<small class="warning">The majority of airports favour the other forecast.</small>':''}</div>`).join('');
   $('insights').innerHTML=`<h2>Why the models differ</h2>
    <p class="fine">${esc(scope.name)} · Temperature RMSE · Day ${d} · Last ${state.w} days. These comparisons can differ in training, resolution and run times.</p>
    <div class="duo">
    ${card('ensemble',0,'Ensemble value · ECMWF AIFS','Is the ensemble better than the single run?',
      e?`The ensemble mean has ${measure(Math.abs(e.value))} ${diff(e.value)} error on average across ${num(e.n)} airports. It wins at ${fixed(100*e.w/e.n,1)}% of them.`:'No matched ECMWF AIFS runs at this lead.',
      mini(series,'value',u),`Ensemble minus single run in ${u} by day. Below zero favours the ensemble. Smoothing can reduce large errors.`,'Explore ensemble value','mae')}
    ${card('difficulty',state.tier==='all'?'raw':state.tier,'Station difficulty · Mountain airports','Where do finer grids help?',
      mountain.n?`A 3 km regional forecast beats ${name(aifs)} at ${mountain.wins.length} of ${mountain.n} airports at or above 1,000 m.`:'No shared high-elevation regional forecasts at this lead.',
      small.map(r=>`<div class="pairLine"><b>${esc(r.s.name)}, ${r.s.state} · ${num(r.s.elev)} m</b>
       <small>${esc(name(r.winner))} ${measure(r.local)} · ${esc(name(aifs))} ${measure(r.ai)}</small>
       <span class="trackLine"><i style="width:100%;background:${color(aifs)}"></i><i style="width:${100*r.local/r.ai}%;background:${color(r.winner)}"></i></span></div>`).join(''),
      diagnostic.points.length?`${diagnostic.flags.size} of ${num(diagnostic.points.length)} airports flagged for investigation. ${diagnostic.after.length?moves.length+' models change rank when they are excluded.':'No eligible ranking after exclusions.'}`:'Too little coverage to flag shared errors.','Explore station difficulty')}
    ${card('pair',pairs[0]?.index,'Paired models','Which changes made the biggest difference?',
      pairs.length?pairs[0].winner+' and '+pairs[0].other+' had the largest mean gap on shared airports.':'No paired products at this lead.',
      pairRows,'WeatherNext 3 at 0.05° changes training and resolution together. Win rates count airports, including ties in the denominator.','Explore paired models')}
    ${card('offset',gfs,'Systematic error · GFS','Would a local correction help?',
      o?`A steady offset accounts for ${fixed(o.value,1)}% of historical squared error. Using earlier errors ${o.improvement>=0?'reduced':'increased'} RMSE by ${fixed(Math.abs(o.improvement),1)}% over ${num(o.n)} airports.`:'No earlier training data for this window or lead.',
      o?mini(g,'improvement','%'):'','Percent reduction in RMSE by day. Below zero means the adjustment hurt. The historical share is not a guaranteed gain.','Explore systematic error')}
    </div>`;
 }
 async function more(ctx){
   const cache={};
   const get=async(v,m)=>{cache[v+m]=await ctx.read(v,m)};
   const raw=ctx.read(temp,'RMSE',true);
   const bias=ctx.read(temp,'Bias',true);
   const fit=ctx.w===180?null:ctx.read(temp,'RMSE_recent',true);
   const [r,b,c]=await Promise.all([raw,bias,fit,...questions.filter(([v,m])=>m!=='RMSE_recent'||fit).map(([v,m])=>get(v,m))]);
   if(!ctx.current())return;
   const offsets={};
   for(const id of B.products(r))if(c)offsets[id]=Analysis.offsets(r,b,c,id);
   $('highlights').innerHTML=tiles(ctx)+rangeCard(cache[temp+'RMSE'])+correctionCard(offsets);
   // Choose ink against the actual theme-adjusted model colour.
   const inks=new Map();
   for(const tile of $('highlights').querySelectorAll('[data-state]')){
     const bg=getComputedStyle(tile).backgroundColor;
     if(!inks.has(bg)){
       const rgb=bg.match(/[\d.]+/g).slice(0,3).map(v=>Number(v)*(bg.startsWith('color(srgb')?255:1));
       inks.set(bg,ctx.contrastInk(rgb));
     }
     tile.style.setProperty('color',inks.get(bg),'important');
   }
   chooser(cache);experiments(r,offsets);ctx.sync();
   if(focusTarget){
     $('scores').querySelector(focusTarget)?.focus({preventScroll:true});focusTarget=null;
   }
 }
 let focusTarget=null;
 function connect({choose,region}){
   $('highlights').onclick=e=>{
     const b=e.target.closest('[data-state]');
     if(b){region(b.dataset.state);$('desk').scrollIntoView()}
   };
   $('scores').onchange=e=>{
     if(e.target.name==='question'){
       focusTarget='input:checked';choose(state.v,e.target.value);
     }
   };
   $('scores').onclick=e=>{
     const b=e.target.closest('button');if(!b)return;
     if(b.dataset.var){
       focusTarget='[data-var][aria-pressed=true]';
       choose(b.dataset.var,b.dataset.var===rain?'ETS':'MAE');
     }else if(b.dataset.extra){
       focusTarget='[data-extra][aria-pressed=true]';choose(state.v,b.dataset.extra);
     }
   };
 }
 function wire(actions){
   connect(actions);
   const chart=$('trend');
   chart.onclick=e=>{
     const day=e.target.dataset.day;
     if(day!==undefined)actions.setLead(+day);
   };
   $('lead').addEventListener('focusin',e=>{
     if(e.target.matches('button:focus-visible')){
       inspectLead?.(+e.target.dataset.i);
       e.target.setAttribute('aria-describedby','trendTip');
     }
   });
   $('lead').addEventListener('focusout',e=>{
     e.target.removeAttribute('aria-describedby');
     dismissLead?.();
   });
   document.addEventListener('keydown',e=>{if(e.key==='Escape')dismissLead?.()});
   $('board').onclick=e=>{if(e.target.closest('.more')){state.plot.open=!state.plot.open;state.sync();board();$('board').querySelector('.more')?.focus({preventScroll:true})}};
   $('plotAll').onclick=()=>{state.plot.hidden.clear();state.sync();plot()};
   $('plotClear').onclick=()=>{state.plot.hidden=new Set(set.eligible);state.plot.persistence=false;state.sync();plot()};
   $('traces').onclick=e=>{
     const b=e.target.closest('[data-trace]');if(!b)return;
     const id=b.dataset.trace;
     const {hidden}=state.plot;
     if(id==='Persistence')state.plot.persistence=!state.plot.persistence;
     else if(hidden.has(id))hidden.delete(id);else hidden.add(id);
     state.sync();plot();Array.from($('traces').querySelectorAll('button')).find(x=>x.dataset.trace===id)?.focus({preventScroll:true});
   };
   new ResizeObserver(()=>{if(state&&$('trend').clientWidth)plot()}).observe($('trend'));
 }
 return {render,wire};
})();
