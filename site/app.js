/* Model Verification Bench · bench.wall.cloud */
"use strict";
{
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tip=$('#tip');
const exploring=document.body.dataset?.page==='explore';
const tabs=['map','scorecard','stations','cases'];
const asset=path=>fetch((exploring?'../':'')+path);
const ST={al:'Alabama',ak:'Alaska',az:'Arizona',ar:'Arkansas',ca:'California',co:'Colorado',ct:'Connecticut',de:'Delaware',dc:'District of Columbia',fl:'Florida',ga:'Georgia',hi:'Hawaii',id:'Idaho',il:'Illinois',in:'Indiana',ia:'Iowa',ks:'Kansas',ky:'Kentucky',la:'Louisiana',me:'Maine',md:'Maryland',ma:'Massachusetts',mi:'Michigan',mn:'Minnesota',ms:'Mississippi',mo:'Missouri',mt:'Montana',ne:'Nebraska',nv:'Nevada',nh:'New Hampshire',nj:'New Jersey',nm:'New Mexico',ny:'New York',nc:'North Carolina',nd:'North Dakota',oh:'Ohio',ok:'Oklahoma',or:'Oregon',pa:'Pennsylvania',pr:'Puerto Rico',ri:'Rhode Island',sc:'South Carolina',sd:'South Dakota',tn:'Tennessee',tx:'Texas',ut:'Utah',vt:'Vermont',va:'Virginia',wa:'Washington',wv:'West Virginia',wi:'Wisconsin',wy:'Wyoming'};
const REG={};for(const[k,n]of Object.entries(ST))REG[k]={id:k,name:n,abbr:k.toUpperCase()};
REG.us={id:'us',name:'the U.S.',label:'United States',conus:1};
const AB2FIPS={AL:'01',AK:'02',AZ:'04',AR:'05',CA:'06',CO:'08',CT:'09',DE:'10',DC:'11',FL:'12',GA:'13',HI:'15',ID:'16',IL:'17',IN:'18',IA:'19',KS:'20',KY:'21',LA:'22',ME:'23',MD:'24',MA:'25',MI:'26',MN:'27',MS:'28',MO:'29',MT:'30',NE:'31',NV:'32',NH:'33',NJ:'34',NM:'35',NY:'36',NC:'37',ND:'38',OH:'39',OK:'40',OR:'41',PA:'42',RI:'44',SC:'45',SD:'46',TN:'47',TX:'48',UT:'49',VT:'50',VA:'51',WA:'53',WV:'54',WI:'55',WY:'56',PR:'72'};
const FIPS2AB=Object.fromEntries(Object.entries(AB2FIPS).map(([a,f])=>[f,a]));
const TIERS={raw:'Raw single runs', ensemble:'Ensembles', station:'Station-trained',all:'All forecasts'};
const prior=()=>['RMSE_prior','RMSE_recent','RMSE_pool'].includes(S.m);
const corrected=()=>prior()||S.m.endsWith('_bc');
const isChance=()=>['ETS','HSS'].includes(S.m);
const modelLabel=m=>m.id==='Climatology'&&isChance()?'Chance reference':m.s;
let MS=[], MSI={};
function configureModels(meta) {
  if (meta.schema!==5 || meta.lead_version!==2 || !meta.t975_micro || meta.rmse_aggregation!=='equal_station_mse' || meta.prior_coverage_percent!==50) throw Error('Update the score files to version 5');
  const styles=['--c1','--c5','--c4','--c3','--c7','--c8','--c2','--c6'];
  const current=meta.order.filter(id=>{
    const item=meta.registry[id];
    if(!item?.enabled)return false;
    if(item.reference)return !corrected();
    if(S.m.startsWith('CRPS') && item.category!=='Ensemble')return false;
    return S.tier==='all'||item.tier===S.tier;
  });
  MS=current.map((id,i)=>{
    const item=meta.registry[id],ens=item.tier==='ensemble';
    return {id,s:Verify.displayName(item.label),c:item.reference?'--mute':styles[i%styles.length],
      d:item.reference?(id==='Persistence'?'9 4':'2 4'):ens?'7 5':item.tier==='station'?'2 4':'',base:item.reference,ens,kind:item.category};
  });
  MSI=Object.fromEntries(MS.map(m=>[m.id,m]));
  if(S.lastTier!==S.tier){
    S.omitted.clear();
    S.plot={hidden:new Set(),open:true,persistence:false};
    S.lastTier=S.tier;
  }
  S.shown=new Set(current.filter(id=>!S.omitted.has(id)));
  if(!MSI[S.ref]) S.ref=current.includes('NOAA GFS')?'NOAA GFS':current[0];
  if(!MSI[S.mapModel]) S.mapModel=S.ref;
}
// forecast length (hours) of short-range models; dynamical.org scores only lead days a model covers completely
const HOURS={'NOAA HRRR':48,'NOAA RRFS, virtual':84,'NOAA RRFS ENS, virtual':60,'NOAA REFS, virtual':60,'ECCC HRDPS':48};
const naWhy=(m,i)=>HOURS[m.id]&&(i+1)*24>HOURS[m.id]?`${m.s} runs to ${HOURS[m.id]} h, so day ${i} (hours ${i*24}–${i*24+23}) isn't fully covered. dynamical.org only scores complete lead days.`:'No score for this lead day.';
const MET={RMSE:{l:'RMSE',b:'lower',r:0,u:1},RMSE_prior:{l:'RMSE · full prior history (by lead)',b:'lower',r:0,u:1},RMSE_recent:{l:'RMSE · offset-corrected (recent training)',b:'lower',r:0,u:1},RMSE_pool:{l:'RMSE · offset-corrected (pooled leads)',b:'lower',r:0,u:1},RMSE_bc:{l:'RMSE · offset-corrected (retrospective)',b:'lower',r:0,u:1},MAE:{l:'MAE',b:'lower',r:0,u:1},MAE_bc:{l:'MAE · offset-corrected (retrospective)',b:'lower',r:0,u:1},Bias:{l:'Bias',b:'target',r:0,u:1},CRPS:{l:'CRPS',b:'lower',r:0,u:1},CRPS_bc:{l:'CRPS · offset-corrected (retrospective)',b:'lower',r:0,u:1},
 ETS:{l:'ETS',b:'higher',r:0,u:0},HSS:{l:'HSS',b:'higher',r:0,u:0},FSS:{l:'FSS',b:'higher',r:0,u:0},FrequencyBias:{l:'Frequency bias',b:'target',r:1,u:0}};
/* metric guide: rec 1 = recommended starting point, 2 = for specific questions */
const GUIDE={temperature_2m:[
 ['RMSE',1,'Overall error','Typical size of the miss, with big misses counting extra (square root of the mean squared forecast − observed difference).','0 is perfect; lower is better.','Use this when a few large errors would matter more than many small ones.'],
 ['Bias',1,'Too warm or too cold','Average of forecast − observed. Positive means forecasts run warm; negative, cold.','0 is perfect; closer to 0 is better.','Compare with RMSE. A large bias suggests a possible offset. Check that it persists on later observations.'],
 ['RMSE_prior',2,'Earlier bias by lead','Subtract the station and lead’s average error from the part of the 180-day record before this window.','Lower is better.','A negative reduction means the earlier bias made forecasts worse. Available through 90-day windows.'],
 ['RMSE_recent',1,'Recent training','Fit each lead on the previous 23, 76, 60 or 90 days for a 7, 14, 30 or 90-day score.','Lower is better.','A shorter history can adapt to changes, but the fitted offset can be noisier.'],
 ['RMSE_pool',2,'Earlier bias across leads','Subtract one station offset fitted on earlier samples across supported leads.','Lower is better.','Pooling weights each lead by its earlier sample count.'],
 ['RMSE_bc',2,'Overall error','RMSE after removing each station\'s 180-day average error for that model.','0 is perfect; lower is better.','A diagnostic of systematic offsets. The 180-day mean pools all leads and can include observations being scored.'],
 ['CRPS',2,'Ensemble accuracy','Scores the whole spread of ensemble members against what happened, in °C/°F. For single-run models it equals MAE.','0 is perfect; lower is better.','Use when comparing ensembles (GEFS, ECMWF IFS ENS, ECMWF AIFS ENS) as probability forecasts, since it rewards a spread that is the right width.'],
 ['MAE',2,'Typical miss','Average size of the miss, every miss counted equally.','0 is perfect; lower is better.','Less swayed by a few big busts than RMSE. Use it when you care about ordinary days more than outliers.'],
 ['MAE_bc',2,'Typical miss','MAE after removing each station\'s 180-day average error.','0 is perfect; lower is better.','Dynamical supplies this retrospective value. A new MAE cannot be calculated from bias and RMSE summaries.'],
 ['CRPS_bc',2,'Ensemble accuracy','CRPS after removing each station\'s 180-day average error.','0 is perfect; lower is better.','Compares ensembles once their steady warm or cold offsets are removed.']],
precipitation_surface:[
 ['ETS',1,'Rain/no-rain skill','Equitable threat score: how well wet 6-hour periods (0.1 mm/h or more) were forecast, after removing the hits a random forecast would get.','−1/3 to 1. 0 is no skill, 1 is perfect; higher is better.','Start here. The standard skill score for whether it rains.'],
 ['FrequencyBias',1,'Rains too often or too rarely','Number of forecast wet periods ÷ number of observed wet periods.','1 is perfect. Above 1 forecasts rain too often; below 1, too rarely.','Read it next to ETS. A model can lift ETS by forecasting rain too often, and this shows it.'],
 ['FSS',2,'Spatial fractions · under review','Compares wet fractions in a neighbourhood.','Higher is better.','The archive does not specify the neighbourhood for point stations.'],
 ['HSS',2,'Wet and dry skill','Heidke skill score: credit for correct wet and correct dry forecasts, beyond chance.','−1 to 1. 0 is no skill; higher is better.','Like ETS but also rewards correctly calling dry periods. Useful in dry seasons or climates.'],
 ['Bias',2,'Too wet or too dry','Average forecast − observed rain rate, per day. Positive means too wet overall.','0 is perfect; closer to 0 is better.','Checks whether a model\'s totals run wet or dry over the window.'],
 ['MAE',2,'Rain amount error','Average size of the rain-rate miss, per day.','0 is perfect; lower is better.','Use with care: most 6-hour periods are dry, so smooth forecasts that drizzle a little everywhere can score well here while missing the real storms.'],
 ['CRPS',2,'Ensemble rain accuracy · under review','Scores the distribution of six-hour rain rates.','Lower is better.','Member-level scoring remains unverified.']]};
const gfor=(v,m)=>(GUIDE[v]||[]).find(g=>g[0]===m);
const VARL={temperature_2m:'2-m temperature',precipitation_surface:'precipitation'};
const S={tab:'map',omitted:new Set(),sort:'',desc:false,storm:'',tier:'raw',lmode:'abs',region:'us',_st:null,v:'temperature_2m',m:'MAE',w:90,lead:1,units:'us',ref:'NOAA GFS',mapModel:'NOAA GFS',station:null,shown:new Set(),hover:null,group:'all',scmode:'score'};
let META,STATES,NC={},R=null,VM,W,L;const STC={};const hasSt=()=>!!(R&&!R.conus&&Object.keys(NC).length);

/* ---------- data access ---------- */
const vmIndex=()=>VM.findIndex(([v,m])=>v===S.v&&m===S.m);
function seriesX(obj,model,v,met,w,conv){const a=obj&&obj[model];if(!a)return null;const lay=obj.__f;const vm=lay?lay.vm:VM,ws=lay?lay.windows:W;const i=vm.findIndex(([x,m])=>x===v&&m===met),j=ws.indexOf(w);if(i<0||j<0)return null;const o=(i*ws.length+j)*L.length;
 const out=[];for(let k=0;k<L.length;k++){const x=a[o+k];out.push(x==null||Number.isNaN(x)?NaN:conv?cv(x):x)}return out.some(Number.isFinite)?out:null}
const series=(obj,model)=>seriesX(obj,model,S.v,S.m,S.w,1);
// terrain groups: NC physiographic regions by elevation; elsewhere elevation thirds
function groupsFor(){if(!R||R.conus)return[];const sts=META.stations.filter(s=>s.state===R.abbr&&NC[s.id]);if(sts.length<9)return[];
 const elev=s=>(STI[s.id]&&STI[s.id].elev)??NaN;
 if(R.abbr==='NC')return[['mtn','Mountains (450 m and up)',s=>elev(s)>=450],['pied','Piedmont (90–450 m)',s=>elev(s)>=90&&elev(s)<450],['coast','Coastal Plain (below 90 m)',s=>elev(s)<90]].map(([k,l,f])=>({k,l,ids:sts.filter(f).map(s=>s.id)})).filter(g=>g.ids.length>=3);
 const e=sts.map(elev).filter(Number.isFinite).sort((a,b)=>a-b);if(e.length<9)return[];const t1=e[Math.floor(e.length/3)],t2=e[Math.floor(2*e.length/3)];const r=x=>Math.round(x);
 return[['low',`Lowest third (below ${r(t1)} m)`,s=>elev(s)<t1],['mid',`Middle third (${r(t1)}–${r(t2)} m)`,s=>elev(s)>=t1&&elev(s)<t2],['high',`Highest third (above ${r(t2)} m)`,s=>elev(s)>=t2]].map(([k,l,f])=>({k,l,ids:sts.filter(f).map(s=>s.id)})).filter(g=>g.ids.length>=3)}
const curGroup=()=>S.group==='all'?null:groupsFor().find(g=>g.k===S.group)||null;
const SUPPORT = {};
async function loadSupport(id) {
  if (SUPPORT[id]) return SUPPORT[id];
  const response = await asset('data/support/' + id + '.bin');
  if (!response.ok) throw Error('Missing matched scores for ' + id);
  const data = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json();
  if (data.schema !== 5 || data.digest !== META.statistics_sha256 ||
      JSON.stringify(data.order) !== JSON.stringify(META.order) ||
      !data.minimum || !data.skill || !data.n || !data.samples || !data.eligible ||
      !(id === 'US' ? data.pairs && data.states && ['AK','HI','PR'].every(k=>data.outside?.[k]) : data.stations && data.groups)) {
    throw Error('Mismatched score data for ' + id);
  }
  return SUPPORT[id] = data;
}
const cellIndex = i => (vmIndex()*W.length + W.indexOf(S.w))*L.length + i;
function support(sc) {
  const data = SUPPORT[sc.kind === 'us' ? 'US' : sc.abbr];
  return sc.group ? data?.groups[sc.group.k] : data;
}
function rankable(sc, name, i) {
  if (sc.kind === 'station') return true;
  const j = META.order.indexOf(name), k = cellIndex(i);
  if (sc.group) return !!support(sc)?.eligible[j][k];
  return META.ranked[sc.kind === 'us' ? 'US' : sc.abbr]?.[j][k] === '1';
}
const leadFiles=new Map();
let dataset,fixed,revision=0;
async function leadFile(start){
 if(!leadFiles.has(start)){
   const promise=asset('data/lead/'+start+'.bin').then(async response=>{
     if(!response.ok)throw Error('Missing station file');
     const raw=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json();
     return Verify.check(raw,META,start);
   }).catch(error=>{leadFiles.delete(start);throw error});
   if(leadFiles.size>=13)leadFiles.delete(leadFiles.keys().next().value);
   leadFiles.set(start,promise);
 }
 return leadFiles.get(start);
}
function regionData(file,sc){
 const ids=sc.group?new Set(sc.group.ids):null;
 const indices=META.stations.flatMap((s,i)=>
   (sc.kind==='us'||(sc.kind==='station'?s.id===S.station:ids?ids.has(s.id):s.state===sc.abbr))?[i]:[]);
 return Verify.data(file,META,support(sc),indices,sc.kind==='us');
}
let mainData,footprint;
function fileFor(v,m,w){
 const i=VM.findIndex(([x,y])=>x===v&&y===m);
 if(i<0||!W.includes(w))throw Error('Unknown score');
 return leadFile((i*W.length+W.indexOf(w))*L.length);
}
async function prepare(sc){
 const token=++revision;
 const [file,amount]=await Promise.all([leadFile(cellIndex(0)),S.m==='FrequencyBias'?fileFor(S.v,'MAE',S.w):null]);
 if(token!==revision||!R)return false;
 dataset=regionData(file,sc);
 mainData=Verify.data(file,META,null,dataset.indices,dataset.national);
 footprint=amount?Verify.data(amount,META,null,dataset.indices,dataset.national):mainData;
 const ids=models(sc).map(m=>m.id);
 if(skillable())ids.push('Climatology');
 fixed=Verify.cohort(dataset,ids);
 return true;
}
function paired(sc,model,ref,i,indices){
 if(model===ref)return null;
 const p=Verify.paired(dataset,model,ref,i,indices);
 return p?{...p,value:cv(p.value),reference:cv(p.reference)}:null;
}
const unitText=p=>num(p.units)+(dataset.national?' states':' climate divisions');
const fixedSeries=id=>L.map(d=>fixed.rows[id]?.[d]?cv(fixed.rows[id][d].value):NaN);
async function loadStations(abbr){if(STC[abbr])return STC[abbr];const d=await asset(`data/st/${abbr}.json`).then(r=>{if(!r.ok)throw new Error(abbr);return r.json()});
 const support = await loadSupport(abbr);
 if(d.digest!==support.digest||JSON.stringify(d.vm)!==JSON.stringify(META.vm)||JSON.stringify(d.scale)!==JSON.stringify(META.scale))throw Error("Mixed station data for "+abbr);
 const lay={vm:d.vm,windows:d.windows},per=d.windows.length*d.leads.length,out={};
 for(const[sid,ms]of Object.entries(d.s)){const o={__f:lay};for(const[m,str]of Object.entries(ms)){const parts=str.split(','),arr=new Float64Array(parts.length);for(let i=0;i<parts.length;i++){const sc=d.scale[Math.floor(i/per)];arr[i]=parts[i]===''?NaN:+parts[i]/sc}o[m]=arr}out[sid]=o}
 for (const [id,row] of Object.entries(out)) {
   row.__counts = {}; row.__skill = {}; row.__flags={};
   for (const [j,[counts,flags,skill]] of Object.entries(support.stations[id])) {
     row.__counts[j] = counts.split(',').map(x=>x==='' ? -1 : +x);
     row.__skill[j] = skill; row.__flags[j]=flags;
   }
 }
 return STC[abbr]=out}
function cv(x){if(S.units!=='us'||!MET[S.m].u)return x;return S.v==='temperature_2m'?x*1.8:x/25.4}
function unit(){if(!MET[S.m].u)return'';return S.v==='temperature_2m'?(S.units==='us'?' °F':' °C'):(S.units==='us'?' in/day':' mm/day')}
const dec=()=>2;
const fmt=v=>Number.isFinite(v)?(S.m==='Bias'&&v>0?'+':'')+v.toFixed(dec()):'—';
function covers(model,scope){return !!MSI[model]}
function scope(){if(S.station&&NC[S.station])return{kind:'station',obj:NC[S.station],name:stName(S.station)};if(R&&R.conus)return{kind:'us',obj:STATES.US,name:'the U.S.'};const a=REG[S.region].abbr,g=curGroup();
 if(g)return{kind:'state',abbr:a,obj:SUPPORT[a].groups[g.k].scores,name:`${REG[S.region].name}'s ${g.l.replace(/ \(.*\)/,'').toLowerCase()}`,group:g};return{kind:'state',abbr:a,obj:STATES[a],name:REG[S.region].name}}
const models=sc=>MS.filter(m=>META.registry[m.id]?.enabled&&S.shown.has(m.id)&&covers(m.id,sc)&&series(sc.obj,m.id));
const dist=v=>{const c=MET[S.m];if(!Number.isFinite(v))return Infinity;return c.b==='lower'?v:c.b==='higher'?-v:Math.abs(v-c.r)};
const STI={};const stName=id=>STI[id]?`${STI[id].name} (${id})`:id;

/* ---------- geometry: U.S. Census boundaries (us-atlas, ISC) drawn with d3-geo ---------- */
let TOPO=null;
async function loadTopo(){if(!TOPO)TOPO=await asset('geo/us-counties-10m.json').then(r=>{if(!r.ok)throw new Error('geo');return r.json()});return TOPO}
function prep(reg){const T=TOPO;
 if(reg.conus){const feats=topojson.feature(T,T.objects.states).features.filter(f=>FIPS2AB[f.id]&&STATES[FIPS2AB[f.id]]);
  return{...reg,feats,inner:topojson.mesh(T,T.objects.states,(a,b)=>a!==b&&FIPS2AB[a.id]&&FIPS2AB[b.id]),outline:{type:'FeatureCollection',features:feats},stations:[]}}
 const fips=AB2FIPS[reg.abbr],gs=T.objects.counties.geometries.filter(g=>g.id.slice(0,2)===fips),col={type:'GeometryCollection',geometries:gs};
 const sg=T.objects.states.geometries.find(g=>g.id===fips);if(!sg||!gs.length)return{...reg,feats:[],stations:[]};
 return{...reg,feats:topojson.feature(T,col).features,outline:topojson.feature(T,sg),inner:topojson.mesh(T,col,(a,b)=>a!==b),stations:META.stations.filter(s=>s.state===reg.abbr)}}
// Albers (with Alaska and Hawaii insets) for the U.S.; for a state, a conformal conic on its own latitudes.
// Fitted to the width; the height follows the state's shape, capped for tall states.
function fitProj(R,W0,pad){let p;
 if(R.conus)p=d3.geoAlbersUsa();
 else{const b=d3.geoBounds(R.outline);let x0=b[0][0],x1=b[1][0];const y0=b[0][1],y1=b[1][1];if(x1<x0)x1+=360;const lon0=((x0+x1)/2+540)%360-180,dy=y1-y0;
  p=d3.geoConicConformal().parallels([y0+dy/6,y1-dy/6]).rotate([-lon0,0])}
 const w=Math.max(50,W0-2*pad);p.fitWidth(w,R.outline);let bb=d3.geoPath(p).bounds(R.outline),H=Math.ceil(bb[1][1]-bb[0][1]);
 const maxH=Math.round(W0*1.05);if(H>maxH){p.fitSize([w,maxH],R.outline);H=maxH;bb=d3.geoPath(p).bounds(R.outline)}
 const t=p.translate();p.translate([t[0]+pad+(w-(bb[1][0]-bb[0][0]))/2-bb[0][0],t[1]+pad+(H-(bb[1][1]-bb[0][1]))/2-bb[0][1]]);
 return{proj:p,path:d3.geoPath(p),W:W0,H:H+2*pad}}
const countyName=(f,ab)=>{const n=f.properties.name;if(ab==='LA')return n+' Parish';if(ab==='AK')return n;if(ab==='VA'&&+f.id.slice(2)>=500)return n+' (city)';return n+' County'};

/* ---------- colour scales ---------- */
const SEQ=['#cce3fd','#9dc8f7','#6aabf1','#338ced','#2370cd','#1757ac','#0e3d7e'];
const DIVT=['#1757ac','#519ced','#b6d5f8','MID','#f8c1c1','#ec4647','#a3191a'];
const DIVP=['#8c510a','#d8b365','#f1e2bd','MID','#bde6df','#35978f','#01665e'];
function scaleFor(vals){const f=vals.filter(Number.isFinite).sort((a,b)=>a-b);if(!f.length)return null;const q=p=>f[Math.min(f.length-1,Math.floor(p*(f.length-1)))];const mid=getComputedStyle(probe).color;
 if(MET[S.m].b==='target'){const r=MET[S.m].r,span=Math.max(Math.abs(q(.05)-r),Math.abs(q(.95)-r))||1,cols=(S.v==='temperature_2m'?DIVT:DIVP).map(c=>c==='MID'?midColor():c),edges=[-1,-.6,-.2,.2,.6,1].map(t=>r+t*span);
  return{cols,edges,col:v=>{if(!Number.isFinite(v))return null;let i=0;while(i<edges.length&&v>=edges[i])i++;return cols[i]},lo:r-span,hi:r+span,div:1}}
 let lo=q(.05),hi=q(.95);if(hi-lo<1e-9){lo-=.5;hi+=.5}const n=SEQ.length,edges=[...Array(n-1)].map((_,i)=>lo+(i+1)*(hi-lo)/n),cols=isDark()?[...SEQ].reverse():SEQ;
 return{cols,edges,col:v=>{if(!Number.isFinite(v))return null;let i=0;while(i<edges.length&&v>=edges[i])i++;return cols[i]},lo,hi}}
function isDark(){probe.style.color='var(--bg)';const m=getComputedStyle(probe).color.match(/[\d.]+/g)||[255];return(+m[0]+ +m[1]+ +m[2])<300}
const probe=document.createElement('i');probe.style.display='none';document.body.appendChild(probe);
const midColor=()=>{probe.style.color='var(--mid)';return getComputedStyle(probe).color};

/* ---------- map ---------- */
function drawMap(){const el=$('#map');if(!R)return;if(!R.feats||!R.feats.length){el.innerHTML='<p class="msg">The map could not load. Switch to Scorecard to see the scores.</p>';return}
 const W0=el.clientWidth||800,G=fitProj(R,W0,6),path=G.path,proj=G.proj,H0=G.H;
 const mm=S.mapModel,fills=new Map();let vals=[];
 if(R.conus){for(const f of R.feats){const a=FIPS2AB[f.id];const se=a&&series(STATES[a],mm);const v=se?se[S.lead]:NaN;fills.set(f.id,v);vals.push(v)}}
 else if(hasSt()){for(const st of R.stations){const se=series(NC[st.id],mm);st.v=se?se[S.lead]:NaN;vals.push(st.v)}}
 const scl=scaleFor(allVals())||scaleFor(vals),grp=curGroup();
 let h=`<svg viewBox="0 0 ${W0} ${H0}" role="img" aria-label="Map of ${esc(R.label||R.name)}">`;
 R.feats.forEach((f,i)=>{const v=fills.get(f.id),c=R.conus&&scl?scl.col(v):null;h+=`<path class="f" data-i="${i}" d="${path(f)}"${c?` style="fill:${c}"`:''}/>`});
 h+=`<path class="mesh" d="${path(R.inner)||''}"/>`+(R.conus?'':`<path class="outline" d="${path(R.outline)||''}"/>`);
 if(!R.conus){for(const st of R.stations){const xy=proj([st.lon,st.lat]);if(!xy)continue;const[x,y]=xy,c=hasSt()&&scl?scl.col(st.v):null;
  const dim=grp&&!grp.ids.includes(st.id)?';opacity:.25':'',on=S.station===st.id||S.hover===st.id;
  h+=`<circle class="st${on?' on':''}" data-id="${esc(st.id)}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${S.station===st.id?8:6}" style="fill:${c||'var(--mute)'}${dim}"/>`}}
 el.innerHTML=h+'</svg>';
 el.querySelectorAll('circle').forEach(c=>{c.onpointermove=e=>stationTip(c.dataset.id,e);c.onpointerleave=hideTip;c.onclick=()=>{if(NC[c.dataset.id]){S.station=S.station===c.dataset.id?null:c.dataset.id;renderAll()}}});
 el.querySelectorAll('path.f').forEach(p=>{const f=R.feats[+p.dataset.i];p.onpointermove=e=>{if(R.conus){const a=FIPS2AB[f.id];const rows=a&&STATES[a]?models({kind:'state',abbr:a,obj:STATES[a]}).map(m=>[m,series(STATES[a],m.id)[S.lead]]).filter(r=>Number.isFinite(r[1])).sort((x,y)=>dist(x[1])-dist(y[1])):[];
   showTip(`<b>${esc(f.properties.name)}</b>`+(rows.length?`<div style="margin-top:4px">${esc(MET[S.m].l)}, day ${S.lead}</div>`:'')+rows.map(([m,v])=>`<div class="k"><span>${esc(modelLabel(m))}</span><span>${fmt(v)} · ${sampleText(coverage({kind:"state",abbr:a},m.id))}</span></div>`).join(''),e.clientX,e.clientY)}else showTip(`<b>${esc(countyName(f,R.abbr))}</b>`,e.clientX,e.clientY)};p.onpointerleave=hideTip;
  if(R.conus)p.onclick=()=>{const a=FIPS2AB[f.id];if(a&&REG[a.toLowerCase()])setRegion(a.toLowerCase())}});
 // legend
 const mn=MSI[mm]?modelLabel(MSI[mm]):mm,shown=R.conus?'state averages':hasSt()?'each station':'';
 $('#maplegend').innerHTML=scl&&shown?`<div class="note">${esc(mn)} · ${esc(MET[S.m].l)}${esc(unit())} · day ${S.lead} · ${esc(shown)}</div><div class="ramp">${scl.cols.map(c=>`<i style="background:${c}"></i>`).join('')}</div><div class="rlab"><span>${fmt(scl.lo)}</span><span>${scl.div?(MET[S.m].r===0?'0':'1'):''}</span><span>${fmt(scl.hi)}</span></div><p class="note">${legendWords()}</p>`:`<p class="note">${R.conus||hasSt()?'No scores for this model at this lead day. Try another model, lead day or window.':'Station scores for this state did not load. Open Scorecard for the state average.'}</p>`;
 $('#maptitle').textContent=R.conus?'State averages':'ASOS stations';
 $('#mapnote').textContent=R.conus?'Click a state to open it.':`${vals.filter(Number.isFinite).length} of ${R.stations.length} stations have a ${mn} score. Select a station to inspect it.`}
function allVals(){const out=[];const mods=MS.filter(m=>(S.shown.has(m.id)&&!m.base)||m.id===S.mapModel);
 if(R.conus){for(const a of Object.keys(STATES))if(a!=='US')for(const m of mods){const se=series(STATES[a],m.id);if(se)out.push(se[S.lead])}}
 else if(hasSt()){for(const id of Object.keys(NC))for(const m of mods){const se=series(NC[id],m.id);if(se)out.push(se[S.lead])}}
 return out}
function legendWords(){const c=MET[S.m];if(c.b==='target'){if(S.m==='Bias')return S.v==='temperature_2m'?'Blue: forecasts too cold. Red: too warm. Grey: close to unbiased.':'Brown: forecasts too dry. Teal: too wet. Grey: close to unbiased.';return'Brown: forecasts rain too rarely. Teal: too often. Grey: about right (1).'}
 const w=isDark()?'Paler':'Darker';return c.b==='lower'?w+' is a larger error. The scale is shared by every model, so switching models compares like with like.':w+' is more skill. The scale is shared by every model.'}
function stationTip(id,e){const sc={kind:'station',obj:NC[id]};const st=STI[id];
 const rows=NC[id]?models(sc).map(m=>[m,series(NC[id],m.id)[S.lead]]).filter(r=>Number.isFinite(r[1])).sort((a,b)=>dist(a[1])-dist(b[1])):[];
 showTip(`<b>${esc(stName(id))}</b><div>${esc(st&&st.county?st.county+(st.state==='LA'?' Parish':st.state==='AK'?'':' County'):'')}</div>`+(rows.length?`<div style="margin-top:4px">${esc(MET[S.m].l)}, day ${S.lead}</div>`+rows.map(([m,v])=>`<div class="k"><span>${esc(modelLabel(m))}</span><span>${fmt(v)} · ${sampleText(coverage(sc,m.id))}</span></div>`).join(''):''),e.clientX,e.clientY)}
function showTip(h,x,y){tip.innerHTML=h;tip.style.display='block';const r=tip.getBoundingClientRect();tip.style.left=Math.max(8,Math.min(innerWidth-r.width-8,x+14))+'px';tip.style.top=Math.max(8,y-r.height-12)+'px'}
function hideTip(){tip.style.display='none'}

/* ---------- scorecard, charts ---------- */
// Loss differences remain defined even for a zero chance reference.
const difference=(v,r)=>Number.isFinite(v)&&Number.isFinite(r)?dist(v)-dist(r):NaN;
function shade(direction){
 if(!Number.isFinite(direction))return [null,null];
 return direction===0?['var(--mid)',null]:[direction<0?'#cce3fd':'#fcd3d3','#111'];
}
// Fixed percentage stops keep the same win rate comparable across views.
const WIN_STOPS=[
 [0,[139,24,49]], [25,[210,66,65]], [40,[248,165,145]],
 [50,[243,244,246]],
 [60,[147,200,247]], [75,[44,119,198]], [100,[17,60,126]]
];
const winRamp=WIN_STOPS.map(([pct,rgb])=>`rgb(${rgb}) ${pct}%`).join(',');
function winShade(wins,n){
 const pct=100*wins/n;
 const i=WIN_STOPS.findIndex(([stop],j)=>j>0&&pct<=stop);
 const [lo,a]=WIN_STOPS[i-1],[hi,b]=WIN_STOPS[i];
 const rgb=a.map((v,j)=>Math.round(v+(b[j]-v)*(pct-lo)/(hi-lo)));
 return [`rgb(${rgb})`,contrastInk(rgb)];
}
function contrastInk(rgb){
 // Choose the higher-contrast ink for the actual interpolated background.
 const [r,g,blue]=rgb.map(v=>v<=10?v/3294.6:((v/255+.055)/1.055)**2.4);
 const luminance=.2126*r+.7152*g+.0722*blue;
 return luminance+.05>Math.sqrt(.05*1.05)?'#000':'#fff';
}
const swatch=m=>`<svg width="22" height="10" aria-hidden="true"><line x1="1" x2="21" y1="5" y2="5" stroke="var(${m.c})" stroke-width="3" stroke-dasharray="${m.d}" stroke-linecap="${m.d?'butt':'round'}"/></svg>`;
function renderScores(){const sc=scope(),ms=models(sc).filter(m=>fixed.rows[m.id]),ref=ms.find(m=>m.id===S.ref)||ms[0];
 if(ref)S.ref=ref.id;
 $('#ref').innerHTML=ms.map(m=>`<option value="${esc(m.id)}"${ref&&m.id===ref.id?' selected':''}>${esc(modelLabel(m))}</option>`).join('');
 const su=sc.kind!=='station'&&support(sc);
 if(!su)S.scmode='score';
 $('#scmode [data-s=win]').disabled=!su;
 $('#scmode [data-s=win]').setAttribute?.('aria-pressed',S.scmode==='win');
 $('#scmode [data-s=score]').setAttribute?.('aria-pressed',S.scmode==='score');
 const compare=(m,i)=>su&&ref&&m!==ref ? paired(sc,m.id,ref.id,i,fixed.indices) : null;
 $('#scnote').textContent=MET[S.m].l+unit()+' · '+sc.name+' · '+countText(fixed)+' fixed across leads. '+ (S.scmode==='win'?
  'Share of paired stations where the model improved on the reference. Ties stay in the denominator.':
  su?'Shading uses station-weighted geographic units. Hover for scores and sample counts.':
  'One station. Shading shows differences only.')+
  (isChance()?' Climatology is the chance reference (0 by definition).':'');
 const rv=ref?fixedSeries(ref.id):[];
 $('#sc').innerHTML=`<thead><tr><th>Model</th>${L.map(d=>`<th>Day ${d}</th>`).join('')}</tr></thead><tbody>${ms.map(m=>{const vs=fixedSeries(m.id);
  return`<tr${m.base?' class="baserow"':''}><td>${swatch(m)} ${esc(modelLabel(m))}</td>${vs.map((v,i)=>{const tst=compare(m,i);if(su&&m!==ref&&S.scmode==='win')v=tst?.value;if(!Number.isFinite(v))return`<td class="v na${i===S.lead?' cur':''}" data-i="${i}" tabindex="0" title="${esc(coverage(sc,m.id,i).reason||naWhy(m,i))}">—</td>`;const direction=tst?.direction??(m===ref?NaN:Math.sign(difference(v,rv[i])));
   const [bg,fg]=shade(direction);
   const t=m===ref?'Reference on the fixed set':tst?
     (direction===0?'Inconclusive':'Consistent advantage for '+(direction<0?modelLabel(m):modelLabel(ref))+' across '+unitText(tst)):'Single station';
   if(S.scmode==='win'){if(m===ref)return`<td class="v${i===S.lead?' cur':''}" tabindex="0" data-i="${i}" title="reference">ref</td>`;const wr=tst;if(!wr||wr.n<3)return`<td class="v na${i===S.lead?' cur':''}" data-i="${i}" tabindex="0">—</td>`;
    const [fill,ink]=winShade(wr.w,wr.n);
    const detail=`Better than ${modelLabel(ref)} at ${num(wr.w)} of ${sampleText(wr)} · reference ${num(wr.referenceSamples)} samples`;
    return`<td class="v win${i===S.lead?' cur':''}" tabindex="0" data-i="${i}" title="${esc(detail)}" style="background:${fill};color:${ink}">${(wr.p*100).toFixed(2)}%</td>`}
   const partial=su&&!m.base&&!rankable(sc,m.id,i);
   const count=tst||fixed.rows[m.id][i];
   const supportText=' · '+sampleText(count)+(tst?' · paired '+modelLabel(ref)+' '+fmt(tst.reference)+' · '+num(tst.referenceSamples)+' samples':'');
   return`<td class="v${i===S.lead?' cur':''}" data-i="${i}" tabindex="0" title="${esc(t+supportText)}" style="${bg?'background:'+bg+';':''}${fg?'color:'+fg:''}">${fmt(v)}${partial?'<small>partial</small>':''}</td>`}).join('')}</tr>`}).join('')}</tbody>`;
 // Keep the selected day visible behind the pinned model column.
 const table=$('#sc'),scroll=table.parentElement,cell=table.querySelector('td.cur');
 if(scroll&&cell){
   const fixed=table.querySelector('th').offsetWidth,box=scroll.getBoundingClientRect(),col=cell.getBoundingClientRect();
   if(col.right>box.right||col.left<box.left+fixed)scroll.scrollLeft+=col.left-box.left-fixed-(scroll.clientWidth-fixed-col.width)/2;
 }
 if(S.scmode==='win')$('#sclegend').innerHTML=`<div class="winScale" role="img" aria-label="Win rate from 0% in red through 50% in grey to 100% in blue">
   <div class="winRamp" style="background:linear-gradient(to right,${winRamp})"></div>
   <div class="winTicks"><span>0%</span><span>25%</span><span>50%</span><span>75%</span><span>100%</span></div></div>`;
 else $('#sclegend').textContent=
   su?'Blue indicates a consistent advantage. Grey is inconclusive. Red indicates a consistent disadvantage.':'Blue indicates lower loss. Grey marks ties. Red indicates higher loss.';
 $('#leg1').innerHTML=ms.map(m=>`<span>${swatch(m)}${esc(modelLabel(m))}</span>`).join('');
 $('#ltitle').textContent=`${MET[S.m].l} by lead day · n=${num(fixed.n)}`;
 const excluded=fixed.excluded.map(id=>Verify.displayName(META.registry[id].label));
 $('#cohort').textContent=(fixed.n?'Fixed stations across all leads. Products need 90% coverage at every available lead.':'No shared stations for this selection.')+
   (excluded.length?' Partial coverage excluded from curves · '+excluded.join(', ')+'. See paired experiments for regional comparisons.':'');
 const c=MET[S.m],relv=S.lmode==='rel'&&ref;
 if(S.lmode==='skill'){const cl=fixed.rows.Climatology;$('#lnote').textContent=!skillable()?`${MET[S.m].l} is ${S.m==='Bias'||S.m==='FrequencyBias'?'a bias, not an error':'already a skill score (0 = no better than chance)'}, so a skill-vs-climatology view doesn't apply. Switch to RMSE, MAE or CRPS.`:!cl?'No climatology scores for this view.':`Skill vs climatology: 1 − ${/RMSE/.test(S.m)?'MSE ÷ climatology MSE':MET[S.m].l+' ÷ climatology '+MET[S.m].l}, as a percent. 0% is no better than forecasting the normal; 100% is perfect. Click a point to jump to that lead day.`;
  lineChart($('#leadfig'),{x:L.map(d=>'Day '+d),series:skillable()&&cl?ms.filter(m=>m.id!=='Climatology').map(m=>({name:modelLabel(m),id:m.id,c:m.c,d:m.d,vals:skillSeries(sc.obj,m.id)})):[],cur:S.lead,pick:i=>setLead(i),ref:0,lo0:false,fmt:v=>Number.isFinite(v)?v.toFixed(2)+'%':'—',asc:0,desc:1});return}
 $('#lnote').textContent=relv?`Difference in ${MET[S.m].l}${unit()} loss from ${modelLabel(ref)} at each lead day. Below 0 is better, above 0 is worse. Click a point to jump to that lead day.`:'Click a point to jump to that lead day.';
 lineChart($('#leadfig'),relv?{x:L.map(d=>'Day '+d),series:ms.map(m=>({name:modelLabel(m),id:m.id,c:m.c,d:m.d,vals:fixedSeries(m.id).map((v,i)=>difference(v,rv[i]))})),cur:S.lead,pick:i=>setLead(i),ref:0,lo0:false,fmt:v=>Number.isFinite(v)?(v>0?'+':'')+v.toFixed(2):'—',asc:1}
  :{x:L.map(d=>'Day '+d),series:ms.map(m=>({name:modelLabel(m),id:m.id,c:m.c,d:m.d,vals:fixedSeries(m.id)})),cur:S.lead,pick:i=>setLead(i),ref:c.b==='target'||c.b==='higher'?c.r:null,lo0:c.b!=='target'})}
const skillable=()=>['RMSE','MAE','CRPS'].includes(S.m);
function skillSeries(obj,model){
 return L.map(d=>{
   const a=fixed.rows[model]?.[d],b=fixed.rows.Climatology?.[d];
   return a&&b?.terms?100*(1-a.terms/b.terms):NaN;
 });
}
const num=n=>Number(n).toLocaleString('en-US');
function coverage(sc,id,i=S.lead,w=S.w,metric=S.m){
 const j=META.order.indexOf(id);
 const v=VM.findIndex(([x,m])=>x===S.v&&m===metric);
 const k=(v*W.length+W.indexOf(w))*L.length+i;
 if(sc.kind==='station'){
   const samples=sc.obj?.__counts[j]?.[k];
   return {n:Number.isFinite(sc.obj?.[id]?.[k])?1:0,samples,reason:META.status_codes[sc.obj?.__flags[j]?.[k]]};
 }
 const z=support(sc)??SUPPORT.US?.states[sc.abbr];
 return {n:z?.n[j]?.[k]??0,samples:z?.samples[j]?.[k]};
}
const countText=c=>num(c.n)+(c.n===1?' station':' stations');
const sampleText=c=>countText(c)+(c.samples>=0?' · '+num(c.samples)+' samples':'');
const scoreWithN=(v,c)=>`<span title="${esc(sampleText(c))}">${fmt(v)}<small>n=${num(c.n)}</small></span>`;
function domain(sc,id,i=S.lead){
 if(sc.kind!=='us'||!id)return sc.name;
 const j=META.order.indexOf(id), k=cellIndex(i);
 const outside=SUPPORT.US.outside;
 const extra=['AK','HI','PR'].filter(a=>outside[a][j][k]>0);
 return extra.length?'U.S. sample including '+extra.join(' and '):'CONUS';
}
function renderHead(){
 const token=revision,sc=scope();
 Dashboard.render({...S,contrastInk,sync:writeURL,meta:META,scope:sc,metrics:MET,ds:mainData,footprint,screened:dataset,
   read:async(v,m,screen=false)=>{
     const file=await fileFor(v,m,S.w);
     if(token!==revision)return null;
     return Verify.data(file,META,screen?support(sc):null,dataset.indices,dataset.national);
   },current:()=>token===revision});
}
function fillGroups(){const gs=groupsFor();$('#groupwrap').style.display=gs.length?'':'none';if(!gs.find(g=>g.k===S.group))S.group='all';
 $('#group').innerHTML=`<option value="all">All stations</option>`+gs.map(g=>`<option value="${g.k}"${g.k===S.group?' selected':''}>${esc(g.l)} · ${g.ids.length}</option>`).join('')}
function renderDeep(){if(!META||!R)return;const sc=scope(),ms=models(sc).filter(m=>!m.base);
 $('#deepnote').textContent=`For ${sc.name}, ${VARL[S.v]}, last ${S.w} days.`;
 // skill horizon
 const normal=fixed.rows.Climatology;
 $('#hz').parentElement.hidden=!skillable()||!normal;
 $('#hznote').textContent='Last consecutive day from Day 0 with at least 50% '+(S.m==='RMSE'?'MSE':S.m)+' skill against climatology. A plus marks the last available lead. Smoothing can help MSE at longer leads.';
 const hz=ms.map(m=>[m,Verify.horizon(fixed.rows[m.id],normal)]).filter(r=>r[1]).sort((a,b)=>b[1].d-a[1].d);
 $('#hz').innerHTML=hz.map(([m,h])=>{
   const c=fixed.rows[m.id][Math.max(0,h.d)];
   const label=h.d<0?'below 50%':'Day '+h.d+(h.d===h.last?'+':'');
   return `<div class="r" title="${esc(sampleText(c))}"><span>${esc(modelLabel(m))}<small>n=${num(c.n)}</small></span><div class="t" style="--c:var(${m.c})"><i style="width:${(h.d+1)/L.length*100}%"></i></div><b>${label}</b></div>`;
 }).join('');
 // recent vs long-term
 $('#deepnote').parentElement.hidden=prior();
 const w1=30,w2=180;const rcRows=ms.map(m=>{const a=seriesX(sc.obj,m.id,S.v,S.m,w1,1),b=seriesX(sc.obj,m.id,S.v,S.m,w2,1);return[m,a&&a[S.lead],b&&b[S.lead]]}).filter(r=>Number.isFinite(r[1])&&Number.isFinite(r[2]));
 $('#rcnote').textContent=rcRows.length?`${MET[S.m].l} at day ${S.lead} over the last 30 days against the last 180. Negative changes mean lower loss recently. The windows overlap and station sets may differ.`:'Needs both 30- and 180-day scores for this view.';
 $('#rc').innerHTML=rcRows.length?`<thead><tr><th>Model</th><th>30 days</th><th>180 days</th><th>Change</th></tr></thead><tbody>${rcRows.map(([m,a,b])=>{const d=difference(a,b);
  return`<tr><td>${swatch(m)} ${esc(modelLabel(m))}</td><td>${scoreWithN(a,coverage(sc,m.id,S.lead,30))}</td><td>${scoreWithN(b,coverage(sc,m.id,S.lead,180))}</td><td>${d.toFixed(2)}</td></tr>`}).join('')}</tbody>`:'';
 // These two published metrics may have different station sets.
 const ens=ms.filter(m=>m.ens&&!corrected()&&MET[S.m].u&&S.m!=='Bias').map(m=>[m,...['CRPS','MAE'].map(metric=>
   seriesX(sc.obj,m.id,S.v,metric,S.w,1)?.[S.lead])]).filter(([,c,a])=>Number.isFinite(c)&&Number.isFinite(a));
 $('#en').parentElement.hidden=!ens.length;
 $('#ennote').textContent=`Day ${S.lead} · CRPS scores the distribution and MAE scores its mean. Coverage can differ between columns.`;
 $('#en').innerHTML=ens.length?`<table><thead><tr><th>Ensemble</th><th>CRPS</th><th>MAE</th></tr></thead><tbody>${ens.map(([m,c,a])=>
   `<tr><td>${esc(modelLabel(m))}</td><td>${scoreWithN(c,coverage(sc,m.id,S.lead,S.w,'CRPS'))}</td><td>${scoreWithN(a,coverage(sc,m.id,S.lead,S.w,'MAE'))}</td></tr>`
 ).join('')}</tbody></table>`:'';
}
/* ---------- storm case study (gridded MRMS vs models) ---------- */
const PB=[0.01,0.03,0.05,0.1,0.15,0.2,0.25,0.4,0.5,0.6,0.75,0.9,1,1.25,1.5,1.75,2,2.5,3,3.5,4,5,6,8];
const PC=['#d6d6d6','#b5b5b5','#8f8f8f','#c3f7bd','#97ec8f','#62d95c','#2fbd3a','#14a020','#1263d1','#2b84ee','#56a8f5','#93cdf9','#fffcc8','#fff09a','#ffd966','#ffbd3d','#ff9a00','#ff5a00','#ff2a00','#d40b00','#a80000','#7a0000','#6b3a2e','#9c6b5e'];
const DB=[-2,-1,-.5,-.25,-.1,.1,.25,.5,1,2],DC=['#543005','#8c510a','#bf812d','#dfc27d','#f6e8c3',null,'#c7eae5','#80cdc1','#35978f','#01665e','#003c30'];
let CASES=null,CASE=null,caseMode='total';const CASEC={};
async function loadCase(id){if(CASEC[id])return CASEC[id];const d=await asset(`data/case/${id}.json`).then(r=>{if(!r.ok)throw 0;return r.json()});
 const dec=g=>g&&({...g,a:Float32Array.from(g.v.split(','),x=>+x<0?NaN:+x/10)});d.fields.forEach(f=>{f.grid=dec(f.grid);f.fine=dec(f.fine);f.p1in=dec(f.p1in)});return CASEC[id]=d}
const inch=mm=>mm/25.4,pcol=mm=>{const x=inch(mm);if(!(x>=PB[0]))return null;let b=0;while(b<PB.length-1&&x>=PB[b+1])b++;return PC[b]};
const dcol=mm=>{if(!Number.isFinite(mm))return null;const x=inch(mm);let b=0;while(b<DB.length&&x>=DB[b])b++;return DC[b]||midColor()};
function corners(g,proj){const c=new Float32Array((g.nlat+1)*(g.nlon+1)*2);let k=0;for(let i=0;i<=g.nlat;i++)for(let j=0;j<=g.nlon;j++){const p=proj([g.lon_w+(j-.5)*g.d,g.lat_n-(i-.5)*g.d])||[NaN,NaN];c[k++]=p[0];c[k++]=p[1]}return c}
function caseMask(g){if(g._mask)return g._mask;const m=new Uint8Array(g.nlat*g.nlon);for(let i=0;i<g.nlat;i++)for(let j=0;j<g.nlon;j++)m[i*g.nlon+j]=d3.geoContains(caseRegion.outline,[g.lon_w+j*g.d,g.lat_n-i*g.d])?1:0;return g._mask=m}
let caseRegion;
async function renderCase(){
 const token=revision,sec=$('#case'),note=$('#caseStatus');
 sec.hidden=true;note.hidden=false;
 note.textContent='Loading storm observations…';
 try{
   if(!CASES)CASES=await asset('data/case/index.json').then(r=>{if(!r.ok)throw Error('Storm index');return r.json()});
   if(token!==revision||S.tab!=='cases')return;
   if(!CASES.length){note.textContent='No storm case studies are available.';return}
   const want=CASES.find(c=>c.id===S.storm)||CASES.find(c=>c.state===R.abbr)||CASES[0];
   const study=await loadCase(want.id);
   if(token!==revision||S.tab!=='cases')return;
   CASE={...study,fields:study.fields.map(f=>({...f,label:Verify.displayName(f.label)}))};
   caseRegion=prep(REG[want.state.toLowerCase()]);
   if(!caseRegion.outline)throw Error('Storm geography');
   const pick=$('#casepick');
   pick.innerHTML=CASES.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
   pick.parentElement.style.display=CASES.length>1?'':'none';pick.value=want.id;
   $('#caseArea').textContent='How each model did over '+caseRegion.name;
   $('#title').textContent=caseRegion.name+' · Storm precipitation';
   note.hidden=true;sec.hidden=false;
 }catch(error){
   if(token===revision&&S.tab==='cases')note.textContent='The storm data could not load. Reload to try again.';
   return;
 }
 $('#casetitle').textContent=`${CASE.window_local}`;
 $('#casenote').textContent=`Total precipitation for the ${CASE.name.split(' · ')[0]} storm, from NOAA MRMS radar-and-gauge analysis and each model's run issued before it began (${CASE.fields.slice(1).map(f=>f.label+' '+f.init).join(', ')}). Ensembles show the mean of their ${CASE.fields.filter(f=>f.members>1).map(f=>f.members).join(' and ')} members. Models are on their 0.25° grids; MRMS is shown at 0.05°.`;
 const wall=$('#casewall');if(wall.dataset.id!==CASE.id){wall.dataset.id=CASE.id;wall.innerHTML=CASE.fields.map((f,i)=>`<div class="pan"><h3>${esc(f.label)} <small>${f.kind==='obs'?'· analysis':'· '+esc(f.init)}</small></h3><canvas data-k="${i}"></canvas></div>`).join('');
  wall.querySelectorAll('canvas').forEach(c=>{c.onpointermove=caseHover;c.onpointerleave=hideTip})}
 drawCase();caseTable()}
function drawCase(){if(S.tab!=='cases'||!CASE||$('#case').hidden||!caseRegion||!caseRegion.outline)return;const dpr=Math.min(2,devicePixelRatio||1),mr=CASE.fields[0].grid;
 const land=(probe.style.color='var(--land)',getComputedStyle(probe).color),bord=(probe.style.color='var(--border)',getComputedStyle(probe).color),ink=(probe.style.color='var(--ink)',getComputedStyle(probe).color);
 $$('#casewall canvas').forEach(c=>{const f=CASE.fields[+c.dataset.k],W0=c.clientWidth;if(!W0)return;const G=fitProj(caseRegion,W0,6);c.style.height=G.H+'px';c.width=W0*dpr;c.height=G.H*dpr;c._G=G;
  const ctx=c.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W0,G.H);
  const outline=new Path2D(G.path(caseRegion.outline)),inner=new Path2D(G.path(caseRegion.inner)||'');
  ctx.save();ctx.fillStyle=land;ctx.fill(outline);ctx.clip(outline);
  const diff=caseMode==='diff'&&f.kind==='model',g=f.kind==='obs'&&f.fine?f.fine:f.grid,key='c'+W0+caseRegion.abbr;if(!g[key])g[key]=corners(g,G.proj);const cc=g[key],nc=g.nlon+1;
  for(let i=0;i<g.nlat;i++)for(let j=0;j<g.nlon;j++){const v=g.a[i*g.nlon+j],col=diff?dcol(v-mr.a[i*g.nlon+j]):pcol(v);if(!col)continue;
   const p=(a,b)=>2*(a*nc+b);ctx.beginPath();ctx.moveTo(cc[p(i,j)],cc[p(i,j)+1]);ctx.lineTo(cc[p(i,j+1)],cc[p(i,j+1)+1]);ctx.lineTo(cc[p(i+1,j+1)],cc[p(i+1,j+1)+1]);ctx.lineTo(cc[p(i+1,j)],cc[p(i+1,j)+1]);ctx.closePath();ctx.fillStyle=col;ctx.fill();ctx.strokeStyle=col;ctx.lineWidth=.6;ctx.stroke()}
  ctx.restore();ctx.lineWidth=.5;ctx.strokeStyle=bord;ctx.globalAlpha=.7;ctx.stroke(inner);ctx.globalAlpha=.6;ctx.lineWidth=1;ctx.strokeStyle=ink;ctx.stroke(outline);ctx.globalAlpha=1});
 const us=S.units==='us',d=caseMode==='diff';
 const labs=d?DB.map((b,i)=>[i+1,us?(b>0?'+':'')+b:(b>0?'+':'')+Math.round(b*25.4)]):[[0,us?'0.01':'0.25'],[3,us?'0.1':'2.5'],[6,us?'0.25':'6'],[8,us?'0.5':'13'],[12,us?'1':'25'],[16,us?'2':'51'],[20,us?'4':'102'],[22,us?'6':'152'],[23,us?'8':'203']];
 const cols=d?DC.map(c=>c||midColor()):PC;
 $('#casebar').innerHTML=`<div class="sw2">${cols.map(c=>`<i style="background:${c}"></i>`).join('')}</div><div class="lb">${labs.map(([i,t])=>`<span style="left:${i/cols.length*100}%">${t}</span>`).join('')}</div><p class="note" style="margin:6px 0 0">${d?`Forecast minus MRMS on the 0.25° grid, ${us?'inches':'mm'}. Brown: forecast too dry. Teal: too wet. The MRMS panel still shows observed totals.`:`Total precipitation, ${us?'inches':'mm'}.`}</p>`}
