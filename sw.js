/* Caché de recursos públicos; no intercepta APIs, teselas ni datos personales. */
const PREFIX='verasetas-static-'+self.registration.scope+'-';
const CACHE=PREFIX+'beta50-consolidada-campo-17';
const FILES=['index.html','mapa-local.html','photo-library.js','private-backup.js','indicators.js','field-guide.js','field-notes.js','mfe-vera.js','ph-vera.js','detail37.js','sources42.js','rain43.js','rain45.js','rain46.js','ecology48.js','outlook49.js','coverage50.js','station-map.js','data/habitat-criadilla.json','data/mfe_vera.geojson','data/ph_vera.json'];
const URLS=FILES.map(p=>new URL(p,self.registration.scope).href);
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(c=>c.addAll(URLS.map(u=>new Request(u,{cache:'reload'}))))));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k))))));
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET')return;
 const root=req.mode==='navigate'&&req.url===self.registration.scope;
 const url=root?URLS[0]:req.url;
 if(!URLS.includes(url))return;
 // Una versión activa conserva su conjunto coherente de recursos.
 event.respondWith(caches.open(CACHE).then(async c=>await c.match(url)||fetch(req)));
});
