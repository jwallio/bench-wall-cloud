'use strict';
const Dashboard=(()=>{
 const $=id=>document.getElementById(id),B=BenchData;
 const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const num=x=>x.toLocaleString('en-US'),fixed=(x,d=2)=>Number.isFinite(x)?x.toFixed(d).replace(/^-0\.00$/,'0.00'):'—';
 const tierLabel={raw:'Single run',ensemble:'Ensemble mean',station:'Station-trained'};
 const color=id=>id==='Climatology'?'var(--wc-secondary)':id==='Persistence'?'var(--wc-primary)':`var(--series${palette[id]})`;
 const dash=id=>id==='Climatology'?'8 4':id==='Persistence'?'1 4':({raw:'',ensemble:'7 5',station:'2 4'})[registry[id].tier];
 const name=id=>id==='Climatology'?(chance()?'Chance reference':'Seasonal normal'):id==='Persistence'?'Persistence':registry[id].label;
 const chance=()=>['ETS','HSS'].includes(state.m);
 const sample=x=>num(x.n)+' airports · '+num(x.samples)+' samples';
 const temp='temperature_2m',rain='precipitation_surface';
 let state,registry,palette={},data,set,ranked,open=false,hidden=new Set(),persistence=false,scope,metric,prevClass;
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
   if(prevClass!==ctx.tier){prevClass=ctx.tier;hidden.clear();persistence=false;open=false}
   const counts={raw:0,ensemble:0,station:0};
   for(const id of ctx.meta.order)if(!registry[id].reference)palette[id]=[1,5,4,3,7,8,2,6][counts[registry[id].tier]++%8];
   set=B.match(data,{footprint:ctx.footprint,reference:!chance()&&ctx.m!=='FrequencyBias'});
   ranked=B.ranking(data,set,ctx.lead,ctx.tier,ctx.shown);
   const {pair,clear}=B.verdict(data,set,ranked,ctx.lead);
   const [a,b]=ranked,ref=current('Climatology');
   const date=new Date(ctx.meta.period_end+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
   const area=scope.kind==='us'?'United States':scope.name;
   const field=ctx.v===temp?'2-m temperature':'Precipitation';
   const when=ctx.lead===0?'in the first 24 hours':ctx.lead===1?'one day ahead':ctx.lead+' days ahead';
   $('subtitle').textContent=[area,field,'last '+ctx.w+' days','verified through '+date].join(' · ');
   $('title').textContent=!a?'No matched forecasts for Day '+ctx.lead:
     !b?name(a.id)+' is the only ranked forecast '+when+'.':
     !clear?name(a.id)+' and '+name(b.id)+' are too close to call '+when+'.':
     name(a.id)+' leads on '+title(ctx.m).toLowerCase()+' '+when+'.';
   $('finding').textContent=!a?'Try another class, window or lead day.':
     !b?'A comparison needs a second eligible forecast.':
     (metric.b==='target'?name(a.id)+' scores '+score(a.value)+' and '+name(b.id)+' scores '+score(b.value)+'.':
     name(a.id)+' and '+name(b.id)+' differ by '+score(Math.abs(a.value-b.value))+'.')+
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
   $('aboutBoard').innerHTML=`Ranked forecasts share ${num(set.n)} airports across classes and leads. The scorecard below uses its own sample-count screen. Airport matches can cover different observation times. <a href="methodology/#matching">How the comparison works</a>`;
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
     const typical=r.typical!=null?' · Median |bias| '+score(r.typical,v,m):'';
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
   const ref=current('Climatology'),pers=current('Persistence');
   const partial=set.excluded.filter(selected).map(id=>{
     const other=ranked[0]?.id;
     const {left,right}=B.partialPair(data,set,id,other,d);
     return left&&{...left,note:`Partial coverage · unranked · ${num(left.n)} airports${right?' · '+name(other)+' scores '+score(right.value)+' here':''}`};
   }).filter(Boolean);
   const ended=B.products(data,state.tier).filter(id=>selected(id)&&data.rows[id].leads.at(-1)<d);
   const rows=[...ranked,...partial];
   if(ref)rows.push({...ref,note:(chance()?'Zero by definition':'10-year average for this date and hour')+' · '+num(ref.n)+' airports'});
   if(pers)rows.push({...pers,note:`Same hour ${d+1} day${d?'s':''} earlier · own subset of ${num(pers.n)} airports`});
   const display=bars(rows,ref,v,m,state.tier==='all');
   const expand=ranked.length>6;
   const hint=m==='Bias'?'Left of zero is low. Right is high.':m==='FrequencyBias'?'Median across airports. Equal distances from 1 show reciprocal ratios.':
    ref&&!chance()?'The tick marks the seasonal normal on the same airports.':'All bars use the same scale.';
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
 function plot(){
   const ids=set.eligible.filter(selected),active=ids.filter(id=>!hidden.has(id));
   const has=id=>set.rows[id]?.some(Boolean);
   const list=[...active,...(has('Persistence')&&persistence?['Persistence']:[]),...(has('Climatology')?['Climatology']:[])];
   const {v,m,lead:d}=state;
   const values=list.flatMap(id=>set.rows[id].filter(Boolean).map(r=>r.value*factor(v,m)));
   const high=Math.max(.01,...values),low=Math.min(0,...values);
   const step=10**Math.floor(Math.log10((high-low)/4));
   const gap=Math.ceil((high-low)/4/step)*step,lo=Math.floor(low/gap)*gap,hi=Math.ceil(high/gap)*gap;
   const width=Math.max(265,Math.round($('trend').clientWidth||500)),x=i=>44+(width-62)*i/9,y=a=>226-206*(a-lo)/(hi-lo);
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
     ${data.leads.map(i=>`<text x="${x(i)}" y="248" text-anchor="middle">${i}</text>`).join('')}</g>${paths}</svg>`;
   $('plotted').textContent='Plotted: '+active.length+' of '+ids.length;
   $('traces').innerHTML=[...ids,...(has('Persistence')?['Persistence']:[])].map(id=>
     `<button class="trace" data-trace="${esc(id)}" aria-pressed="${list.includes(id)}">${trace(id)}${esc(name(id))}</button>`).join('')+
     (has('Climatology')?`<span class="fine">${trace('Climatology')} ${name('Climatology')}</span>`:'');
   const crossed=list.filter(id=>id!=='Climatology').map(id=>{
     const day=set.rows[id].findIndex((r,i)=>{
       const ref=set.rows.Climatology?.[i];
       return r&&ref&&ref.n===r.n&&B.loss(m,r.value)>B.loss(m,ref.value);
     });
     return day<0?'':name(id)+' falls behind '+name('Climatology').toLowerCase()+' on Day '+day+'.';
   }).filter(Boolean);
   $('trendNote').textContent=[state.tier==='all'?'Solid lines show single runs, dashes show ensemble means and dots show station-trained forecasts.':'',
     ...crossed,!active.length?'Choose a forecast below the chart or press Show all.':'',
     persistence?'Persistence uses the airports with an earlier observation at each lead.':''].filter(Boolean).join(' ');
 }
 function wire(){
   $('board').onclick=e=>{if(e.target.closest('.more')){open=!open;board();$('board').querySelector('.more')?.focus({preventScroll:true})}};
   $('plotAll').onclick=()=>{hidden.clear();plot()};
   $('plotClear').onclick=()=>{hidden=new Set(set.eligible);persistence=false;plot()};
   $('traces').onclick=e=>{
     const b=e.target.closest('[data-trace]');if(!b)return;
     const id=b.dataset.trace;
     if(id==='Persistence')persistence=!persistence;
     else if(hidden.has(id))hidden.delete(id);else hidden.add(id);
     plot();Array.from($('traces').querySelectorAll('button')).find(x=>x.dataset.trace===id)?.focus({preventScroll:true});
   };
   new ResizeObserver(()=>{if(state&&$('trend').clientWidth)plot()}).observe($('trend'));
 }
 return {render,wire};
})();