function caseHover(e){const c=e.currentTarget,G=c._G;if(!G)return;const g=CASE.fields[0].grid;let best=-1,bd=1e9;
 const key='cent'+c.clientWidth;if(!g[key]){g[key]=[];for(let i=0;i<g.nlat;i++)for(let j=0;j<g.nlon;j++)g[key].push(G.proj([g.lon_w+j*g.d,g.lat_n-i*g.d])||[NaN,NaN])}
 g[key].forEach(([x,y],k)=>{const dd=(x-e.offsetX)**2+(y-e.offsetY)**2;if(dd<bd){bd=dd;best=k}});if(best<0||bd>900)return hideTip();
 if(!caseMask(g)[best])return hideTip();const i=Math.floor(best/g.nlon),j=best%g.nlon,us=S.units==='us',F=v=>Number.isFinite(v)?(us?inch(v).toFixed(2)+' in':v.toFixed(2)+' mm'):'—';
 showTip(`<b>${(g.lat_n-i*g.d).toFixed(2)}°, ${(g.lon_w+j*g.d).toFixed(2)}° (0.25° cell)</b>`+CASE.fields.map(f=>`<div class="k"><span>${esc(f.label.replace(' · NOAA',''))}</span><span>${F(f.grid.a[best])}${f.p1in&&Number.isFinite(f.p1in.a[best])?' · '+Math.round(f.p1in.a[best])+'% ≥1 in':''}</span></div>`).join(''),e.clientX,e.clientY)}
