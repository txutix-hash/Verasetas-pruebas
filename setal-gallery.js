/* VeraSetas — galería visual por seta. Las fotos y los grupos existentes no se migran ni se borran. */
(()=>{
'use strict';
const GROUPS='verasetas_specimens_v1';
const DB='verasetas-private-photos-v1';
function readGroups(){try{const a=JSON.parse(localStorage.getItem(GROUPS)||'{}');return a&&typeof a==='object'?a:{}}catch{return {}}}
function getPhotos(){return new Promise((resolve,reject)=>{
 const req=indexedDB.open(DB,1);
 req.onerror=()=>reject(req.error);
 req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('photos'))req.result.createObjectStore('photos',{keyPath:'id'})};
 req.onsuccess=()=>{const db=req.result;const tx=db.transaction('photos','readonly');const read=tx.objectStore('photos').getAll();
  read.onsuccess=()=>{resolve(read.result||[]);db.close()};
  read.onerror=()=>{reject(read.error);db.close()};
 };
})}
function deletePhoto(photoId,spotId){return new Promise((resolve,reject)=>{
 const req=indexedDB.open(DB,1);req.onerror=()=>reject(req.error);
 req.onsuccess=()=>{const db=req.result;const tx=db.transaction('photos','readwrite');const store=tx.objectStore('photos');
 tx.oncomplete=()=>{db.close();resolve()};tx.onabort=()=>{db.close();reject(tx.error||Error('Error al borrar'))};
 const lookup=store.get(photoId);lookup.onsuccess=()=>{if(lookup.result?.spotId===spotId)store.delete(photoId)};
 };
})}
function el(tag,cls,text){const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node}
function buildGroup(name,records,spotId){
 const group=el('details','vs-gallery-seta');
 const label=el('summary','vs-gallery-summary');
 const title=el('strong','',name+' · '+records.length+' foto'+(records.length===1?'':'s'));
 label.append(title);
 const preview=el('div','vs-gallery-preview');
 for(const p of records.slice(0,3)){
  const img=el('img');img.src=p.data;img.alt='Vista de '+name;img.loading='lazy';preview.append(img);
 }
 if(records.length>3)preview.append(el('span','vs-gallery-more','+'+(records.length-3)));
 label.append(preview);group.append(label);
 const body=el('div','vs-gallery-images');
 if(!records.length)body.append(el('p','notice','Todavía no hay fotos de esta seta.'));
 for(const p of records){
  const figure=el('figure','vs-gallery-image');
  const img=el('img');img.src=p.data;img.alt=p.name||'Fotografía de '+name;img.loading='lazy';
  const actions=el('figcaption');
  const remove=el('button','','Eliminar foto');remove.type='button';
  remove.onclick=async()=>{
   if(!confirm('¿Eliminar definitivamente esta fotografía de «'+name+'»?'))return;
   remove.disabled=true;
   try{await deletePhoto(p.id,spotId);document.dispatchEvent(new CustomEvent('vs:photos-updated',{detail:{spotId}}));}
   catch(e){alert('No se pudo eliminar: '+e.message);remove.disabled=false;}
  };
  actions.append(remove);figure.append(img,actions);body.append(figure);
 }
 group.append(body);return group;
}
let pending=false,rendering=false,again=false;
async function refresh(){
 if(rendering){again=true;return;}
 rendering=true;
 try{
  const list=document.getElementById('spotList');if(!list)return;
  const cards=[...list.querySelectorAll('.spot')];
  if(!cards.length)return;
  const photos=await getPhotos();
  let spots=[];
  try{spots=JSON.parse(localStorage.getItem('verasetas_spots_v02')||localStorage.getItem('verasetas_spots')||'[]')}catch{}
  const state=readGroups();
  cards.forEach((card,i)=>{
   const spot=spots[i],photoCard=card.querySelector('.vs-photo-card');
   if(!spot?.vsId||!photoCard)return;
   const grid=photoCard.querySelector('.vs-photo-grid');if(!grid)return;
   const owned=photos.filter(p=>p.spotId===spot.vsId);
   const info=state[spot.vsId]||{},valid=Array.isArray(info.groups)?info.groups.filter(g=>g&&typeof g.id==='string'&&typeof g.name==='string'):[];
   const assignments=info.assignments||{},allowed=new Set(valid.map(g=>g.id));
   const signature=JSON.stringify([owned.map(p=>[p.id,p.added]),valid.map(g=>[g.id,g.name]),owned.map(p=>allowed.has(assignments[p.id]?.groupId)?assignments[p.id]?.groupId:'')]);
   if(grid.dataset.gallerySignature===signature)return;
   const container=document.createDocumentFragment();
   for(const g of valid){container.append(buildGroup(g.name,owned.filter(p=>assignments[p.id]?.groupId===g.id),spot.vsId))}
   const unassigned=owned.filter(p=>!allowed.has(assignments[p.id]?.groupId));
   if(unassigned.length||!valid.length)container.append(buildGroup('Fotos anteriores sin separar',unassigned,spot.vsId));
   grid.replaceChildren(container);
   grid.dataset.gallerySignature=signature;
   grid.classList.add('vs-gallery-layout');
   const count=photoCard.querySelector('b');if(count&&count.textContent.startsWith('📸 Fotos privadas'))count.textContent='📸 Fotos privadas ('+owned.length+')';
  });
 }catch(e){console.warn('VeraSetas galería:',e)}
 finally{rendering=false;if(again){again=false;queueMicrotask(refresh)}}
}
function schedule(){if(pending)return;pending=true;queueMicrotask(()=>{pending=false;refresh()})}
function init(){
 const style=el('style');style.textContent=`
 .vs-photo-grid.vs-gallery-layout{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:10px}
 .vs-gallery-seta{min-width:0;border:1px solid #6c9079;border-radius:12px;padding:8px;background:#102e24}
 .vs-gallery-seta[open]{grid-column:1/-1}
 .vs-gallery-summary{cursor:pointer;list-style-position:inside;display:block}
 .vs-gallery-summary strong{display:block;font-size:15px;margin-bottom:8px}
 .vs-gallery-summary:focus-visible{outline:2px solid #a5e0b1;outline-offset:3px}
 .vs-gallery-preview{display:flex;gap:4px;align-items:center;min-height:74px}
 .vs-gallery-preview img{width:calc(33.33% - 3px);min-width:0;height:74px;object-fit:cover;border-radius:7px}
 .vs-gallery-preview .vs-gallery-more{font-size:13px;font-weight:bold}
 .vs-gallery-seta[open] .vs-gallery-preview{display:none}
 .vs-gallery-images{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:9px;margin:12px 0 2px}
 .vs-gallery-image{margin:0;min-width:0}
 .vs-gallery-image img{width:100%;height:130px;object-fit:cover;border-radius:8px}
 .vs-gallery-image button{width:100%;margin-top:5px}
 .vs-photo-card>.vs-add-photo{margin-top:9px}
 `;
 document.head.append(style);
 const root=document.getElementById('panelBody');if(!root)return;
 const observer=new MutationObserver(changes=>{
  if(changes.some(c=>[...c.addedNodes].some(n=>n.nodeType===1&&(n.matches?.('.vs-photo-card,.spot,.vs-photo-grid')||n.querySelector?.('.vs-photo-card')))))schedule();
 });
 observer.observe(root,{childList:true,subtree:true});
 document.addEventListener('vs:photos-updated',schedule);
 document.addEventListener('vs:groups-updated',schedule);
 document.querySelectorAll('[data-tab="spots"]').forEach(b=>b.addEventListener('click',schedule));
 schedule();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
