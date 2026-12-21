// Shared view controls and local navigation for the static Bench pages.
(()=>{
 const nav=document.getElementById('benchNav');
 const pages=[['/','Overview'],['/explore/','Explore'],['/experiments/','Experiments'],['/methodology/','Methodology']];
 const path=location.pathname.replace(/index\.html$/,'');
 nav.innerHTML=pages.map(([href,label])=>`<a href="${href}"${path===href?' aria-current="page"':''}>${label}</a>`).join('');
 const drawer=document.getElementById('drawer');
 if(drawer){
   drawer.innerHTML=`<div class="sectionHead"><h2 id="changeTitle">Change view</h2><button data-close autofocus>Done</button></div>
<div id="ctls">
<label class="ctl">Forecast class<select id="tier"><option value="raw">Single runs</option><option value="ensemble">Ensembles</option><option value="station">Station-trained</option><option value="all">All forecasts</option></select></label>
<label class="ctl">Region<select id="region"></select></label>
<label class="ctl" id="groupwrap">Station group<select id="group"></select></label>
<div class="ctl">Variable<div class="seg" id="var"><button data-v="temperature_2m">Temperature</button><button data-v="precipitation_surface">Precipitation</button></div></div>
<label class="ctl metric-ctl">Score<select id="metric"></select></label>
<div class="ctl">Verification window<div class="seg" id="win"></div></div>
<label class="ctl">Lead day<select id="drawerDay"></select></label>
<div class="ctl">Units<div class="seg" id="units"><button data-u="us">°F · in</button><button data-u="si">°C · mm</button></div></div>
<div class="ctl">Models<div class="chips" id="chips"></div></div>
</div>
<footer><a id="experiments" href="/experiments/">Experiments</a><a href="/methodology/">Methodology</a></footer>`;
 }else{
   // Return from a method or experiment page to this tab's last Bench selection.
   try{
     const query=new URLSearchParams(sessionStorage.getItem('bench-view')||'');
     if(query.size)for(const a of nav.querySelectorAll('a'))if(['/', '/explore/'].includes(a.pathname))a.search=query;
   }catch{}
 }
})();