function caseTable(){const o=CASE.fields[0].grid,m=caseMask(o),us=S.units==='us',U=v=>us?inch(v):v,u=us?' in':' mm',dp=2;
 const idx=[];for(let k=0;k<m.length;k++)if(m[k]&&Number.isFinite(o.a[k]))idx.push(k);
 const stats=f=>{const a=idx.map(k=>f.grid.a[k]),b=idx.map(k=>o.a[k]),ok=a.map((x,i)=>Number.isFinite(x)&&Number.isFinite(b[i]));const A=a.filter((_,i)=>ok[i]),B=b.filter((_,i)=>ok[i]),n=A.length;
  const mean=x=>x.reduce((p,q)=>p+q,0)/x.length,ma=mean(A),mb=mean(B);let cov=0,va=0,vb=0,se=0;for(let i=0;i<n;i++){cov+=(A[i]-ma)*(B[i]-mb);va+=(A[i]-ma)**2;vb+=(B[i]-mb)**2;se+=(A[i]-B[i])**2}
  const csi=t=>{let h=0,mi=0,fa=0;for(let i=0;i<n;i++){const x=A[i]>=t,y=B[i]>=t;if(x&&y)h++;else if(y)mi++;else if(x)fa++}return h+mi+fa?h/(h+mi+fa):NaN};
  return{mean:ma,max:Math.max(...A),bias:ma-mb,rmse:Math.sqrt(se/n),r:va&&vb?cov/Math.sqrt(va*vb):NaN,c1:csi(25.4),c2:csi(50.8)}};
 const rows=CASE.fields.slice(1).map(f=>[f,stats(f)]),ob=stats(CASE.fields[0]);
 const cols=[['mean','Area mean',v=>U(v).toFixed(dp)+u,null],['max','Peak cell',v=>U(v).toFixed(dp)+u,null],['bias','Bias',v=>(v>0?'+':'')+U(v).toFixed(dp)+u,v=>Math.abs(v)],['rmse','RMSE',v=>U(v).toFixed(dp)+u,v=>v],['r','Pattern corr.',v=>Number.isFinite(v)?v.toFixed(2):'—',v=>Number.isFinite(v)?-v:1e9],['c1','CSI ≥ 1 in',v=>Number.isFinite(v)?v.toFixed(2):'—',v=>Number.isFinite(v)?-v:1e9],['c2','CSI ≥ 2 in',v=>Number.isFinite(v)?v.toFixed(2):'—',v=>Number.isFinite(v)?-v:1e9]];
 const bestOf=k=>{const c=cols.find(x=>x[0]===k);if(!c[3])return null;return rows.reduce((a,r)=>c[3](r[1][k])<c[3](a[1][k])?r:a)[0]};
 $('#casetnote').textContent=`Scored on the 0.25° grid over the ${idx.length} cells whose centres fall inside ${caseRegion.name}, against MRMS averaged to the same cells. Bold marks the best model in each column. CSI counts cells where the forecast and MRMS agree on totals of at least 1 or 2 inches.`;
 $('#casetbl').innerHTML=`<thead><tr><th></th>${cols.map(c=>`<th>${c[1]}</th>`).join('')}</tr></thead><tbody><tr class="baserow"><td>MRMS (observed)</td><td>${cols[0][2](ob.mean)}</td><td>${cols[1][2](ob.max)}</td><td colspan="5"></td></tr>${rows.map(([f,st])=>`<tr><td>${esc(f.label)}</td>${cols.map(c=>`<td class="${bestOf(c[0])===f?'best':''}">${c[2](st[c[0]])}</td>`).join('')}</tr>`).join('')}</tbody>`;
 const gc=CASE.gauge_check;$('#casegauge').textContent=gc?`Check on MRMS: at ${gc.n} ${caseRegion.name} ASOS stations, its storm totals correlate ${gc.r.toFixed(2)} with the airport rain gauges (station average ${us?inch(gc.mean_gauge).toFixed(2)+' in':gc.mean_gauge.toFixed(2)+' mm'} gauged vs ${us?inch(gc.mean_mrms).toFixed(2)+' in':gc.mean_mrms.toFixed(2)+' mm'} MRMS).`:''}
