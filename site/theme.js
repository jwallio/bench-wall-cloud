// The Worker injects the shared theme on the homepage. Direct previews
// and subpages follow the browser unless the shell provides a mode.
(()=>{
 const root=document.documentElement,media=matchMedia('(prefers-color-scheme: dark)');
 if(!root.dataset.wcMode){
   const apply=()=>root.dataset.wcMode=media.matches?'dark':'light';
   apply();media.addEventListener('change',apply);
 }
})();
