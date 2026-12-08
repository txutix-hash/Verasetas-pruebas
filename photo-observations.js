/* Private per-photo field notes. Never certifies edibility. */
(()=>{
'use strict';
const KEY='verasetas_photo_observations_v1';
const read=()=>{try{const value=JSON.parse(localStorage.getItem(KEY)||'{}');return value&&typeof value==='object'&&!Array.isArray(value)?value:{}}catch{return {}}};
const save=x=>localStorage.setItem(KEY,JSON.stringify(x));
function photos(){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('verasetas-private-photos-v1',1);
  req.onerror=()=>reject(req.error);
  req.onsuccess=()=>{
   const db=req.result;
   const q=db.transaction('photos','readonly').objectStore('photos').getAll();
   q.onsuccess=()=>{resolve(q.result||[]);db.close()};
   q.onerror=()=>{reject(q.error);db.close()};
  };
 });
}
function field(name,element){
 const l=document.createElement('label');l.textContent=name;l.append(element);
 l.style.cssText='display:block;font-size:12px;margin:6px 0';element.style.width='100%';
 return l;
}
function dropdown(entries,value){
 const e=document.createElement('select');
 for(const [id,title] of entries){const opt=document.createElement('option');opt.value=id;opt.textContent=title;e.append(opt)}
 e.value=value||entries[0][0];return e;
}
function addEditor(item,photo){
 if(item.querySelector('.vs-photo-observation'))return;
 const old=read()[photo.id]||{};
 const box=document.createElement('details');box.className='vs-photo-observation';
 box.style.cssText='padding:8px;margin-top:6px;background:#153b2a;border:1px solid #6c9079;border-radius:8px';
 const head=document.createElement('summary');head.textContent='Ficha de esta foto';box.append(head);
 const species=document.createElement('input');species.placeholder='Especie candidata';species.maxLength=120;species.value=old.species||'';
 const part=dropdown([['unknown','No indicada'],['whole','Seta completa'],['cap','Sombrero'],['hymenium','Láminas o poros'],['stipe','Pie y base'],['habitat','Hábitat'],['other','Otro detalle']],old.part);
 const status=dropdown([['unreviewed','Sin identificar'],['candidate','Especie sospechada'],['expert','Revisada por especialista']],old.status);
 const expert=document.createElement('input');expert.placeholder='Especialista o referencia';expert.maxLength=120;expert.value=old.expert||'';
 const notes=document.createElement('textarea');notes.rows=2;notes.maxLength=800;notes.value=old.notes||'';notes.placeholder='Notas y fecha real de captura';
 const warning=document.createElement('p');warning.className='notice';warning.textContent='Una identificación declarada revisada requiere especialista y especie. No significa que sea comestible ni segura.';
 const feedback=document.createElement('p');feedback.className='notice';feedback.setAttribute('aria-live','polite');
 const btn=document.createElement('button');btn.type='button';btn.textContent='Guardar ficha';
 btn.onclick=()=>{
  const name=species.value.trim(),who=expert.value.trim();
  if(status.value==='expert'&&(!name||!who)){feedback.textContent='Indica especie y especialista, o selecciona pendiente.';return}
  const all=read();all[photo.id]={species:name,part:part.value,status:status.value,expert:status.value==='expert'?who:'',notes:notes.value.trim(),updatedAt:new Date().toISOString()};
  try{save(all);feedback.textContent='Ficha guardada solo en este navegador.'}catch{feedback.textContent='No hay espacio para guardar la ficha.'}
 };
 const exportBtn=document.createElement('button');exportBtn.type='button';exportBtn.textContent='Exportar ficha';
 exportBtn.onclick=()=>{
  const saved=read()[photo.id];if(!saved){feedback.textContent='Guarda primero la ficha.';return}
  const blob=new Blob([JSON.stringify({type:'verasetas-photo-observation',photoId:photo.id,observation:saved},null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='verasetas-ficha.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
 };
 box.append(field('Especie candidata',species),field('Parte fotografiada',part),field('Identificación',status),field('Especialista (si existe)',expert),field('Notas',notes),warning,btn,exportBtn,feedback);
 item.append(box);
}
let working=false;
async function enhance(){
 if(working)return;
 const list=document.getElementById('spotList');if(!list)return;
 const cards=[...list.querySelectorAll('.spot')];
 if(!cards.some(c=>[...c.querySelectorAll('.vs-photo-grid > div')].some(i=>!i.querySelector('.vs-photo-observation'))))return;
 working=true;
 try{
  const images=await photos();let spots=[];
  try{spots=JSON.parse(localStorage.getItem('verasetas_spots_v02')||'[]')}catch{}
  cards.forEach((card,index)=>{
   const spot=spots[index];if(!spot?.vsId)return;
   const own=images.filter(p=>p.spotId===spot.vsId);
   [...card.querySelectorAll('.vs-photo-grid > div')].forEach((item,i)=>{if(own[i])addEditor(item,own[i])});
  });
 }catch(e){console.warn('VeraSetas fichas:',e)}
 finally{working=false}
}
let scheduled=false;
function schedule(){if(scheduled)return;scheduled=true;queueMicrotask(()=>{scheduled=false;enhance()})}
function boot(){const root=document.getElementById('panelBody');if(!root)return;new MutationObserver(schedule).observe(root,{childList:true,subtree:true});schedule()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();