function renderFocus(){const f=$('#focus');if(S.station){const st=STI[S.station];f.innerHTML=`<b>${esc(stName(S.station))}</b><div class="note">${esc(st?st.county+' County · '+st.lat.toFixed(2)+'°, '+st.lon.toFixed(2)+'°':'')}</div><div class="note">Open Scorecard for this station’s results.</div><button id="unfocus">Back to the ${esc(REG[S.region].name)} average</button>`;$('#unfocus').onclick=()=>{S.station=null;renderAll()}}
 else f.innerHTML=`<div class="note">${R&&R.conus?'Each state uses its own station set.':hasSt()?`Click a station to inspect its scores. The regional ranking and each reference comparison can use different station sets.`:'Scores are averages over this state\'s scored ASOS stations.'}</div>`}
function renderStrip(){const host=$('#stripfig');host._rows=null;$('#tbl').innerHTML='';let units=[],label;
 if(R&&R.conus){units=Object.keys(STATES).filter(a=>a!=='US').map(a=>({id:a,name:a,obj:STATES[a],kind:'state',abbr:a}));label='state'}
 else if(hasSt()){const g=curGroup();units=Object.keys(NC).filter(id=>!g||g.ids.includes(id)).map(id=>({id,name:stName(id),obj:NC[id],kind:'station'}));label='station'}
 $('#striptitle').textContent=label==='state'?'State by state':'Station by station';
 if(!units.length){host.style.display='none';$('#stripnote').textContent=hasSt()?'No station scores for this selection.':'Station scores for this state did not load.';$('#tbl').innerHTML='';$('#tblsum').style.display='none';return}
 host.style.display='';$('#tblsum').style.display='';
 const ms=MS.filter(m=>S.shown.has(m.id));const rows=ms.map(m=>({m,pts:units.map(u=>({u,v:covers(m.id,u)&&series(u.obj,m.id)?series(u.obj,m.id)[S.lead]:NaN})).filter(p=>Number.isFinite(p.v))})).filter(r=>r.pts.length);
 $('#stripnote').textContent=`Each dot is one ${label}'s ${MET[S.m].l}${unit()} at day ${S.lead}. A tight row means scores vary little across these locations. Select a ${label} for details. Sort the table by selecting a column heading.`;
 if(!rows.length){host.style.display='none';$('#tblsum').style.display='none';$('#stripnote').textContent=label==='station'&&!S.station?'No station scores for this selection.':'No scores for the models shown at this lead day.';return}
 host._rows=rows;host._label=label;drawStrip(host);
 $('#tblsum').textContent=`Table view: every ${label} at day ${S.lead}`;
 const values=new Map(rows.map(r=>[r.m.id,new Map(r.pts.map(p=>[p.u.id,p.v]))]));
 const sorted=values.get(S.sort);
 if(sorted||S.sort==='name')units.sort((a,b)=>{
   const direction=S.desc?-1:1;
   if(!sorted)return direction*a.name.localeCompare(b.name);
   const l=sorted.get(a.id),r=sorted.get(b.id);
   if(l==null||r==null)return Number(l==null)-Number(r==null);
   return direction*(l-r);
 });
 const header=(key,text)=>`<th scope="col"${S.sort===key?' aria-sort="'+(S.desc?'descending':'ascending')+'"':''}><button data-sort="${esc(key)}">${esc(text)} ${S.sort===key?(S.desc?'↓':'↑'):'↕'}</button></th>`;
 $('#tbl').innerHTML=`<thead><tr>${header('name',label==='state'?'State':'Station')}${rows.map(r=>header(r.m.id,modelLabel(r.m))).join('')}</tr></thead><tbody>${units.map(u=>
   `<tr aria-current="${u.id===S.station}"><td><button data-place="${esc(u.id)}">${esc(u.name)}</button></td>${rows.map(r=>{
     const value=values.get(r.m.id).get(u.id);
     return `<td>${value==null?'—':label==='station'?`<span title="${esc(sampleText(coverage(u,r.m.id)))}">${fmt(value)}</span>`:scoreWithN(value,coverage(u,r.m.id))}</td>`;
   }).join('')}</tr>`).join('')}</tbody>`;
}
function drawStrip(host){const rows=host._rows||[],svg=host.querySelector('svg'),W0=host.clientWidth;if(!W0)return;const sm=W0<560,lw=sm?124:150,m={l:lw,r:16,t:8,b:30},rh=Math.max(26,Math.min(34,(Math.max(300,rows.length*30))/Math.max(1,rows.length)));
 const H0=m.t+m.b+rows.length*rh;host.style.minHeight=H0+'px';const all=rows.flatMap(r=>r.pts.map(p=>p.v));if(!all.length){svg.innerHTML='';return}
 let lo=Math.min(...all),hi=Math.max(...all);const c=MET[S.m];if(c.b!=='target'&&lo>0)lo=0;const tk=nice(lo,hi,sm?3:6);lo=tk[0];hi=tk[tk.length-1];
 const X=v=>m.l+(v-lo)/(hi-lo)*(W0-m.l-m.r);let h=tk.map(t=>`<line x1="${X(t)}" x2="${X(t)}" y1="${m.t}" y2="${H0-m.b}" stroke="var(--line)"/><text x="${X(t)}" y="${H0-10}" text-anchor="middle" font-size="12" fill="var(--mute)">${+t.toFixed(3)}</text>`).join('');
 if(c.b==='target')h+=`<line x1="${X(c.r)}" x2="${X(c.r)}" y1="${m.t}" y2="${H0-m.b}" stroke="var(--mute)" stroke-width="1.5"/>`;
 rows.forEach((r,i)=>{const y=m.t+i*rh+rh/2;h+=`<text x="${m.l-10}" y="${y+4}" text-anchor="end" font-size="13" fill="var(--ink)">${esc(modelLabel(r.m))}</text>`;
  const sorted=[...r.pts].sort((a,b)=>a.v-b.v);const med=sorted[Math.floor(sorted.length/2)].v;
  h+=`<line x1="${X(sorted[0].v)}" x2="${X(sorted[sorted.length-1].v)}" y1="${y}" y2="${y}" stroke="var(--line)" stroke-width="2"/>`;
  h+=r.pts.map(p=>`<circle data-u="${esc(p.u.id)}" cx="${X(p.v).toFixed(1)}" cy="${y}" r="${S.hover===p.u.id||S.station===p.u.id?6:4}" fill="var(${r.m.c})" stroke="${S.hover===p.u.id||S.station===p.u.id?'var(--ink)':'var(--bg)'}" stroke-width="${S.hover===p.u.id||S.station===p.u.id?2.5:1.5}" opacity="${S.hover&&S.hover!==p.u.id?.35:.9}"/>`).join('');
  h+=`<line x1="${X(med)}" x2="${X(med)}" y1="${y-rh*.36}" y2="${y+rh*.36}" stroke="var(--ink)" stroke-width="2"/>`});
 svg.setAttribute('viewBox',`0 0 ${W0} ${H0}`);svg.innerHTML=h;
 svg.querySelectorAll('circle').forEach(el=>{el.onpointermove=e=>{const id=el.dataset.u;if(S.hover!==id){S.hover=id;drawStrip(host);markMap()}
   const rowsAt=rows.map(r=>[r.m,(r.pts.find(p=>p.u.id===id)||{}).v]).filter(q=>Number.isFinite(q[1])).sort((a,b)=>dist(a[1])-dist(b[1]));
   showTip(`<b>${esc(host._label==='state'?id:stName(id))}</b>`+rowsAt.map(([mm,v])=>`<div class="k"><span>${esc(modelLabel(mm))}</span><span>${fmt(v)} · ${sampleText(coverage(host._label==="state"?{kind:"state",abbr:id}:{kind:"station",obj:NC[id]},mm.id))}</span></div>`).join(''),e.clientX,e.clientY)};
  el.onpointerleave=()=>{S.hover=null;hideTip();drawStrip(host);markMap()};
  el.onclick=()=>{const id=el.dataset.u;if(host._label==='state'){if(REG[id.toLowerCase()])setRegion(id.toLowerCase())}else{S.station=S.station===id?null:id;renderAll()}}})}
