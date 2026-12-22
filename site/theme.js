// The shared shell sets the mode before this script on every Bench page.
// The direct origin follows the browser when the shell is absent.
(()=>{
 const root=document.documentElement,media=matchMedia('(prefers-color-scheme: dark)');
 if(!root.dataset.wcMode){
   const apply=()=>root.dataset.wcMode=media.matches?'dark':'light';
   apply();media.addEventListener('change',apply);
 }
})();
