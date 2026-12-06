/* Offline app shell. Change the version when releasing updated assets. */
const CACHE="alices-day-v2";
const ASSETS=["./","./index.html","./styles.css","./store.js","./app.js","./manifest.webmanifest","./icon.svg"];
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS))));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("alices-day-")&&k!==CACHE).map(k=>caches.delete(k))))));
self.addEventListener("fetch",e=>{
  if(e.request.method!=="GET"||!ASSETS.some(p=>new URL(p,self.registration.scope).href===e.request.url))return;
  e.respondWith(fetch(e.request).then(response=>{
    if(response.ok){const copy=response.clone();caches.open(CACHE).then(c=>c.put(e.request,copy)).catch(()=>{});}
    return response;
  }).catch(async()=>await caches.match(e.request)||(e.request.mode==="navigate"?await caches.match(new URL("./",self.registration.scope).href):null)||Response.error()));
});