function markMap(){$$('#map circle').forEach(c=>{const on=c.dataset.id===S.hover||c.dataset.id===S.station;c.classList.toggle('on',on);c.setAttribute('r',on?8:6)})}
function nice(lo,hi,n){if(!(hi>lo)){lo-=.5;hi+=.5}const span=hi-lo||1,raw=span/n,p=10**Math.floor(Math.log10(raw)),st=[1,2,2.5,5,10].map(x=>x*p).find(x=>x>=raw);const t=[];for(let v=Math.floor(lo/st)*st;v<=hi+st*1e-6;v+=st)t.push(+v.toFixed(6));if(t[t.length-1]<hi)t.push(t[t.length-1]+st);return t}
function chartSupport(model,i){
 const c=fixed.rows[model]?.[i],r=fixed.rows[S.lmode==='skill'?'Climatology':S.ref]?.[i];
 return c?sampleText(c)+(r&&S.lmode!=='abs'?' · reference '+num(r.samples)+' samples':''):'';
}
function lineChart(host,cfg){host._c=cfg;if(!host._ro){host._ro=new ResizeObserver(()=>drawLine(host));host._ro.observe(host)}drawLine(host)}
function drawLine(host){const c=host._c,svg=host.querySelector('svg');if(!c)return;const W0=host.clientWidth,H0=host.clientHeight;if(!W0)return;
 const sm=W0<520,m={l:sm?40:52,r:14,t:12,b:30},pw=W0-m.l-m.r,ph=H0-m.t-m.b,all=c.series.flatMap(s=>s.vals).filter(Number.isFinite);if(c.ref!=null)all.push(c.ref);
 if(!all.length){svg.innerHTML='';return}let lo=Math.min(...all),hi=Math.max(...all);if(c.lo0&&lo>0)lo=0;const tk=nice(lo,hi,sm?3:5);lo=tk[0];hi=tk[tk.length-1];
 const n=c.x.length,X=i=>m.l+i*pw/(n-1),Y=v=>m.t+ph-(v-lo)/(hi-lo)*ph;
 let h=c.cur!=null?`<rect x="${X(c.cur)-10}" y="${m.t}" width="20" height="${ph}" fill="var(--panel)"/>`:'';
 h+=tk.map(t=>`<line x1="${m.l}" x2="${W0-m.r}" y1="${Y(t)}" y2="${Y(t)}" stroke="var(--line)"/><text x="${m.l-6}" y="${Y(t)+4}" text-anchor="end" font-size="12" fill="var(--mute)">${+t.toFixed(3)}</text>`).join('');
 if(c.ref!=null)h+=`<line x1="${m.l}" x2="${W0-m.r}" y1="${Y(c.ref)}" y2="${Y(c.ref)}" stroke="var(--mute)" stroke-width="1.5"/>`;
 h+=c.x.map((x,i)=>(sm&&i%2)?'':`<text x="${X(i)}" y="${H0-8}" text-anchor="${i===0?'start':i===n-1?'end':'middle'}" font-size="12" fill="var(--mute)">${esc(sm?x.replace('Day ',''):x)}</text>`).join('');
 for(const s of c.series){let d='',on=false;s.vals.forEach((v,i)=>{if(Number.isFinite(v)){d+=(on?'L':'M')+X(i)+' '+Y(v);on=true}else on=false});
  const solo=s.vals.filter(Number.isFinite).length===1,i1=s.vals.findIndex(Number.isFinite);
  h+=solo?`<circle cx="${X(i1)}" cy="${Y(s.vals[i1])}" r="4" fill="var(${s.c})"/>`:`<path d="${d}" fill="none" stroke="var(${s.c})" stroke-width="2" stroke-dasharray="${s.d}" stroke-linejoin="round" stroke-linecap="${s.d?'butt':'round'}"/>`}
 h+=`<line class="xh" y1="${m.t}" y2="${m.t+ph}" stroke="var(--ink)" opacity="0"/><g class="dots"></g><rect class="hit" x="${m.l-12}" y="0" width="${pw+24}" height="${H0}" fill="transparent" style="cursor:pointer"/>`;
 svg.setAttribute('viewBox',`0 0 ${W0} ${H0}`);svg.innerHTML=h;
 const hit=svg.querySelector('.hit'),xh=svg.querySelector('.xh'),dots=svg.querySelector('.dots');
 const idx=e=>{const r=svg.getBoundingClientRect();return Math.max(0,Math.min(n-1,Math.round((e.clientX-r.left-m.l)/pw*(n-1))))};
 hit.onpointermove=e=>{const i=idx(e);xh.setAttribute('x1',X(i));xh.setAttribute('x2',X(i));xh.setAttribute('opacity',.4);
  dots.innerHTML=c.series.map(s=>Number.isFinite(s.vals[i])?`<circle cx="${X(i)}" cy="${Y(s.vals[i])}" r="4.5" fill="var(${s.c})" stroke="var(--bg)" stroke-width="2"/>`:'').join('');
  const F=c.fmt||fmt,Dd=c.asc?(v=>v):c.desc?(v=>-v):dist,rows=c.series.map(s=>[s.name,s.vals[i]]).filter(r=>Number.isFinite(r[1])).sort((a,b)=>Dd(a[1])-Dd(b[1]));
  showTip(`<b>${esc(c.x[i])}</b>`+(rows.length?rows.map(([a,v])=>`<div class="k"><span>${esc(a)}</span><span>${esc(F(v))} · ${chartSupport(c.series.find(z=>z.name===a).id,i)}</span></div>`).join(''):'<div>No scores</div>'),e.clientX,e.clientY)};
 hit.onpointerleave=()=>{xh.setAttribute('opacity',0);dots.innerHTML='';hideTip()};hit.onclick=e=>c.pick&&c.pick(idx(e))}

