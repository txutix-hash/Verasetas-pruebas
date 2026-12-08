/* VeraSetas — identificación sencilla, proveedor externo opcional.
   No hace predicciones locales; muestra solo respuestas auténticas del servicio.
   Fotos y coordenadas se envían únicamente al pulsar el botón y confirmar. */
(()=>{
'use strict';
const CONFIG='verasetas_identifier_endpoint_v1';
const ADMIN_MODE=new URLSearchParams(location.search).has('identificacion_config');
const RESULT='verasetas_photo_identification_v1';
const PUBLIC_CONFIG='./identification-config.json';
let endpoint=getConfig();
function resultKey(spotId,groupId){return spotId+'::'+(groupId||'legacy');}
async function loadPublicConfig(){
 try{
  const response=await fetch(PUBLIC_CONFIG,{cache:'no-store'});
  if(!response.ok)return '';
  const conf=await response.json();
  return conf?.enabled===true&&validURL(conf.endpoint)?conf.endpoint:'';
 }catch{return ''}
}
const OBSERVATIONS='verasetas_photo_observations_v1';
const GROUPS='verasetas_specimens_v1';
function readGroups(){try{const x=JSON.parse(localStorage.getItem(GROUPS)||'{}');return x&&typeof x==='object'&&!Array.isArray(x)?x:{}}catch{return {}}}
function groupsFor(all,id){if(!all[id]||!Array.isArray(all[id].groups))all[id]={groups:[],assignments:{}};if(!all[id].assignments||typeof all[id].assignments!=='object')all[id].assignments={};return all[id]}
function saveGroups(all){localStorage.setItem(GROUPS,JSON.stringify(all));document.dispatchEvent(new CustomEvent('vs:groups-updated'))}
const validURL=value=>{try{const u=new URL(value);return u.protocol==='https:'&&!!u.hostname}catch{return false}};
function getConfig(){try{return localStorage.getItem(CONFIG)||''}catch{return ''}}
function getResult(){try{return JSON.parse(localStorage.getItem(RESULT)||'{}')||{}}catch{return {}}}
function photos(){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('verasetas-private-photos-v1',1);
  req.onerror=()=>reject(req.error);
  req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('photos'))req.result.createObjectStore('photos',{keyPath:'id'});};
  req.onsuccess=()=>{
   const db=req.result,q=db.transaction('photos','readonly').objectStore('photos').getAll();
   q.onsuccess=()=>{resolve(q.result||[]);db.close()};
   q.onerror=()=>{reject(q.error);db.close()};
  };
 });
}
function dbWrite(spotId,files){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('verasetas-private-photos-v1',1);
  req.onerror=()=>reject(req.error);
  req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('photos'))req.result.createObjectStore('photos',{keyPath:'id'});};
  req.onsuccess=async()=>{
   const db=req.result;
   try{
    const converted=[];
    for(const f of files.slice(0,8)){
     if(!f.type.startsWith('image/'))continue;
     const data=await new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=()=>no(reader.error);reader.readAsDataURL(f)});
     if(data.length>8000000)throw Error('Imagen demasiado grande: '+f.name);
     converted.push({id:'photo-'+Date.now()+'-'+Math.random().toString(36).slice(2),spotId,data,name:f.name,added:new Date().toISOString()});
    }
    const tx=db.transaction('photos','readwrite');
    tx.oncomplete=()=>{db.close();resolve(converted.map(x=>x.id))};
    tx.onerror=()=>{db.close();reject(tx.error)};
    for(const p of converted)tx.objectStore('photos').put(p);
   }catch(e){db.close();reject(e)}
  };
 });
}
function removePhotoRecords(ids,spotId){
 if(!ids.length)return Promise.resolve();
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('verasetas-private-photos-v1',1);
  req.onerror=()=>reject(req.error);
  req.onsuccess=()=>{
   const db=req.result;
   let tx;
   try{
    tx=db.transaction('photos','readwrite');
    const store=tx.objectStore('photos');
    tx.oncomplete=()=>{db.close();resolve()};
    tx.onabort=()=>{db.close();reject(tx.error||Error('No se pudieron eliminar las fotografías'))};
    tx.onerror=()=>{};
    for(const id of ids){
     const get=store.get(id);
     get.onsuccess=()=>{if(get.result?.spotId===spotId)store.delete(id)};
    }
   }catch(e){db.close();reject(e)}
  };
 });
}
function compress(data){
 return new Promise((resolve,reject)=>{
  const img=new Image();
  img.onload=()=>{
   const scale=Math.min(1,960/Math.max(img.naturalWidth,img.naturalHeight));
   const canvas=document.createElement('canvas');
   canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));
   canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
   canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
   resolve(canvas.toDataURL('image/jpeg',0.70).split(',')[1]);
  };
  img.onerror=()=>reject(Error('Imagen no válida'));img.src=data;
 });
}
function element(tag,text,className){
 const e=document.createElement(tag);if(text!==undefined)e.textContent=text;
 if(className)e.className=className;return e;
}
function addUI(card,spot){
 const photoCard=card.querySelector('.vs-photo-card');if(!photoCard||photoCard.querySelector('.vs-simple-identify'))return;
 const root=element('section',undefined,'vs-simple-identify');
 const heading=element('h3','🍄 Identificar seta');root.append(heading);
 root.append(element('p','Sube varias fotos de la misma seta, marca cuáles corresponden a ella y pulsa Identificar. Se tendrá en cuenta la ubicación guardada del setal.','notice'));
 const grouping=element('div',undefined,'vs-mushroom-simple-groups');
 const groupLabel=element('label','Seta del setal');const groupChoice=document.createElement('select');
 groupChoice.setAttribute('aria-label','Seleccionar seta del setal');
 const newMushroom=element('button','+ Añadir otra seta');newMushroom.type='button';
 const removeMushroom=element('button','Eliminar seta');removeMushroom.type='button';
 grouping.append(groupLabel,groupChoice,newMushroom,removeMushroom);root.append(grouping);
 function updateDeleteButton(){
  removeMushroom.hidden=!groupChoice.value;
 }
 function availableGroups(){
  const storage=groupsFor(readGroups(),spot.vsId);
  return storage.groups.filter(g=>g&&typeof g.id==='string'&&typeof g.name==='string');
 }
 function refreshGroups(preferred){
  const current=preferred===undefined?groupChoice.value:preferred;
  const groups=availableGroups();
  groupChoice.replaceChildren();
  for(const [id,name] of [['','Fotos anteriores (sin separar)'],...groups.map(g=>[g.id,g.name])]){
   const option=document.createElement('option');option.value=id;option.textContent=name;groupChoice.append(option);
  }
  groupChoice.value=groups.some(g=>g.id===current)?current:'';
  updateDeleteButton();
 }
 newMushroom.onclick=()=>{
  try{
   const all=readGroups(),dst=groupsFor(all,spot.vsId);
   const id='seta-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
   dst.groups.push({id,name:'Seta '+(dst.groups.length+1),createdAt:new Date().toISOString()});
   saveGroups(all);refreshGroups(id);results.replaceChildren();updateChoices();showLastResult();
   message.textContent='Nueva seta creada. Sube ahora varias fotos de esta misma seta.';
  }catch(e){message.textContent='No se pudo crear la seta: '+e.message;}
 };
 groupChoice.onchange=()=>{updateDeleteButton();results.replaceChildren();updateChoices();showLastResult()};
 removeMushroom.onclick=async()=>{
  const id=groupChoice.value;
  const before=readGroups(),storage=groupsFor(before,spot.vsId);
  const selected=storage.groups.find(g=>g.id===id);
  if(!id||!selected){message.textContent='Selecciona una seta para eliminar.';return;}
  let assigned;
  try{
   const records=await photos();
   assigned=records.filter(p=>p.spotId===spot.vsId&&storage.assignments[p.id]?.groupId===id).map(p=>p.id);
  }catch(e){message.textContent='No se pueden revisar las fotos. No se ha eliminado nada: '+e.message;return;}
  const choice=prompt('Eliminar '+selected.name+' ('+assigned.length+' foto(s)):\n\n1 = Quitar solo esta seta, CONSERVAR fotos\n2 = Borrar esta seta Y SUS FOTOS originales\n\nCancelar = no cambiar nada','1');
  if(choice===null)return;
  if(choice.trim()==='1'){
   if(!confirm('¿Confirmas quitar «'+selected.name+'»? Sus '+assigned.length+' fotos se CONSERVARÁN en «Fotos anteriores».'))return;
   try{
    const current=readGroups(),store=groupsFor(current,spot.vsId);
    if(!store.groups.some(g=>g.id===id))throw Error('La seta ya no existe.');
    store.groups=store.groups.filter(g=>g.id!==id);
    for(const [photoId,assignment] of Object.entries(store.assignments)){
     if(assignment?.groupId===id)delete store.assignments[photoId];
    }
    saveGroups(current);refreshGroups('');results.replaceChildren();await updateChoices();
    message.textContent='Seta eliminada. Sus fotografías se conservan en «Fotos anteriores».';
   }catch(e){message.textContent='No se pudo quitar la seta: '+e.message}
   return;
  }
  if(choice.trim()!=='2'){message.textContent='Opción no reconocida. No se ha eliminado nada.';return;}
  if(!confirm('ELIMINACIÓN PERMANENTE: se borrarán las '+assigned.length+' fotografías originales de «'+selected.name+'». No se pueden recuperar desde VeraSetas. ¿Continuar?'))return;
  if(!confirm('Última confirmación: ¿BORRAR DEFINITIVAMENTE estas fotografías y esta seta?'))return;
  removeMushroom.disabled=true;
  try{
   // Delete exact photo IDs after checking their spot. Never touch other setas.
   await removePhotoRecords(assigned,spot.vsId);
   const current=readGroups(),store=groupsFor(current,spot.vsId);
   store.groups=store.groups.filter(g=>g.id!==id);
   for(const [photoId,assignment] of Object.entries(store.assignments)){
    if(assignment?.groupId===id)delete store.assignments[photoId];
   }
   saveGroups(current);
   try{
    const obs=JSON.parse(localStorage.getItem(OBSERVATIONS)||'{}');
    if(obs&&typeof obs==='object'&&!Array.isArray(obs)){
     for(const photoId of assigned)delete obs[photoId];
     localStorage.setItem(OBSERVATIONS,JSON.stringify(obs));
    }
   }catch(e){console.warn('No se pudieron limpiar las fichas antiguas',e)}
   refreshGroups('');results.replaceChildren();await updateChoices();
   message.textContent='Seta y sus fotografías eliminadas. Las otras setas y el setal siguen guardados.';
   // Rebuild private gallery so removed photos do not remain visible.
   document.dispatchEvent(new CustomEvent('vs:photos-updated',{detail:{spotId:spot.vsId}}));
   photoCard.remove();
   const tab=document.querySelector('[data-tab="spots"]');
   if(tab)tab.click();
  }catch(e){message.textContent='No se pudo completar la eliminación: '+e.message+'. Reabre el setal y comprueba las fotos antes de repetir.'}
  finally{removeMushroom.disabled=false}
 };
 function belongs(p){
  const assigned=groupsFor(readGroups(),spot.vsId).assignments[p.id]?.groupId||'';
  return assigned===groupChoice.value;
 }
 async function updateChoices(selectedIds=[]){
  try{const own=(await photos()).filter(p=>p.spotId===spot.vsId&&belongs(p));
   renderChoices(own,selectedIds);
  }catch(e){message.textContent='No se pudieron leer las fotos: '+e.message;}
 }
 refreshGroups();
 const upload=element('button','📷 Subir fotos de esta seta');upload.type='button';
 const file=document.createElement('input');file.type='file';file.accept='image/*';file.multiple=true;file.hidden=true;
 upload.onclick=()=>file.click();
 file.onchange=async()=>{
  if(!file.files?.length)return;
  upload.disabled=true;
  try{
   const ids=await dbWrite(spot.vsId,[...file.files]);
   message.textContent=ids.length+' foto(s) guardadas. Seleccionadas '+Math.min(ids.length,5)+' para esta identificación. Puedes abrir el setal de nuevo para verlas en la galería.';
   const allGroups=readGroups(),storage=groupsFor(allGroups,spot.vsId);
   for(const id of ids)storage.assignments[id]={groupId:groupChoice.value,view:'unassigned'};
   try{saveGroups(allGroups)}catch(e){message.textContent='Fotos guardadas, pero no se pudo guardar su agrupación: '+e.message;}
   await updateChoices(ids.slice(0,5));
   selectDetails.open=true;
   document.dispatchEvent(new CustomEvent('vs:photos-updated',{detail:{spotId:spot.vsId}}));
  }catch(e){message.textContent='No se pudieron guardar las fotos: '+e.message}
  finally{upload.disabled=false;file.value=''}
 };
 root.append(upload,file);
 const assignOld=element('button','Incluir fotos seleccionadas en otra seta');assignOld.type='button';assignOld.hidden=true;
 assignOld.onclick=()=>{
  const marked=[...chooser.querySelectorAll('input:checked')].map(e=>e.value);
  const target=availableGroups();
  if(!marked.length){message.textContent='Selecciona alguna fotografía anterior.';return;}
  if(!target.length){message.textContent='Primero pulsa «Añadir otra seta».';return;}
  const options=target.map((g,i)=>(i+1)+' · '+g.name).join('\\n');
  const answer=prompt('¿A qué seta pertenecen estas '+marked.length+' fotos?\\n'+options,'1');
  if(answer===null)return;
  const index=Number(answer)-1;
  if(!Number.isInteger(index)||!target[index]){message.textContent='Elige un número válido.';return;}
  try{
   const all=readGroups(),store=groupsFor(all,spot.vsId);
   for(const id of marked)store.assignments[id]={groupId:target[index].id,view:store.assignments[id]?.view||'unassigned'};
   saveGroups(all);refreshGroups(target[index].id);updateChoices(marked.slice(0,5));
   message.textContent=marked.length+' fotografía(s) asociadas a '+target[index].name+'.';
  }catch(e){message.textContent='No se pudieron mover las fotos: '+e.message;}
 };
 root.append(assignOld);
 const selectDetails=document.createElement('details');selectDetails.className='vs-gallery-identify-select';
 selectDetails.append(element('summary','Seleccionar fotografías para identificar'));
 const chooser=element('div',undefined,'vs-simple-choices');selectDetails.append(chooser);root.append(selectDetails);
 const run=element('button','🔎 Identificar especie');run.type='button';run.className='vs-identify-primary';root.append(run);
 if(!endpoint){
  run.disabled=true;run.textContent='🔎 Identificación automática pendiente';
  root.append(element('p','Comprobando si el motor automático está disponible. Si aún no está activado, puedes abrir Champignouf y seleccionar allí tus fotos.','notice vs-identifier-pending'));
  const demo=element('a','🍄 Abrir Champignouf · Identificar setas');
  demo.href='https://apps.apple.com/es/app/identificar-de-setas-hongos/id1227854971';demo.target='_blank';demo.rel='noopener noreferrer';
  demo.className='vs-identify-demo';root.append(demo);
 }
 const manual=document.createElement('details');manual.className='vs-manual-candidate';
 manual.append(element('summary','Guardar especie sugerida en el setal'));
 const manualHelp=element('p','Después de consultar Champignouf, escribe la especie que te propone. Se guardará como candidata sin confirmar para las fotografías marcadas, nunca como comestible.','notice');
 const manualInput=document.createElement('input');manualInput.type='text';manualInput.maxLength=120;
 manualInput.placeholder='Nombre de la especie sugerida';manualInput.autocomplete='off';manualInput.style.width='100%';
 const manualSave=element('button','Guardar sugerencia en estas fotos');manualSave.type='button';
 const manualStatus=element('p','','notice');manualStatus.setAttribute('role','status');
 manualSave.onclick=()=>{
  const name=manualInput.value.trim();
  const selected=[...chooser.querySelectorAll('input:checked')].map(e=>e.value);
  if(name.length<3){manualStatus.textContent='Escribe el nombre de la especie sugerida.';return;}
  if(!selected.length){manualStatus.textContent='Selecciona las fotografías del mismo ejemplar.';return;}
  if(selected.length>8){manualStatus.textContent='Selecciona como máximo 8 fotos para una ficha.';return;}
  try{
   const stored=JSON.parse(localStorage.getItem(OBSERVATIONS)||'{}');
   const data=stored&&typeof stored==='object'&&!Array.isArray(stored)?stored:{};
   const stamp=new Date().toISOString();
   for(const id of selected){
    const previous=data[id]&&typeof data[id]==='object'?data[id]:{};
    const previousNotes=String(previous.notes||'');
    const suffix='Sugerencia introducida manualmente desde Champignouf ('+stamp.slice(0,10)+'); no verificada.';
    data[id]={...previous,species:name,status:'candidate',expert:'',notes:(previousNotes?previousNotes+'\\n':'')+suffix,updatedAt:stamp};
   }
   localStorage.setItem(OBSERVATIONS,JSON.stringify(data));
   manualStatus.textContent='Guardada como sugerencia sin confirmar en '+selected.length+' foto(s). No determina si la seta es comestible.';
  }catch(e){manualStatus.textContent='No se pudo guardar la sugerencia: '+e.message;}
 };
 manual.append(manualHelp,manualInput,manualSave,manualStatus);root.append(manual);
 const message=element('p','','notice');message.setAttribute('role','status');root.append(message);
 const results=element('div',undefined,'vs-simple-results');root.append(results);
 const advanced=document.createElement('details');advanced.className='vs-simple-advanced';
 advanced.append(element('summary','Ajustes de identificación (solo una vez)'));
 advanced.append(element('p','VeraSetas necesita un servicio externo de reconocimiento. Configura la dirección HTTPS de tu servicio compatible; nunca pegues una clave secreta en esta página.','notice'));
 const url=document.createElement('input');url.type='url';url.placeholder='https://tu-servidor.example/identify';url.value=getConfig();url.autocomplete='off';url.style.width='100%';
 const save=element('button','Guardar conexión');
 save.type='button';save.onclick=()=>{
  const value=url.value.trim();
  if(value&&!validURL(value)){message.textContent='La dirección debe ser HTTPS';return;}
  try{if(value)localStorage.setItem(CONFIG,value);else localStorage.removeItem(CONFIG);message.textContent=value?'Conexión guardada para este navegador.':'Conexión desactivada.';endpoint=value;run.disabled=!value;run.textContent=value?'🔎 Identificar especie':'🔎 Identificación automática pendiente'}
  catch(e){message.textContent='No se pudo guardar la conexión: '+e.message}
 };
 advanced.append(url,save);if(ADMIN_MODE)root.append(advanced);
 function renderChoices(records,selectedIds=[]){
  chooser.replaceChildren();
  assignOld.hidden=!!groupChoice.value||!records.length;
  if(!records.length){chooser.append(element('p','Todavía no hay fotos en este setal.'));return;}
  const title=element('b',groupChoice.value?'Fotos de esta seta:':'Fotos anteriores sin separar:');chooser.append(title);
  records.forEach((p,i)=>{
   const label=element('label',undefined,'vs-simple-pick');
   const checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.value=p.id;
   checkbox.checked=selectedIds.length?selectedIds.includes(p.id):(groupChoice.value?i<5:records.length===1);
   const img=document.createElement('img');img.src=p.data;img.alt=p.name||'Fotografía';
   const span=element('span',p.name||'Foto '+(i+1));
   label.append(checkbox,img,span);chooser.append(label);
  });
  const advice=element('p','Puedes subir varias vistas de esta seta. Para otra seta, pulsa «Añadir otra seta». La identificación automática admite hasta 5 imágenes por consulta.','notice');chooser.append(advice);
 }
 function showSuggestions(data){
  results.replaceChildren();
  const suggestions=Array.isArray(data?.suggestions)?data.suggestions.slice(0,5):[];
  if(!suggestions.length){results.append(element('p','El servicio no ha devuelto especies candidatas.'));return;}
  results.append(element('h4','Posibles especies (sin confirmar)'));
  for(const s of suggestions){
   const name=typeof s.name==='string'?s.name:'Especie no indicada';
   const div=element('div',undefined,'vs-simple-suggestion');
   div.append(element('strong',name));
   const score=Number(s.probability);
   if(Number.isFinite(score)&&score>=0&&score<=1)div.append(element('span',' · Coincidencia del modelo: '+Math.round(score*100)+' %'));
   results.append(div);
  }
  results.append(element('p','⚠️ Los resultados pueden ser erróneos, incluso para setas mortales. No consumir basándose en esta identificación.','notice'));
 }
 run.onclick=async()=>{
  const configuredEndpoint=endpoint||getConfig();
  if(!configuredEndpoint||!validURL(configuredEndpoint)){message.textContent='El reconocimiento automático aún no está activado en VeraSetas. Puedes guardar fotografías, pero la aplicación todavía no puede identificar especies.';return;}
  const selected=[...chooser.querySelectorAll('input:checked')].map(e=>e.value);
  if(!selected.length){message.textContent='Marca al menos una foto de la seta.';return;}
  if(selected.length>5){message.textContent='Selecciona como máximo 5 fotos de la misma seta.';return;}
  if(!confirm('Se enviarán '+selected.length+' foto(s) y las coordenadas del setal al servicio externo de identificación. ¿Continuar?'))return;
  run.disabled=true;message.textContent='Consultando el servicio de identificación…';
  try{
   const all=await photos(),chosen=selected.map(id=>all.find(p=>p.id===id&&p.spotId===spot.vsId&&belongs(p)));
   const requestGroup=groupChoice.value;
   if(chosen.some(x=>!x))throw Error('Alguna imagen ya no está disponible.');
   const images=[];for(const p of chosen)images.push(await compress(p.data));
   const lat=Number(spot.lat),longitude=Number(spot.lon);
   const body={images,latitude:Number.isFinite(lat)?lat:null,longitude:Number.isFinite(longitude)?longitude:null,language:'es'};
   const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),30000);
   let response;
   try{response=await fetch(configuredEndpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:controller.signal})}finally{clearTimeout(timeout)}
   if(!response.ok)throw Error('Servicio no disponible ('+response.status+').');
   const result=await response.json();
   if(!Array.isArray(result?.suggestions))throw Error('La respuesta del servicio no tiene el formato esperado.');
   if(groupChoice.value===requestGroup)showSuggestions(result);
   const stored=getResult();stored[resultKey(spot.vsId,requestGroup)]={photoIds:selected,suggestions:result.suggestions.slice(0,5).map(s=>({name:s.name,probability:s.probability})),checkedAt:new Date().toISOString()};
   try{localStorage.setItem(RESULT,JSON.stringify(stored))}catch{}
   message.textContent='Resultado provisional obtenido. No confirma la especie ni su comestibilidad.';
  }catch(e){message.textContent='No se pudo identificar: '+e.message+' Comprueba la conexión al servicio y su configuración.'}
  finally{run.disabled=false}
 };
 photoCard.insertBefore(root,photoCard.firstChild);
 document.addEventListener('vs:photos-updated',e=>{if(e.detail?.spotId===spot.vsId)updateChoices()});
 async function showLastResult(){
  const selected=resultKey(spot.vsId,groupChoice.value),saved=getResult()[selected];
  if(!saved?.suggestions?.length||!saved.photoIds?.length)return;
  try{
   const all=await photos();
   if(saved.photoIds.every(id=>all.some(p=>p.id===id&&p.spotId===spot.vsId&&belongs(p))))showSuggestions(saved);
  }catch{}
 }
 photos().then(all=>{renderChoices(all.filter(p=>p.spotId===spot.vsId&&belongs(p)));showLastResult()}).catch(e=>{message.textContent='No se pudieron leer las fotografías: '+e.message});
 loadPublicConfig().then(remote=>{
  if(remote){endpoint=remote;run.disabled=false;run.textContent='🔎 Identificar especie automáticamente';const notice=root.querySelector('.vs-identifier-pending');if(notice)notice.textContent='Reconocimiento disponible. Al pulsar identificar podrás autorizar el envío de fotografías y coordenadas del setal.';const demo=root.querySelector('.vs-identify-demo');if(demo)demo.hidden=true;}
 }).catch(()=>{});

}
function init(){
 const style=document.createElement('style');style.textContent='.vs-gallery-identify-select{margin:10px 0}.vs-gallery-identify-select>summary{cursor:pointer;font-weight:bold;padding:9px;border:1px solid #6c9079;border-radius:8px}.vs-mushroom-simple-groups{display:flex;gap:8px;align-items:end;flex-wrap:wrap;margin:12px 0}.vs-mushroom-simple-groups label{width:100%;font-weight:bold}.vs-mushroom-simple-groups select{flex:1;min-width:180px;padding:8px}.vs-mushroom-simple-groups button{padding:9px}.vs-manual-candidate{margin:12px 0;padding:10px;border:1px solid #6c9079;border-radius:10px}.vs-manual-candidate summary{font-weight:bold;cursor:pointer}.vs-manual-candidate button{margin:8px 0}.vs-identify-demo{display:block;text-align:center;margin:10px 0;padding:13px;border-radius:10px;background:#357657;color:#fff;text-decoration:none;font-size:17px;font-weight:bold}.vs-simple-identify{padding:12px;margin-bottom:12px;border:2px solid #68a789;border-radius:12px;background:#102e24}.vs-simple-identify h3{margin:0 0 8px}.vs-simple-identify .vs-identify-primary{font-size:17px;font-weight:bold;width:100%;margin:12px 0;background:#387957}.vs-simple-choices{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}.vs-simple-choices>b,.vs-simple-choices>p{width:100%}.vs-simple-pick{display:flex;align-items:center;gap:5px;max-width:145px;flex-direction:column;border:1px solid #6c9079;padding:5px;border-radius:8px;overflow-wrap:anywhere}.vs-simple-pick img{width:100%;height:100px;object-fit:cover}.vs-simple-advanced{margin:8px 0}.vs-simple-suggestion{margin:6px 0;padding:7px;border:1px solid #6c9079}.vs-photo-card>.vs-specimen-panel,.vs-photo-card>.vs-joint-report{display:none}.vs-photo-card>.vs-simple-advanced-open .vs-specimen-panel{display:block}.vs-photo-card.vs-show-extra>.vs-specimen-panel,.vs-photo-card.vs-show-extra>.vs-joint-report{display:block}';
 document.head.append(style);
 const root=document.getElementById('panelBody');if(!root)return;
 function enhance(){
  let spots=[];try{spots=JSON.parse(localStorage.getItem('verasetas_spots_v02')||localStorage.getItem('verasetas_spots')||'[]')}catch{}
  [...document.querySelectorAll('#spotList .spot')].forEach((card,i)=>{
   const spot=spots[i];if(!spot?.vsId)return;
   addUI(card,spot);

  });
 }
 let scheduled=false;
 new MutationObserver(()=>{if(!scheduled){scheduled=true;queueMicrotask(()=>{scheduled=false;enhance()})}}).observe(root,{childList:true,subtree:true});
 enhance();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();