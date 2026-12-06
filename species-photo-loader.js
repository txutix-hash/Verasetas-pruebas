/* Commons photograph discovery for VeraSetas. A photograph is illustrative,
   not an edible-species identification. Never claim a photo is verified without
   checking a Commons file title and its license metadata. */
(function(){
 'use strict';
 const endpoint='https://commons.wikimedia.org/w/api.php';
 const allowed=/^(?:CC0|CC BY(?:-SA)?(?:\s|$|-)|Public domain|PD(?:\s|$|-))/i;
 const pending=new Map(), memory=new Map();
 let running=0;
 const queue=[];
 function textOnly(html){
   const el=document.createElement('span');el.innerHTML=String(html||'');
   return (el.textContent||'').trim().slice(0,100);
 }
 function normalized(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ');}
 function speciesMatch(title,taxon){return normalized(title).includes(normalized(taxon));}
 function query(taxon){
   const u=new URL(endpoint);
   for(const [k,v] of Object.entries({action:'query',generator:'search',gsrsearch:taxon,gsrnamespace:'6',gsrlimit:'15',prop:'imageinfo',iiprop:'url|extmetadata',iiurlwidth:'480',format:'json',origin:'*'}))u.searchParams.set(k,v);
   return fetch(u.href,{mode:'cors',credentials:'omit'}).then(r=>{if(!r.ok)throw Error('Commons HTTP '+r.status);return r.json()}).then(data=>{
     const items=Object.values(data.query?.pages||{});
     for(const item of items){
       if(!speciesMatch(item.title,taxon))continue;
       const info=item.imageinfo?.[0],meta=info?.extmetadata||{};
       const license=textOnly(meta.LicenseShortName?.value||'');
       if(!allowed.test(license)||!info?.thumburl||!info?.descriptionurl)continue;
       if(!/\.(?:png|jpe?g|webp|tiff?)(?:\b|$)/i.test(item.title))continue;
       return {file:info.thumburl,source:info.descriptionurl,license,author:textOnly(meta.Artist?.value)||'Consultar ficha de origen'};
     }
     return null;
   });
 }
 function find(taxon){
   const local=window.VSPhotoLibrary?.find(taxon);
   if(local)return Promise.resolve(local);
   if(memory.has(taxon))return Promise.resolve(memory.get(taxon));
   if(pending.has(taxon))return pending.get(taxon);
   const p=new Promise(resolve=>{
     queue.push({taxon,resolve});pump();
   });
   pending.set(taxon,p);return p;
 }
 function pump(){
   while(running<3&&queue.length){
     const {taxon,resolve}=queue.shift();running++;
     query(taxon).then(record=>{memory.set(taxon,record);resolve(record);}).catch(()=>resolve(null)).finally(()=>{
       pending.delete(taxon);running--;pump();
     });
   }
 }
 function update(figure,record){
   if(!figure.isConnected)return;
   const photo=figure.querySelector('img');
   const a=figure.querySelector('a.vs-photo-source');
   const cap=figure.querySelector('figcaption');
   const msg=figure.querySelector('.vs-photo-unavailable');
   if(!photo||!a||!cap||!msg)return;
   if(!record){
     msg.hidden=false;msg.textContent='Sin foto con licencia comprobada o servicio no disponible.';
     cap.textContent='Puedes consultar archivos y créditos en Wikimedia Commons.';
     return;
   }
   a.href=record.source;photo.hidden=false;msg.hidden=true;
   cap.replaceChildren();
   cap.append(document.createTextNode('Imagen orientativa · '+record.license+' · '));
   const link=document.createElement('a');link.href=record.source;link.target='_blank';link.rel='noopener noreferrer';
   link.textContent='Autor y créditos en Wikimedia Commons';cap.append(link);
   photo.onerror=()=>{
     photo.hidden=true;msg.hidden=false;msg.replaceChildren(document.createTextNode('No se pudo cargar. '));
     const l=document.createElement('a');l.href=record.source;l.target='_blank';l.rel='noopener noreferrer';l.textContent='Ver fuente';msg.append(l);
   };
   photo.onload=()=>{msg.hidden=true;photo.hidden=false;};
   photo.src=record.file;
 }
 const seen=new WeakSet();
 function scan(){
  document.querySelectorAll('figure.vs-species-photo[data-taxon]').forEach(fig=>{
   if(seen.has(fig))return;seen.add(fig);
   find(fig.dataset.taxon).then(record=>update(fig,record));
  });
 }
 let scheduled=false;
 function schedule(){if(scheduled)return;scheduled=true;queueMicrotask(()=>{scheduled=false;scan()});}
 function start(){
  scan();const target=document.getElementById('catalogScreen');
  if(target)new MutationObserver(schedule).observe(target,{childList:true,subtree:true});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