/* ---------- share links and downloads ---------- */
function readURL(){const q=new URLSearchParams(location.search),h=location.hash.slice(1);let d=(q.get('d')||h||'').toLowerCase();if(d==='conus')d='us';
 if(REG[d])S.region=d;const v=q.get('v');if(v)S.v=v==='p'?'precipitation_surface':'temperature_2m';
 const m=q.get('m');if(m&&VM.some(([x,y])=>x===S.v&&y===m))S.m=m;else if(!VM.some(([x,y])=>x===S.v&&y===S.m))S.m=S.v==='temperature_2m'?'RMSE':'ETS';
 const w=+q.get('w');if(W.includes(w))S.w=w;const l=q.get('l');if(l!==null&&L.includes(+l))S.lead=+l;let saved;try{saved=localStorage.getItem('bench-units')}catch{}
 S.units=(q.get('u')||saved)==='si'?'si':'us';
 S.tier=Object.hasOwn(TIERS,q.get('tier'))?q.get('tier'):'raw';
 if(S.m.startsWith('CRPS'))S.tier='ensemble';
 if(S.tier==='station'&&S.v!=='temperature_2m')S.tier='raw';
 configureModels(META);
 const mm=q.get('mm');if(mm&&MSI[mm])S.mapModel=mm;const ref=q.get('ref');if(ref&&MSI[ref])S.ref=ref;if(q.get('g'))S.group=q.get('g');S._st=q.get('st');
 if(tabs.includes(q.get('tab')))S.tab=q.get('tab');
 if(['abs','rel','skill'].includes(q.get('line')))S.lmode=q.get('line');
 if(q.get('cells')==='win')S.scmode='win';
 if(q.get('caseMode')==='diff')caseMode='diff';
 S.storm=q.get('storm')||'';
 if(q.get('sort')==='name'||META.order.includes(q.get('sort')))S.sort=q.get('sort');
 S.desc=q.get('desc')==='1';
 S.omitted=new Set(q.getAll('hide').filter(id=>META.order.includes(id)));
 S.plot.hidden=new Set(q.getAll('mute').filter(id=>META.order.includes(id)));
 S.plot.persistence=q.get('persist')==='1';
 S.plot.open=q.get('expand')!=='0';
}
function viewParams(){const q=new URLSearchParams();q.set('d',S.region);q.set('tier',S.tier);q.set('v',S.v==='precipitation_surface'?'p':'t');q.set('m',S.m);q.set('w',S.w);q.set('l',S.lead);
 q.set('u',S.units);if(S.mapModel!=='NOAA GFS')q.set('mm',S.mapModel);if(S.ref!=='NOAA GFS')q.set('ref',S.ref);if(S.group!=='all')q.set('g',S.group);if(S.station)q.set('st',S.station);
 if(S.tab!=='map')q.set('tab',S.tab);
 if(S.lmode!=='abs')q.set('line',S.lmode);
 if(S.scmode!=='score')q.set('cells',S.scmode);
 if(S.storm)q.set('storm',S.storm);
 if(caseMode==='diff')q.set('caseMode',caseMode);
 if(S.sort)q.set('sort',S.sort);
 if(S.desc)q.set('desc','1');
 for(const id of S.omitted)q.append('hide',id);
 for(const id of S.plot.hidden)q.append('mute',id);
 if(S.plot.persistence)q.set('persist','1');
 if(!S.plot.open)q.set('expand','0');
 return q;
}
function writeURL(){
 const q=viewParams(),query='?'+q;
 if(location.search!==query){
   try{history.replaceState(null,'',query)}catch{}
 }
 try{sessionStorage.setItem('bench-view',q.toString())}catch{}
 for(const link of $$('#benchNav a, [data-explore]')){
   if(!['/','/explore/'].includes(link.pathname))continue;
   const params=new URLSearchParams(q),target=link.dataset.explore;
   if(target==='map'||target==='scorecard')params.set('tab',target);
   if(target==='skill'){
     params.set('tab','scorecard');params.set('v','t');params.set('m','RMSE');params.set('line','skill');
   }
   link.search=params;
 }
}
function scorecardCSV(){
 const sc=scope(),ms=models(sc).filter(m=>fixed.rows[m.id]),ref=ms.find(m=>m.id===S.ref)||ms[0];
 const rows=[['model',...L.map(d=>'day '+d)]];
 for(const m of ms){
   rows.push([modelLabel(m),...fixedSeries(m.id).map(v=>Number.isFinite(v)?v.toFixed(2):'')]);
   rows.push([modelLabel(m)+' stations',...L.map(d=>fixed.rows[m.id]?.[d]?.n??0)]);
   rows.push([modelLabel(m)+' samples',...L.map(d=>fixed.rows[m.id]?.[d]?.samples??'')]);
 }
 const head=`# ${MET[S.m].l}${unit()} · ${VARL[S.v]} · ${sc.name} · last ${S.w} days through ${META.period_end} · source: dynamical.org scorecard (CC BY-NC-SA 4.0) and bench.wall.cloud baselines\n`;
 return head+rows.map(r=>r.map(x=>/[",\n]/.test(String(x))?`"${String(x).replace(/"/g,'""')}"`:x).join(',')).join('\n')}
function download(name,text){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/csv'}));a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500)}

function viewSummary(){
 const links=[$('#experiments'),$('#benchNav a[href^="/experiments/"]')];
 for(const a of links){
   const mode=a.dataset.mode||'offset';
   const param=new URLSearchParams({mode,area:S.region.toUpperCase(),day:S.lead,days:S.w,
     field:S.v==='precipitation_surface'?'rain':S.m.startsWith('MAE')?'mae':'temp'});
   param.set('u',S.units);if(mode==='difficulty')param.set('choice',S.tier==='all'?'raw':S.tier);
   if(mode==='offset'&&(prior()||S.m==='RMSE_bc'))param.set('fit',S.m);
   if(mode==='offset'&&MSI[S.mapModel]&&!MSI[S.mapModel].base)param.set('choice',S.mapModel);
   a.href='/experiments/?'+param;
 }
}
/* ---------- detailed dashboard ---------- */
function renderExplore(){
 hideTip();S.hover=null;
 const sc=scope(),storm=S.tab==='cases';
 for(const button of $$('#views button')){
   const selected=button.dataset.tab===S.tab;
   button.setAttribute('aria-selected',selected);
   button.tabIndex=selected?0:-1;
   $('#'+button.getAttribute('aria-controls')).hidden=!selected;
 }
 $('#dayTools').hidden=storm;
 $('#resetArea').hidden=storm||R.conus;
 $('#resetArea').textContent=S.station||sc.group?'All '+R.name+' stations':'All states';
 $('#title').textContent=storm?'Storm case studies':(R.conus?'United States':sc.name)+' · '+MET[S.m].l+unit();
 $('#subtitle').textContent=storm?'Archived storms use their own locations, dates and model runs.':
   [VARL[S.v],TIERS[S.tier],'last '+S.w+' days','verified through '+META.period_end].join(' · ');
 if(S.tab==='map'){drawMap();renderFocus()}
 if(S.tab==='scorecard'){renderScores();renderDeep()}
 if(S.tab==='stations')renderStrip();
 if(storm)renderCase();
}
function wireExplore(){
 function show(key){
   S.tab=key;
   if(R&&!$('main').inert){renderExplore();writeURL()}
 }
 $('#tbl').onclick=e=>{
   const {sort,place}=e.target.dataset;
   if(sort){
     S.desc=S.sort===sort&&!S.desc;S.sort=sort;renderStrip();writeURL();
     Array.from($('#tbl').querySelectorAll('[data-sort]')).find(b=>b.dataset.sort===sort)?.focus({preventScroll:true});
   }
   if(place){
     if(R.conus)setRegion(place.toLowerCase());
     else{S.station=S.station===place?null:place;renderAll()}
   }
 };
 $('#views').onclick=e=>{if(e.target.dataset.tab)show(e.target.dataset.tab)};
 $('#views').onkeydown=e=>{
   const i=tabs.indexOf(S.tab),last=tabs.length-1;
   const index={Home:0,End:last,ArrowRight:(i+1)%tabs.length,ArrowLeft:(i+last)%tabs.length}[e.key];
   if(!Number.isInteger(index))return;
   e.preventDefault();show(tabs[index]);$('#tab-'+S.tab).focus();
 };
 $('#resetArea').onclick=()=>{
   if(S.station||S.group!=='all'){S.station=null;S.group='all';renderAll()}else setRegion('us');
 };
 $$('#casemode button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.c===caseMode));
}
/* ---------- controls ---------- */
async function renderAll(){
 if(!META||!R)return;
 fillGroups();
 $('main').inert=true;
 if(!exploring){
   $('#stat').hidden=true;$('#title').textContent='Matching stations…';
   $('#finding').textContent='';$('#subtitle').textContent='';
 }
 try{if(!await prepare(scope()))return}
 catch(e){$('main').hidden=true;$('#title').textContent='Station data unavailable. Reload to retry.';console.error(e);return}
 $('main').hidden=false;$('main').inert=false;if(exploring)renderExplore();else renderHead();
 writeURL();viewSummary()
}
function setLead(i){S.lead=i;$('#drawerDay').value=i;$$('#lead button').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.i===i));renderAll()}
function fillMetric(){const have=new Set(VM.filter(([v])=>v===S.v).map(([,m])=>m)),g=GUIDE[S.v].filter(x=>have.has(x[0]));if(!have.has(S.m))S.m=g[0][0];
 const opt=x=>`<option value="${x[0]}"${x[0]===S.m?' selected':''}>${esc(MET[x[0]].l)}${x[0].includes('_')?'':' · '+esc(x[2])}</option>`;
 $('#metric').innerHTML=`<optgroup label="Recommended">${g.filter(x=>x[1]===1).map(opt).join('')}</optgroup><optgroup label="More scores for specialists">${g.filter(x=>x[1]===2).map(opt).join('')}</optgroup>`}
function choose(v,m){
 S.v=v;S.m=m;
 $$('#var button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===v));
 refreshCatalogue();renderAll();
}
function changeTier(tier){
 S.tier=tier;
 if(tier!=='ensemble'&&S.m.startsWith('CRPS'))S.m=S.v==='temperature_2m'?'MAE':'ETS';
 refreshCatalogue();renderAll();
}
function refreshCatalogue(){
 if(S.m.startsWith('CRPS'))S.tier='ensemble';
 if(S.v==='precipitation_surface'&&S.tier==='station')S.tier='raw';
 if(!VM.some(([v,m])=>v===S.v&&m===S.m))S.m=S.v==='temperature_2m'?'RMSE':'ETS';
 if(prior()&&S.w===180)S.w=90;
 $$('#win button').forEach(b=>{
   b.disabled=prior()&&+b.dataset.w===180;
   b.title=b.disabled?'The full 180 days leave no earlier training period.':'';
   b.setAttribute('aria-pressed',+b.dataset.w===S.w);
 });
 configureModels(META);
 fillMetric();
 $('#tier').value=S.tier;
 $$('#classes button').forEach(b=>{
   b.disabled=b.dataset.tier==='station'&&S.v!=='temperature_2m';
   b.setAttribute('aria-pressed',b.dataset.tier===S.tier);
 });
 $('#tier option[value=station]').disabled=S.v!=='temperature_2m';
 $('#chips').innerHTML=MS.map(m=>`<button class="chip" data-id="${esc(m.id)}" aria-pressed="${S.shown.has(m.id)}" title="${esc(m.kind)}">${swatch(m)}${esc(modelLabel(m))}</button>`).join('');
 if(!skillable()&&S.lmode==='skill')S.lmode='abs';
 if(!exploring)return;
 if(!S.shown.has(S.mapModel)&&S.shown.size)S.mapModel=S.shown.values().next().value;
 $('#mapmodel').innerHTML=MS.map(m=>`<option value="${esc(m.id)}"${m.id===S.mapModel?' selected':''}>${esc(modelLabel(m))}</option>`).join('');
 $('#lmode [data-l=skill]').disabled=!skillable();
 $$('#lmode button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.l===S.lmode));
}
async function setRegion(id,keepStation){++revision;const reg=REG[id]||REG.us;S.region=reg.id;if(!keepStation){S.station=null;S.group='all'}$('#region').value=reg.id;
 R=null;$('main').hidden=true;$('#title').textContent='Loading '+reg.name+'…';
 $('#subtitle').textContent='';
 if(!exploring){$('#stat').hidden=true;$('#finding').textContent=$('#tiernote').textContent='';}
 if(exploring)$('#map').innerHTML='<p class="msg">Loading the map…</p>';
 NC={};
 try { await loadSupport(reg.conus?'US':reg.abbr) }
 catch(e) { $('#title').textContent='Matched scores unavailable. Reload to retry.'; R=null; return }
 if(S.region!==reg.id)return;
 const stp=reg.conus?Promise.resolve({}):loadStations(reg.abbr);
 const [st,geo]=await Promise.allSettled([stp,exploring?loadTopo():null]);
 if(S.region!==reg.id)return;
 if(st.status==='rejected'){ $('#title').textContent='Station scores unavailable. Reload to retry.'; R=null;return }
 NC=st.value; R=!exploring?reg:geo.status==='fulfilled'?prep(reg):{...reg,feats:[],stations:[]};
 if(S.station&&!NC[S.station])S.station=null;
 renderAll()}
function wire(){
 for(const k of Object.keys(REG))if(!REG[k].conus&&!STATES[REG[k].abbr])delete REG[k];
 $('#region').innerHTML=`<option value="us">United States</option><optgroup label="States (station detail)">${Object.values(REG).filter(r=>!r.conus).sort((a,b)=>a.name.localeCompare(b.name)).map(r=>`<option value="${r.id}">${esc(r.name)}</option>`).join('')}</optgroup>`;
 $$('#var button').forEach(x=>x.setAttribute('aria-pressed',x.dataset.v===S.v));$$('#units button').forEach(x=>x.setAttribute('aria-pressed',x.dataset.u===S.units));
 $('#win').innerHTML=W.map(w=>`<button data-w="${w}" aria-pressed="${w===S.w}">${w}d</button>`).join('');
 $('#lead').innerHTML=L.map(d=>`<button data-i="${d}" aria-pressed="${d===S.lead}">${d}</button>`).join('');
 refreshCatalogue();
 $('#drawerDay').innerHTML=L.map(d=>`<option value="${d}">Day ${d}</option>`).join('');
 $('#drawerDay').value=S.lead;$('#drawerDay').onchange=e=>setLead(+e.target.value);
 $('#tier').onchange=e=>changeTier(e.target.value);
 if(!exploring)$('#classes').onclick=e=>{const b=e.target.closest('button');if(b)changeTier(b.dataset.tier)};
 $('#var').onclick=e=>{const b=e.target.closest('button');if(b)choose(b.dataset.v,b.dataset.v==='temperature_2m'?'MAE':'ETS')};
 if(!exploring)Dashboard.wire({choose,region:setRegion,setLead});
 $('#metric').onchange=e=>{S.m=e.target.value;refreshCatalogue();renderAll()};
 $('#win').onclick=e=>{const b=e.target.closest('button');if(!b)return;S.w=+b.dataset.w;$$('#win button').forEach(x=>x.setAttribute('aria-pressed',x===b));renderAll()};
 $('#lead').onclick=e=>{const b=e.target.closest('button');if(b)setLead(+b.dataset.i)};
 $('#units').onclick=e=>{const b=e.target.closest('button');if(!b)return;S.units=b.dataset.u;try{localStorage.setItem("bench-units",S.units)}catch{}$$('#units button').forEach(x=>x.setAttribute('aria-pressed',x===b));renderAll()};
 $('#chips').onclick=e=>{
   const b=e.target.closest('button');if(!b)return;
   const id=b.dataset.id;
   if(S.shown.delete(id))S.omitted.add(id);
   else{S.shown.add(id);S.omitted.delete(id)}
   if(id===S.mapModel&&!S.shown.has(id)&&S.shown.size){
     S.mapModel=S.shown.values().next().value;
     if(exploring)$('#mapmodel').value=S.mapModel;
   }
   b.setAttribute('aria-pressed',S.shown.has(id));renderAll();
 };
 $('#viewbtn').onclick=()=>$('#drawer').showModal();
 $('#drawer [data-close]').onclick=()=>$('#drawer').close();
 $('#drawer').onclick=e=>{if(e.target===$('#drawer')&&e.clientX<$('#drawer').getBoundingClientRect().left)$('#drawer').close()};
 $('#group').onchange=e=>{S.group=e.target.value;S.station=null;renderAll()};
 $('#region').onchange=e=>setRegion(e.target.value);
 if(!exploring)return;
 wireExplore();
 $('#mapmodel').onchange=e=>{S.mapModel=e.target.value;drawMap();writeURL()};
 $('#casepick').onchange=e=>{S.storm=e.target.value;renderAll()};
 $('#share').onclick=async()=>{writeURL();const b=$('#share');try{await navigator.clipboard.writeText(location.href);b.textContent='Link copied'}catch(e){b.textContent='Copy the address bar'}setTimeout(()=>b.textContent='Copy link',2000)};
 $('#csv').onclick=()=>download(`bench-${S.region}-${S.v==='temperature_2m'?'t2m':'precip'}-${S.m}-${S.w}d.csv`,scorecardCSV());
 $('#ref').onchange=e=>{S.ref=e.target.value;renderScores();renderDeep();writeURL()};
 $('#casemode').onclick=e=>{const b=e.target.closest('button');if(!b)return;caseMode=b.dataset.c;$$('#casemode button').forEach(x=>x.setAttribute('aria-pressed',x===b));drawCase();writeURL()};
 $('#scmode').onclick=e=>{const b=e.target.closest('button');if(!b)return;S.scmode=b.dataset.s;$$('#scmode button').forEach(x=>x.setAttribute('aria-pressed',x===b));renderScores();writeURL()};
 $('#lmode').onclick=e=>{const b=e.target.closest('button');if(!b)return;S.lmode=b.dataset.l;$$('#lmode button').forEach(x=>x.setAttribute('aria-pressed',x===b));renderScores();writeURL()};

 $('#sc').onclick=e=>{const t=e.target.closest('td.v');if(t)setLead(+t.dataset.i)};
 $('#sc').addEventListener('focusin',e=>{
  const cell=e.target.closest('td.v:focus-visible');
  if(cell?.title){const box=cell.getBoundingClientRect();showTip(esc(cell.title),box.left,box.top)}
 });
 $('#sc').addEventListener('focusout',hideTip);
 $('#sc').onkeydown=e=>{if(e.key==='Escape')hideTip();const t=e.target.closest('td.v');if(t&&(e.key==='Enter'||e.key===' ')){e.preventDefault();hideTip();setLead(+t.dataset.i)}};
 const fmtD=d=>new Date(d+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
 $('#notes').innerHTML=[
  `Model scores come from the <a href="https://dynamical.org/scorecard/">dynamical.org forecast scorecard</a>, rebuilt ${esc(fmtD(META.period_end))}. They cover forecasts verified through that date; the longest window starts ${esc(fmtD(META.period_start_max||META.period_start_180||META.period_end))}. dynamical.org publishes them under CC BY-NC-SA 4.0, and the derived scores on this site carry the same license.`,
  'Truth is hourly ASOS airport observations from the Iowa Environmental Mesonet. Each station is matched to the nearest forecast grid point. Lead day 0 covers hours 0–23 after the forecast run, day 1 hours 24–47, and so on.',
  'For precipitation, forecasts and observations are first averaged to 6-hour rates, shown here per day. A "wet" period is a 6-hour mean rate of 0.1 mm/h or more; ETS, HSS, frequency bias and FSS count wet and dry periods.',
  'Ensemble means describe the average prediction. CRPS uses individual members. Bench estimates a temperature offset from earlier valid times, separately by lead or pooled. Dynamical’s retrospective scores can include scored observations. Corrected views omit references.',
  'Short-range models stop early because dynamical.org only scores lead days a model covers completely: HRRR and HRDPS (48 h) through day 1, RRFS ENS and REFS (60 h) through day 1, RRFS (84 h) through day 2.',
  'Regional scores give equal weight to stations. The top ranking uses a common set across all eligible classes and leads. The scorecard also screens unusually sparse samples. Each comparison uses only stations shared by the two forecasts.',
  'Ranked forecasts use one station intersection across leads. Persistence can vary by lead. Consistency uses state or climate division differences weighted by station count. Nearby units can still share weather.',
  'Climatology and persistence are reference forecasts this site scores itself from the same ASOS observations (dynamical.org\'s archive on Source Cooperative), with the same hourly binning, 6-hour precipitation averages and windows. Climatology is the average of the last 10 complete years at that hour within 15 days of the date, given only where at least 10 such observations exist (CRPS uses them all as an ensemble). Persistence repeats the observation from the same hour on the last full day before the forecast was issued.',
  'Skill vs climatology is 1 − MSE ÷ climatology MSE for RMSE, and 1 − score ÷ climatology score for MAE and CRPS. ETS and HSS are already skill scores against chance.',
  'Terrain groups split a state\'s stations by elevation: North Carolina by its physiographic regions (Coastal Plain below 90 m, Piedmont 90–450 m, Mountains above 450 m), other states into thirds.',
  'Storm case studies read gridded MRMS, GFS, GEFS, ECMWF IFS ENS and ECMWF AIFS precipitation directly from dynamical.org\'s Zarr stores on Source Cooperative. Ensemble panels are member means; scores use 0.25° cells inside the state. ECMWF data are CC BY 4.0; NOAA data are public domain.',
  'Everything is rebuilt every morning after dynamical.org\'s daily update. Boundaries are U.S. Census cartographic files via us-atlas (ISC); maps are drawn with d3-geo and topojson-client (ISC).'].map(t=>`<li>${t}</li>`).join('')}
let raf=0;
if(exploring){
 const ro=new ResizeObserver(()=>{
   cancelAnimationFrame(raf);
   raf=requestAnimationFrame(()=>{
     if(S.tab==='map')drawMap();
     const h=$('#stripfig');
     if(S.tab==='stations'&&h._rows)drawStrip(h);
     if(S.tab==='cases')drawCase();
   });
 });
 for(const id of ['map','stripfig','casewall'])ro.observe($('#'+id));
}
const redraw=()=>renderAll();new MutationObserver(redraw).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme','data-wc-mode']});matchMedia('(prefers-color-scheme: dark)').addEventListener('change',redraw);
addEventListener('hashchange',()=>{const h=location.hash.slice(1).toLowerCase();if(REG[h]&&h!==S.region)setRegion(h)});
Promise.all(['meta','states'].map(n=>asset(`data/${n}.json`).then(r=>{if(!r.ok)throw new Error(n);return r.json()}))).then(([m,s])=>{META=m;STATES=s;VM=m.vm;W=m.windows;L=m.leads;for(const st of m.stations)STI[st.id]=st;
 readURL();wire();
 if(S._st)S.station=S._st;setRegion(S.region,true)}).catch(error=>{console.error(error);$('#title').textContent='The score files did not load';$('#subtitle').textContent='Reload the page to try again.'});
}
