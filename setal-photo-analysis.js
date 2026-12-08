/* VeraSetas — análisis fotográfico local de setales.
   Sin servicios externos, sin clasificación de especies, sin decisiones de comestibilidad.
   Indicadores cromáticos descriptivos: NO miden humedad, hábitat real ni salud del hongo.
*/
(()=>{
'use strict';
const PHOTO_DB='verasetas-private-photos-v1', ANALYSIS_DB='verasetas-photo-analysis-v1';
const STORE='photos', RESULT_STORE='reports';
const $=sel=>document.querySelector(sel);
const escapeText=x=>String(x??'');
function openDb(name,version,onUpgrade){
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open(name,version);
  request.onupgradeneeded=()=>onUpgrade?.(request.result);
  request.onerror=()=>reject(request.error||new Error('No se pudo abrir almacenamiento local'));
  request.onsuccess=()=>resolve(request.result);
 });
}
async function readAll(dbName,store,upgrade){
 const db=await openDb(dbName,1,upgrade);
 try{return await new Promise((resolve,reject)=>{
  const request=db.transaction(store,'readonly').objectStore(store).getAll();
  request.onsuccess=()=>resolve(request.result||[]);
  request.onerror=()=>reject(request.error);
 });}finally{db.close();}
}
async function saveResult(record){
 const db=await openDb(ANALYSIS_DB,1,d=>d.createObjectStore(RESULT_STORE,{keyPath:'photoId'}));
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction(RESULT_STORE,'readwrite');
  tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
  tx.objectStore(RESULT_STORE).put(record);
 });}finally{db.close();}
}
const allPhotos=()=>readAll(PHOTO_DB,STORE);
const reports=()=>readAll(ANALYSIS_DB,RESULT_STORE,d=>d.createObjectStore(RESULT_STORE,{keyPath:'photoId'}));
const getSpots=()=>{try{const arr=JSON.parse(localStorage.getItem('verasetas_spots_v02')||'[]');return Array.isArray(arr)?arr:[];}catch{return [];}};
function loadImage(data){
 return new Promise((resolve,reject)=>{
  const img=new Image();
  img.onload=()=>resolve(img);
  img.onerror=()=>reject(new Error('No se puede leer esta imagen.'));
  img.src=data;
 });
}
async function measure(data){
 const img=await loadImage(data);
 const dim=Math.min(128,Math.max(img.naturalWidth,img.naturalHeight));
 if(!dim)throw Error('La imagen no tiene dimensiones válidas.');
 const w=Math.max(1,Math.round(img.naturalWidth*dim/Math.max(img.naturalWidth,img.naturalHeight)));
 const h=Math.max(1,Math.round(img.naturalHeight*dim/Math.max(img.naturalWidth,img.naturalHeight)));
 const cv=document.createElement('canvas');cv.width=w;cv.height=h;
 const ctx=cv.getContext('2d',{willReadFrequently:true});
 if(!ctx)throw Error('No se pudo analizar la imagen en este navegador.');
 ctx.drawImage(img,0,0,w,h);
 const rgba=ctx.getImageData(0,0,w,h).data;
 let lum=0,green=0,brown=0,bright=0,checked=0,edges=0,totalEdges=0,previous=[];
 for(let y=0;y<h;y++){
  let left=null;
  for(let x=0;x<w;x++){
   const k=(y*w+x)*4,r=rgba[k],g=rgba[k+1],b=rgba[k+2];
   const v=(.2126*r+.7152*g+.0722*b);
   lum+=v;checked++;
   if(g>r*1.14&&g>b*1.10&&g>42)green++;
   if(r>g*1.10&&g>b*1.08&&r>48&&r<240)brown++;
   if(v>180)bright++;
   if(left!==null){edges+=Math.abs(v-left)>48?1:0;totalEdges++;}
   if(y>0){edges+=Math.abs(v-previous[x])>48?1:0;totalEdges++;}
   previous[x]=v;left=v;
  }
 }
 return {width:img.naturalWidth,height:img.naturalHeight,
   avgLight:Math.round(lum/checked),greenPct:Math.round(100*green/checked),
   brownPct:Math.round(100*brown/checked),brightPct:Math.round(100*bright/checked),
   contrastTransitions:Math.round(100*edges/Math.max(1,totalEdges))};
}
function row(parent,label,value){
 const p=document.createElement('p');p.className='vs-analysis-row';
 const b=document.createElement('b');b.textContent=label+': ';
 p.append(b,document.createTextNode(escapeText(value)));parent.append(p);
}
function downloadJson(data,filename){
 const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download=filename;a.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function renderResults(panel,items,previous){
 panel.replaceChildren();
 if(!items.length){row(panel,'Fotografías','Este setal todavía no tiene fotos. Añádelas antes de analizar.');return;}
 const title=document.createElement('h4');title.textContent='Resultado del análisis local';panel.append(title);
 const note=document.createElement('p');note.className='notice';
 note.textContent='Análisis de color, iluminación y contraste. No reconoce especies, no mide humedad y no identifica comestibilidad. Las características ecológicas deben verificarse en el campo.';
 panel.append(note);
 for(const item of items){
  const card=document.createElement('div');card.className='vs-analysis-result';
  row(card,'Imagen',item.name||'Fotografía');
  if(item.error){row(card,'Error',item.error);panel.append(card);continue;}
  const m=item.metrics;
  row(card,'Tamaño',m.width+' × '+m.height+' píxeles');
  row(card,'Luminosidad media',m.avgLight+'/255');
  row(card,'Píxeles con predominio verde',m.greenPct+' %');
  row(card,'Píxeles con tonos pardos',m.brownPct+' %');
  row(card,'Cambios fuertes de luminancia',m.contrastTransitions+' %');
  row(card,'Fecha guardada',item.added?.slice(0,10)||'Sin fecha');
  row(card,'Interpretación','Estos indicadores describen píxeles, no determinan vegetación, humedad ni especie.');
  panel.append(card);
 }
 const past=previous.filter(r=>!items.some(i=>i.photoId===r.photoId)).sort((a,b)=>a.added?.localeCompare(b.added||'')||0);
 if(past.length){
  const p=document.createElement('p');p.className='notice';
  p.textContent='Hay '+past.length+' informes de fotografías anteriores. Compara los valores solo si las fotos tienen iluminación y encuadre semejantes; las fechas son de incorporación, no necesariamente de captura.';
  panel.append(p);
 }
 const exportButton=document.createElement('button');exportButton.type='button';
 exportButton.textContent='Exportar informe JSON';
 exportButton.onclick=()=>downloadJson({type:'verasetas-local-photo-report',version:1,items,previousReports:past},'verasetas-informe-fotos-'+new Date().toISOString().slice(0,10)+'.json');
 panel.append(exportButton);
}
let busy=false;
async function analyze(card,spotId){
 if(busy)return;
 const panel=card.querySelector('.vs-analysis-output');
 const button=card.querySelector('.vs-analyze-photos');
 if(!panel||!button)return;
 busy=true;button.disabled=true;button.textContent='Analizando en este dispositivo…';
 try{
  const own=(await allPhotos()).filter(p=>p.spotId===spotId).slice(0,40);
  if(!own.length){renderResults(panel,[],[]);return;}
  const existing=(await reports()).filter(r=>r.spotId===spotId);
  const items=[];
  for(const p of own){
   const item={photoId:p.id,spotId,name:p.name||'',added:p.added||null,analyzedAt:new Date().toISOString()};
   try{item.metrics=await measure(p.data);}
   catch(err){item.error=String(err.message||err);}
   if(item.metrics)await saveResult(item);
   items.push(item);
  }
  renderResults(panel,items,existing);
 }catch(e){panel.textContent='No se pudo analizar: '+String(e.message||e)+'. No se han enviado datos.';}
 finally{busy=false;button.disabled=false;button.textContent='Analizar fotografías (local)';}
}
function attach(){
 const list=$('#spotList');if(!list)return;
 const spots=getSpots();
 list.querySelectorAll('.spot').forEach((card,i)=>{
  const spot=spots[i];
  const photo=card.querySelector('.vs-photo-card');
  if(!spot?.vsId||!photo||photo.querySelector('.vs-analyze-photos'))return;
  const btn=document.createElement('button');btn.className='vs-analyze-photos';btn.type='button';
  btn.textContent='Analizar fotografías (local)';
  const output=document.createElement('div');output.className='vs-analysis-output';output.setAttribute('aria-live','polite');
  const label=document.createElement('p');label.className='notice';
  label.textContent='Procesamiento en el iPad: color, luz y contraste. No identifica especies ni comestibilidad.';
  photo.append(btn,label,output);
  btn.onclick=()=>analyze(photo,spot.vsId);
 });
}
let scheduled=false;
function schedule(){if(scheduled)return;scheduled=true;queueMicrotask(()=>{scheduled=false;attach();});}
function init(){
 const body=$('#panelBody');
 if(!body)return;
 new MutationObserver(schedule).observe(body,{childList:true,subtree:true});
 schedule();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();