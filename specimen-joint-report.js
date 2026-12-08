/* VeraSetas — informe conjunto por ejemplar. Solo lectura de imágenes y metadatos;
   no envía datos ni identifica especies o comestibilidad. */
(()=>{
'use strict';
const GROUP_KEY='verasetas_specimens_v1',NOTES_KEY='verasetas_photo_observations_v1';
function safeRead(key){try{const x=JSON.parse(localStorage.getItem(key)||'{}');return x&&typeof x==='object'&&!Array.isArray(x)?x:{}}catch{return {}}}
function getPhotos(){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('verasetas-private-photos-v1',1);
  req.onerror=()=>reject(req.error);
  req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('photos'))req.result.createObjectStore('photos',{keyPath:'id'});};
  req.onsuccess=()=>{
   const db=req.result;
   const q=db.transaction('photos','readonly').objectStore('photos').getAll();
   q.onsuccess=()=>{resolve(q.result||[]);db.close()};
   q.onerror=()=>{reject(q.error);db.close()};
  };
 });
}
function getReports(){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('verasetas-photo-analysis-v1',1);
  req.onerror=()=>reject(req.error);
  req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('reports'))req.result.createObjectStore('reports',{keyPath:'photoId'});};
  req.onsuccess=()=>{
   const db=req.result;
   const q=db.transaction('reports','readonly').objectStore('reports').getAll();
   q.onsuccess=()=>{resolve(q.result||[]);db.close()};
   q.onerror=()=>{reject(q.error);db.close()};
  };
 });
}
const REQUIRED=[['cap','Sombrero'],['underside','Láminas o poros'],['stem','Pie y base'],['habitat','Hábitat']];
function compile(spotId,groups,photos,observations,reports){
 const assignments=groups.assignments||{},lookup=new Map(reports.map(r=>[r.photoId,r]));
 return (groups.groups||[]).map(g=>{
  const selected=photos.filter(p=>assignments[p.id]?.groupId===g.id);
  const views=new Set(selected.map(p=>assignments[p.id]?.view));
  const missing=REQUIRED.filter(([id])=>!views.has(id)).map(([,name])=>name);
  const detail=selected.map(p=>({
   photoId:p.id,name:p.name||'',added:p.added||null,
   view:assignments[p.id]?.view||'unassigned',
   observation:observations[p.id]||null,
   metrics:lookup.get(p.id)?.metrics||null
  }));
  const declared=detail.filter(x=>x.observation?.species).map(x=>x.observation.species.trim()).filter(Boolean);
  const distinct=[...new Set(declared)];
  const reviewCount=detail.filter(x=>x.observation?.status==='expert'&&x.observation?.expert).length;
  return {specimenId:g.id,name:g.name,spotId,photoCount:selected.length,missingViews:missing,
   candidateNames:distinct,reviewedPhotoCount:reviewCount,photos:detail};
 });
}
function textRow(node,label,value){
 const p=document.createElement('p');p.className='notice';
 const b=document.createElement('b');b.textContent=label+': ';
 p.append(b,document.createTextNode(String(value)));node.append(p);
}
function downloadJSON(payload){
 const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download='verasetas-informe-ejemplares-'+new Date().toISOString().slice(0,10)+'.json';
 a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function show(root,result){
 root.replaceChildren();
 const h=document.createElement('h4');h.textContent='Informe conjunto de ejemplares';root.append(h);
 const warning=document.createElement('p');warning.className='notice';
 warning.textContent='Este informe reúne fotos y anotaciones. No identifica especies ni comprueba si son comestibles. Las identificaciones anotadas por usuarios no son verificaciones independientes.';
 root.append(warning);
 if(!result.length){textRow(root,'Ejemplares','No hay ejemplares agrupados todavía. Usa «+ Nuevo ejemplar» y asigna las fotografías.');return;}
 for(const g of result){
  const card=document.createElement('details');card.className='vs-specimen-joint-card';
  const sum=document.createElement('summary');sum.textContent=g.name+' · '+g.photoCount+' fotografías';card.append(sum);
  textRow(card,'Vistas pendientes',g.missingViews.length?g.missingViews.join(', '):'Todas las vistas recomendadas están etiquetadas');
  textRow(card,'Nombres anotados (sin verificar)',g.candidateNames.join(', ')||'Ninguno');
  textRow(card,'Fotos con revisión declarada',g.reviewedPhotoCount+' de '+g.photoCount);
  if(g.candidateNames.length>1){
   const conflict=document.createElement('p');conflict.className='notice';
   conflict.textContent='Atención: hay nombres de especie diferentes para el mismo ejemplar. Revisa las anotaciones antes de usarlas como referencia.';
   card.append(conflict);
  }
  for(const p of g.photos){
   const item=document.createElement('p');item.className='notice';
   item.textContent=(p.name||'Fotografía')+' · '+p.view+' · '+(p.observation?.species||'Sin especie anotada')+(p.metrics?' · Análisis de color disponible':' · Sin análisis cromático');
   card.append(item);
  }
  root.append(card);
 }
 const btn=document.createElement('button');btn.type='button';btn.textContent='Exportar informe conjunto (sin imágenes)';
 btn.onclick=()=>downloadJSON({type:'verasetas-joint-specimen-report',version:1,created:new Date().toISOString(),specimens:result});
 root.append(btn);
}
let inProgress=false,rerun=false;
async function build(){
 if(inProgress){rerun=true;return;}
 const list=document.getElementById('spotList');if(!list)return;
 inProgress=true;
 try{
  const [photos,reports]=await Promise.all([getPhotos(),getReports()]);
  const groups=safeRead(GROUP_KEY),observations=safeRead(NOTES_KEY);
  let spots=[];try{spots=JSON.parse(localStorage.getItem('verasetas_spots_v02')||localStorage.getItem('verasetas_spots')||'[]')}catch{}
  [...list.querySelectorAll('.spot')].forEach((card,i)=>{
   const spot=spots[i],photoCard=card.querySelector('.vs-photo-card');
   if(!spot?.vsId||!photoCard||photoCard.querySelector('.vs-joint-report'))return;
   const box=document.createElement('details');box.className='vs-joint-report';
   const summary=document.createElement('summary');summary.textContent='Informe conjunto por ejemplar';box.append(summary);
   const inner=document.createElement('div');box.append(inner);
   const button=document.createElement('button');button.type='button';button.textContent='Actualizar informe';
   const refresh=()=>{
    const bySpot=photos.filter(p=>p.spotId===spot.vsId);
    const group=groups[spot.vsId]||{groups:[],assignments:{}};
    show(inner,compile(spot.vsId,group,bySpot,observations,reports));
   };
   button.onclick=async()=>{
    button.disabled=true;
    try{
     const [freshPhotos,freshReports]=await Promise.all([getPhotos(),getReports()]);
     show(inner,compile(spot.vsId,safeRead(GROUP_KEY)[spot.vsId]||{groups:[],assignments:{}},
      freshPhotos.filter(p=>p.spotId===spot.vsId),safeRead(NOTES_KEY),freshReports));
    }catch(e){inner.textContent='No se pudo actualizar: '+e.message}
    finally{button.disabled=false}
   };
   box.append(button);photoCard.append(box);refresh();
  });
 }catch(e){console.warn('VeraSetas informe conjunto:',e)}
 finally{inProgress=false;if(rerun){rerun=false;queueMicrotask(build)}}
}
let scheduled=false;
function schedule(){if(scheduled)return;scheduled=true;queueMicrotask(()=>{scheduled=false;build()})}
function init(){
 const root=document.getElementById('panelBody');if(!root)return;
 const style=document.createElement('style');style.textContent='.vs-joint-report{margin:10px 0;padding:9px;border:1px solid #6c9079;border-radius:10px;background:#102e24}.vs-joint-report summary{cursor:pointer;font-weight:bold}.vs-specimen-joint-card{margin:7px 0;padding:7px;border:1px solid #486b53;border-radius:7px}.vs-joint-report button{margin:7px 0}';
 document.head.append(style);
 new MutationObserver(schedule).observe(root,{childList:true,subtree:true});schedule();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();