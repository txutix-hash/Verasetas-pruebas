/* VeraSetas — guía de hábitat basada en el catálogo, no identifica especies. */
(()=>{
'use strict';
const KEY='verasetas_setal_habitat_v1',GROUP_KEY='verasetas_specimens_v1',OBS='verasetas_photo_observations_v1';
const SPECIES=[
 ['Boletus edulis','Robles, castaños y algunos pinares','Verano–otoño','Suelo forestal; comprobar árboles vecinos y humedad tras lluvias.'],
 ['Boletus aereus','Encinas, alcornoques y robles de zonas cálidas','Finales de primavera–otoño','Robledales o encinares termófilos; observar la cobertura y lluvias recientes.'],
 ['Boletus pinophilus','Pinos y, en ocasiones, castaños','Primavera–otoño','Bosques de montaña; el nombre no garantiza asociación exclusiva con pinos.'],
 ['Boletus reticulatus','Robles, castaños y encinas','Finales de primavera–otoño','Frondosas; observar árboles presentes y humedad del suelo.'],
 ['Lactarius deliciosus','Pinos','Otoño–principios de invierno','Comprobar la presencia real de pinos; otras especies de Lactarius se parecen.'],
 ['Cantharellus cibarius','Bosques húmedos de frondosas','Primavera–otoño','Verificar sombra, humedad del suelo y especies arbóreas cercanas.'],
 ['Macrolepiota procera','Praderas, pastizales y claros de bosque','Otoño','Buscar claros herbosos; existen lepiotas muy tóxicas de aspecto similar.'],
 ['Amanita caesarea','Robles, encinas y castaños','Finales de verano–otoño','Revisar el hábitat y el desarrollo completo; puede confundirse con amanitas peligrosas.'],
 ['Amanita muscaria','Frondosas y coníferas','Otoño','Relacionada con varios árboles; tóxica, no consumir.'],
 ['Cyclocybe aegerita','Chopos, álamos y madera de frondosas','Primavera y otoño, con humedad','Buscar troncos y tocones de frondosas, especialmente en riberas.'],
 ['Craterellus cornucopioides','Robles y castaños de zonas frescas','Otoño–principios de invierno','Hojarasca, humedad y sombra; puede pasar desapercibida.'],
 ['Terfezia arenaria','Suelos arenosos y hierba turmera (Tuberaria guttata)','Primavera','Relación con planta hospedadora; la especie no se deduce por el suelo solamente.']
];
const TREES=[['','Sin comprobar'],['pinos','Pinos'],['robles','Robles'],['castanos','Castaños'],['encinas','Encinas'],['alcornoques','Alcornoques'],['chopos','Chopos / álamos'],['pradera','Pradera / claro'],['mixto','Bosque mixto'],['otro','Otro / no identificado']];
const $= (tag,text,klass)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(klass)n.className=klass;return n};
function read(key){try{const x=JSON.parse(localStorage.getItem(key)||'{}');return x&&typeof x==='object'&&!Array.isArray(x)?x:{}}catch{return {}}}
function getSpots(){try{const x=JSON.parse(localStorage.getItem('verasetas_spots_v02')||localStorage.getItem('verasetas_spots')||'[]');return Array.isArray(x)?x:[]}catch{return []}}
function ownPhotoCandidates(spotId,groupId){
 const groups=read(GROUP_KEY)[spotId]||{},assignments=groups.assignments||{},notes=read(OBS);
 const counts=new Map();
 for(const [id,value] of Object.entries(notes)){
  if((assignments[id]?.groupId||'')!==groupId)continue;
  if(groupId===''&&!Object.hasOwn(assignments,id))continue;
  const name=String(value?.species||'').trim();
  if(name&&value?.status==='candidate')counts.set(name,(counts.get(name)||0)+1);
 }
 return [...counts].sort((a,b)=>b[1]-a[1]).map(x=>x[0]);
}
function build(card,spot){
 const root=card.querySelector('.vs-simple-identify');if(!root||root.querySelector('.vs-ecology-guide'))return;
 const guide=$('details',undefined,'vs-ecology-guide');
 const summary=$('summary','🌳 Hábitat y época de aparición');guide.append(summary);
 const desc=$('p','Guía ecológica del catálogo: no identifica setas por fotografías ni confirma comestibilidad. Las épocas varían según la lluvia y el clima local.','notice');guide.append(desc);
 const treeLabel=$('label','Árbol dominante observado en este setal');
 const tree=document.createElement('select');tree.setAttribute('aria-label','Árbol dominante observado en el setal');
 for(const [id,label] of TREES){const option=$('option',label);option.value=id;tree.append(option)}
 tree.value=read(KEY)[spot.vsId]?.tree||'';
 const saved=$('p','','notice');
 tree.onchange=()=>{
  try{
   const all=read(KEY);
   all[spot.vsId]={...all[spot.vsId],tree:tree.value,updatedAt:new Date().toISOString()};
   localStorage.setItem(KEY,JSON.stringify(all));
   saved.textContent='Árbol observado guardado solo en este navegador.';
  }catch(e){saved.textContent='No se pudo guardar: '+e.message}
 };
 treeLabel.append(tree);guide.append(treeLabel,saved);
 const selectorLabel=$('label','Consultar especie del catálogo');
 const species=document.createElement('select');species.setAttribute('aria-label','Especie para consulta ecológica');
 const empty=$('option','Elige una especie (solo consulta)');empty.value='';species.append(empty);
 for(const [name] of SPECIES){const opt=$('option',name);opt.value=name;species.append(opt)}
 selectorLabel.append(species);guide.append(selectorLabel);
 const content=$('div',undefined,'vs-ecology-details');guide.append(content);
 const groupChoice=root.querySelector('.vs-mushroom-simple-groups select');
 let previousGroup=null,autoSpecies=null;
 function showSpecies(){
  const item=SPECIES.find(x=>x[0]===species.value);
  content.replaceChildren();if(!item){content.append($('p','Selecciona una especie para consultar su hábitat y época habituales.','notice'));return}
  const section=$('div',undefined,'vs-ecology-facts');
  for(const [title,value] of [['🌳 Árboles y hábitat',item[1]],['📅 Época habitual',item[2]],['🔎 Qué comprobar en el campo',item[3]]]){
   const p=$('p');const b=$('strong',title+': ');p.append(b,document.createTextNode(value));section.append(p);
  }
  section.append($('p','Referencia orientativa, no es una identificación. Una coincidencia de hábitat no demuestra la especie. No consumir basándose en esta guía.','notice'));
  content.append(section);
 }
 function refreshCandidate(){
  const groupId=groupChoice?.value||'';
  if(groupId===previousGroup)return;previousGroup=groupId;
  const candidates=ownPhotoCandidates(spot.vsId,groupId);
  const known=candidates.find(n=>SPECIES.some(x=>x[0].toLowerCase()===n.toLowerCase()));
  const hint=guide.querySelector('.vs-ecology-hint');
  if(hint)hint.remove();
  if(known){
   const advice=$('p','Sugerencia que ya guardaste para esta seta: '+known+'. Comprueba su ecología; no está confirmada.','notice vs-ecology-hint');
   selectorLabel.before(advice);species.value=SPECIES.find(x=>x[0].toLowerCase()===known.toLowerCase())[0];
   autoSpecies=known;
  }else if(autoSpecies){species.value='';autoSpecies=null}
  showSpecies();
 }
 species.onchange=()=>{autoSpecies=null;showSpecies()};
 root.append(guide);
 refreshCandidate();
 guide.addEventListener('toggle',()=>{if(guide.open)refreshCandidate()});
 if(groupChoice)groupChoice.addEventListener('change',()=>{previousGroup=null;refreshCandidate()});
 document.addEventListener('vs:groups-updated',()=>{previousGroup=null;refreshCandidate()});
}
let pending=false;
function refresh(){
 const cards=[...document.querySelectorAll('#spotList .spot')],spots=getSpots();
 cards.forEach((card,i)=>{if(spots[i]?.vsId)build(card,spots[i])});
}
function schedule(){if(pending)return;pending=true;queueMicrotask(()=>{pending=false;refresh()})}
function init(){
 const style=$('style');style.textContent='.vs-ecology-guide{margin:12px 0;padding:10px;border:1px solid #6c9079;border-radius:10px}.vs-ecology-guide>summary{cursor:pointer;font-weight:bold}.vs-ecology-guide label{display:block;font-weight:600;margin:12px 0}.vs-ecology-guide select{display:block;width:100%;margin-top:5px;padding:8px;max-width:100%}.vs-ecology-facts{margin-top:10px}.vs-ecology-facts p{margin:8px 0}';document.head.append(style);
 const panel=document.getElementById('panelBody');if(!panel)return;
 const mo=new MutationObserver(changes=>{if(changes.some(c=>[...c.addedNodes].some(n=>n.nodeType===1&&(n.matches?.('.vs-simple-identify,.spot')||n.querySelector?.('.vs-simple-identify')))))schedule()});
 mo.observe(panel,{subtree:true,childList:true});
 document.querySelectorAll('[data-tab="spots"]').forEach(b=>b.addEventListener('click',schedule));
 schedule();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();