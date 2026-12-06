/* Resilient public catalogue thumbnails, with visible and accessible fallback.
   No taxon identification from photos; no invented image URLs. */
(function(){
 'use strict';
 function refresh(root){
  if(!root)return;
  root.querySelectorAll('.spec-head img').forEach(img=>{
   if(img.dataset.vsPhotoReady)return;
   img.dataset.vsPhotoReady='1';
   img.referrerPolicy='no-referrer';
   const fallback=img.nextElementSibling;
   const showFallback=()=>{
    img.hidden=true;
    if(fallback){fallback.hidden=false;fallback.textContent='Fotografía no disponible';}
   };
   img.addEventListener('error',showFallback);
   if(img.complete&&img.naturalWidth===0)showFallback();
  });
 }
 function boot(){
  const root=document.getElementById('catalogScreen');
  if(!root)return;
  refresh(root);
  new MutationObserver(()=>refresh(root)).observe(root,{childList:true,subtree:true});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
