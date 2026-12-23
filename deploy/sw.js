// Service worker (Fase E). La versión V la fija build.py con el contenido de la app: cada versión nueva invalida la caché anterior.
const V="fv-a30694e83c",PRE=["./","index.html","manifest.json","icons/icon-192.png","icons/icon-512.png","icons/maskable-192.png","icons/maskable-512.png","vendor/nube-2.121.0.js","vendor/jspdf-4.2.1.js"];
const ESTATICO=/\.(?:js|css|png|jpe?g|svg|webp|ico|woff2?)$/i,PRIVADO=/supabase|\/auth\/|\/rest\/|\/realtime\/|\/storage\//i;
self.addEventListener("install",e=>e.waitUntil(caches.open(V).then(c=>c.addAll(PRE))));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener("message",e=>{if(e.data==="saltar")self.skipWaiting()});
self.addEventListener("fetch",e=>{const r=e.request,u=new URL(r.url);
 // Nunca se cachean otros orígenes, sesiones, autenticación ni datos de la nube.
 if(r.method!=="GET"||u.origin!==location.origin||PRIVADO.test(u.hostname+u.pathname))return;
 const base=new URL("./",location.href).pathname,esApp=u.pathname===base||u.pathname===base+"index.html"; // otras páginas (privacidad) no reemplazan a la app en la caché
 if(r.mode==="navigate"){ // páginas: red primero; sin conexión, la última versión guardada
  e.respondWith(fetch(r).then(x=>{if(x.ok&&esApp){const c=x.clone();caches.open(V).then(ca=>ca.put("index.html",c))}return x})
   .catch(()=>caches.match(esApp?"index.html":r).then(x=>x||new Response("Sin conexión",{status:503,headers:{"Content-Type":"text/plain; charset=utf-8"}}))));return}
 if(ESTATICO.test(u.pathname)||PRE.some(p=>u.pathname.endsWith("/"+p.replace("./","")))){ // recursos: caché y actualización en segundo plano
  e.respondWith(caches.match(r).then(hit=>{const red=fetch(r).then(x=>{if(x.ok){const c=x.clone();caches.open(V).then(ca=>ca.put(r,c))}return x}).catch(()=>null);
   return hit||red.then(x=>x||Response.error())}))}});
