/* VeraSetas: organiza fotos existentes por ejemplar sin modificar sus datos.
   No identifica especies ni certifica comestibilidad. No transmite datos.
*/
(()=>{
'use strict';
const KEY='verasetas_specimens_v1';
const PHOTO_DB='verasetas-private-photos-v1';
const VIEWS=[['unassigned','Sin asignar'],['cap','Sombrero'],['underside','Láminas / poros'],['stem','Pie y base'],['habitat','Hábitat'],['other','Otro detalle']];
function read(){
 try{
  const v=JSON.parse(localStorage.getItem(KEY)||'{}');
  return v&&typeof v==='object'&&!Array.isArray(v)?v:{};
 }catch{return {};}
}
function write(v){localStorage.setItem(KEY,JSON.stringify(v));}
function allPhotos(){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open(PHOTO_DB,1);
  req.onerror=()=>reject(req.error);
  req.onsuccess=()=>{
   const db=req.result;
   if(!db.objectStoreNames.contains('photos')){db.close();resolve([]);return;}
   const q=db.transaction('photos','readonly').objectStore('photos').getAll();
   q.onsuccess=()=>{resolve(q.result||[]);db.close();};
   q.onerror=()=>{reject(q.error);db.close();};
  };
  req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('photos'))req.result.createObjectStore('photos',{keyPath:'id'});};
 });
}
function makeSelect(entries,value){
 const select=document.createElement('select');
 for(const [id,title] of entries){
  const option=document.createElement('option');option.value=id;option.textContent=title;
  select.append(option);
 }
 select.value=value||entries[0][0];return select;
}
function makeLabel(label,control){
 const wrapper=document.createElement('label');
 wrapper.className='vs-specimen-label';
 wrapper.append(document.createTextNode(label),control);return wrapper;
}
function getSpotGroups(state,id){
 if(!state[id]||!Array.isArray(state[id].groups))state[id]={groups:[],assignments:{}};
 if(!state[id].assignments||typeof state[id].assignments!=='object')state[id].assignments={};
 return state[id];
}
function exportData(data){
 const blob=new Blob([JSON.stringify({type:'verasetas-specimen-groups',version:1,exportedAt:new Date().toISOString(),data},null,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download='verasetas-ejemplares-'+new Date().toISOString().slice(0,10)+'.json';
 a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function details(panel,spotId,photos){
 const state=read(),store=getSpotGroups(state,spotId);
 const counts=new Map();
 for(const p of photos){
  const groupId=store.assignments[p.id]?.groupId;
  if(groupId)counts.set(groupId,(counts.get(groupId)||0)+1);
 }
 panel.replaceChildren();
 const heading=document.createElement('b');heading.textContent='🍄 Ejemplares del setal';panel.append(heading);
 const help=document.createElement('p');help.className='notice';
 help.textContent='Agrupa las distintas vistas de una misma seta. Las fotos originales permanecen intactas y privadas. No identifica especies ni comestibilidad.';
 panel.append(help);
 for(const group of store.groups){
  const line=document.createElement('div');line.className='vs-specimen-summary';
  const strong=document.createElement('strong');strong.textContent=group.name+' · '+(counts.get(group.id)||0)+' fotos';
  const rename=document.createElement('button');rename.type='button';rename.textContent='Renombrar';
  rename.onclick=()=>{
   const name=prompt('Nombre del ejemplar',group.name);
   if(name===null)return;
   const cleaned=name.trim().slice(0,65);
   if(!cleaned)return;
   const next=read();const found=getSpotGroups(next,spotId).groups.find(x=>x.id===group.id);
   if(found){try{found.name=cleaned;write(next);panel.dataset.version='';refresh();}catch(e){alert('No se pudo renombrar: '+e.message);}}
  };
  line.append(strong,rename);panel.append(line);
 }
 const create=document.createElement('button');create.type='button';create.textContent='+ Nuevo ejemplar';
 create.onclick=()=>{
  const name=prompt('Nombre del ejemplar (por ejemplo, Ejemplar 1)','Ejemplar '+(store.groups.length+1));
  if(name===null)return;
  const cleaned=name.trim().slice(0,65);
  if(!cleaned)return;
  const next=read();const dst=getSpotGroups(next,spotId);
  dst.groups.push({id:'ex-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2),name:cleaned,createdAt:new Date().toISOString()});
  try{write(next);panel.dataset.version='';refresh();}catch(e){alert('No se pudo guardar el ejemplar: '+e.message);}
 };
 const exportButton=document.createElement('button');exportButton.type='button';exportButton.textContent='Exportar grupos';
 exportButton.onclick=()=>exportData({[spotId]:getSpotGroups(read(),spotId)});
 const importButton=document.createElement('button');importButton.type='button';importButton.textContent='Importar grupos';
 const file=document.createElement('input');file.type='file';file.accept='.json,application/json';file.hidden=true;
 importButton.onclick=()=>file.click();
 file.onchange=async()=>{
  try{
   const selected=file.files?.[0];if(!selected)return;
   if(selected.size>1000000)throw Error('Archivo demasiado grande.');
   const raw=JSON.parse(await selected.text());
   if(raw.type!=='verasetas-specimen-groups'||raw.version!==1)throw Error('No es una copia de grupos de VeraSetas.');
   const incoming=raw.data?.[spotId];
   if(!incoming||!Array.isArray(incoming.groups)||!incoming.assignments||typeof incoming.assignments!=='object')throw Error('La copia no contiene grupos de este setal.');
   if(incoming.groups.length>200||Object.keys(incoming.assignments).length>3000)throw Error('La copia supera los límites previstos.');
   const validGroups=incoming.groups.filter(g=>g&&typeof g.id==='string'&&g.id.length<100&&typeof g.name==='string'&&g.name.length<100).map(g=>({id:g.id,name:g.name.slice(0,65),createdAt:g.createdAt||null}));
   const allowedIds=new Set(validGroups.map(g=>g.id));
   const validPhotoIds=new Set(photos.map(p=>p.id));
   const assignments={};
   for(const [id,value] of Object.entries(incoming.assignments)){
    if(!validPhotoIds.has(id)||!value||!allowedIds.has(value.groupId))continue;
    assignments[id]={groupId:value.groupId,view:VIEWS.some(v=>v[0]===value.view)?value.view:'unassigned'};
   }
   if(!confirm('¿Importar '+validGroups.length+' ejemplares y '+Object.keys(assignments).length+' asignaciones para este setal? Se combinarán con los datos actuales.'))return;
   const next=read(),dst=getSpotGroups(next,spotId),existing=new Set(dst.groups.map(g=>g.id));
   for(const g of validGroups)if(!existing.has(g.id))dst.groups.push(g);
   Object.assign(dst.assignments,assignments);
   write(next);panel.dataset.version='';refresh();
  }catch(e){alert('No se pudieron importar los grupos: '+e.message);}
  finally{file.value='';}
 };
 panel.append(create,exportButton,importButton,file);
 const status=document.createElement('p');status.className='notice';status.textContent='Importante: las copias anteriores de fotos no incluyen esta agrupación. Exporta también los grupos para conservarlos.';
 panel.append(status);
}
let busy=false,need=false;
async function refresh(){
 if(busy){need=true;return;}
 const list=document.getElementById('spotList');if(!list)return;
 busy=true;
 try{
  const photoRecords=await allPhotos();
  let spots=[];
  try{spots=JSON.parse(localStorage.getItem('verasetas_spots_v02')||localStorage.getItem('verasetas_spots')||'[]');}catch{}
  [...list.querySelectorAll('.spot')].forEach((card,index)=>{
   const spot=spots[index];
   const photoCard=card.querySelector('.vs-photo-card');
   if(!spot?.vsId||!photoCard)return;
   const own=photoRecords.filter(p=>p.spotId===spot.vsId);
   let panel=photoCard.querySelector('.vs-specimen-panel');
   if(!panel){panel=document.createElement('section');panel.className='vs-specimen-panel';photoCard.insertBefore(panel,photoCard.querySelector('.vs-photo-grid'));}
   if(panel.dataset.photoCount!==String(own.length)||panel.dataset.version!==String(read()[spot.vsId]?.groups?.length||0)){
    details(panel,spot.vsId,own);
    panel.dataset.photoCount=String(own.length);
    panel.dataset.version=String(read()[spot.vsId]?.groups?.length||0);
   }
   const gridItems=[...photoCard.querySelectorAll('.vs-photo-grid > div')];
   gridItems.forEach((item,i)=>{
    const photo=own[i];if(!photo||item.querySelector('.vs-specimen-controls'))return;
    const controls=document.createElement('div');controls.className='vs-specimen-controls';
    const current=read()[spot.vsId]?.assignments?.[photo.id]||{};
    const groups=read()[spot.vsId]?.groups||[];
    const groupSelect=makeSelect([['','Sin asignar'],...groups.map(g=>[g.id,g.name])],current.groupId||'');
    const viewSelect=makeSelect(VIEWS,current.view||'unassigned');
    function record(){
     const state=read(),storage=getSpotGroups(state,spot.vsId);
     storage.assignments[photo.id]={groupId:groupSelect.value,view:viewSelect.value};
     try{write(state);panel.dataset.photoCount='';refresh();}
     catch(e){alert('No se guardó la asignación: '+e.message);}
    }
    groupSelect.onchange=record;viewSelect.onchange=record;
    controls.append(makeLabel('Ejemplar',groupSelect),makeLabel('Vista',viewSelect));
    item.append(controls);
   });
   // Update dropdowns in place when new specimens are created or renamed.
   for(const item of gridItems){
    const select=item.querySelector('.vs-specimen-controls select');
    if(!select)continue;
    const currentValue=read()[spot.vsId]?.assignments?.[own[gridItems.indexOf(item)]?.id]?.groupId||'';
    const groups=read()[spot.vsId]?.groups||[];
    const oldOptions=[...select.options].map(x=>x.value+':'+x.textContent).join('|');
    const newOptions=[['','Sin asignar'],...groups.map(g=>[g.id,g.name])];
    if(oldOptions!==newOptions.map(x=>x.join(':')).join('|')){
     select.replaceChildren();
     for(const [id,name] of newOptions){const opt=document.createElement('option');opt.value=id;opt.textContent=name;select.append(opt);}
     select.value=currentValue;
    }
   }
  });
 }catch(e){console.warn('VeraSetas ejemplares:',e);}
 finally{busy=false;if(need){need=false;queueMicrotask(refresh);}}
}
let scheduled=false;
function schedule(){if(scheduled)return;scheduled=true;queueMicrotask(()=>{scheduled=false;refresh();});}
function init(){
 const root=document.getElementById('panelBody');if(!root)return;
 const style=document.createElement('style');style.textContent='.vs-specimen-panel{margin:8px 0;padding:10px;border:1px solid #6c9079;border-radius:10px;background:#102e24}.vs-specimen-panel button{margin:4px;padding:7px}.vs-specimen-summary{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;padding:4px 0}.vs-specimen-label{display:block;font-size:12px;margin:6px 0}.vs-specimen-label select{display:block;width:100%;margin-top:3px;min-width:0;font-size:13px}.vs-photo-grid>div{min-width:0}.vs-specimen-controls{margin-top:6px}.vs-photo-grid{grid-template-columns:repeat(auto-fit,minmax(170px,1fr))}';
 document.head.append(style);
 new MutationObserver(schedule).observe(root,{childList:true,subtree:true});
 schedule();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();