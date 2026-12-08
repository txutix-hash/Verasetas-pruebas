/* VeraSetas: cache only assets present in this repository. Optional assets are never precached. */
const PREFIX='verasetas-static-'+self.registration.scope+'-';
const CACHE=PREFIX+'seta-selector-v14-20261208';
const FILES=['index.html','mapa-local.html','photo-library.js','mfe-vera.js','visualGrid.js','data/habitat-criadilla.json','data/mfe_vera.geojson'];
const URLS=FILES.map(p=>new URL(p,self.registration.scope).href);
self.addEventListener('install',event=>event.waitUntil(
  caches.open(CACHE).then(async cache=>{
    // Installation must not fail because a single resource is temporarily unavailable.
    await Promise.all(URLS.map(async url=>{
      try {const response=await fetch(new Request(url,{cache:'reload'}));if(response.ok)await cache.put(url,response);}
      catch(err){console.warn('VeraSetas: precache unavailable',url,err);}
    }));
    await self.skipWaiting();
  })
));
self.addEventListener('activate',event=>event.waitUntil(
  caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k))))
  .then(()=>self.clients.claim())
));
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET')return;
  const root=req.mode==='navigate'&&req.url===self.registration.scope;
  const url=root?URLS[0]:req.url;
  if(!URLS.includes(url))return;
  // Network-first for HTML and static code, cached fallback when offline.
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    try{const response=await fetch(root?new Request(url):req);if(response.ok){await cache.put(url,response.clone());return response;}}
    catch(err){/* Offline: use cache if present. */}
    return await cache.match(url)||Response.error();
  })());
});
