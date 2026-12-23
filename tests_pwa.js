// Pruebas del service worker (con un entorno simulado) y del manifiesto.
const fs=require("fs"),assert=require("assert"),path=require("path");const dir=path.join(__dirname,"deploy"),BASE="https://x.test/";
const T=(n,f)=>Promise.resolve().then(f).then(()=>console.log("OK",n));
function entorno(){const alm={},ls={};let omitir=false,online=true,resp=[];
 const norm=r=>new URL(typeof r==="string"?r:r.url,BASE).href;
 const mk=nombre=>alm[nombre]||(alm[nombre]={m:new Map(),async addAll(l){for(const u of l)this.m.set(norm(u),await fetchSim(new Request(norm(u))))},async put(r,x){this.m.set(norm(r),x)},async match(r){const x=this.m.get(norm(r));return x?x.clone():undefined}});
 const fetchSim=async r=>{if(!online)throw new Error("offline");const u=new URL(r.url);return new Response("contenido de "+u.pathname,{status:u.pathname.includes("falta")?404:200})};
 const self={location:new URL(BASE),addEventListener:(t,f)=>(ls[t]=f),skipWaiting(){self.saltado=true},clients:{claim:async()=>{}}};
 const caches={open:async n=>mk(n),keys:async()=>Object.keys(alm),delete:async n=>delete alm[n],async match(r){for(const n in alm){const x=await alm[n].match(r);if(x)return x}}};
 const src=fs.readFileSync(path.join(dir,"sw.js"),"utf8");
 new Function("self","caches","fetch","location","Response","Request","URL","clients",src.replace(/\bself\./g,"self.").replace(/^/,"const addEventListener=self.addEventListener;"))(self,caches,fetchSim,self.location,Response,Request,URL,self.clients);
 const evt=async(t,datos={})=>{let p=null,pr=null;const e={...datos,waitUntil:x=>(p=x),respondWith:x=>(pr=x)};ls[t](e);if(p)await p;return pr?await pr:null};
 return{alm,evt,setOnline:v=>(online=v),self,normu:norm,caches}}
const peticion=(ruta,modo="no-cors",metodo="GET")=>{const r=new Request(new URL(ruta,BASE).href,{method:metodo});Object.defineProperty(r,"mode",{value:modo});return r};
(async()=>{
await T("E.1 Instalación: precarga todos los recursos locales y los íconos declarados existen",async()=>{
 const E=entorno();await E.evt("install");const claves=[...Object.values(E.alm)[0].m.keys()];
 ["https://x.test/","https://x.test/index.html","https://x.test/manifest.json","https://x.test/icons/icon-512.png"].forEach(k=>assert.ok(claves.includes(k),k));
 const man=JSON.parse(fs.readFileSync(path.join(dir,"manifest.json"),"utf8"));
 man.icons.forEach(i=>assert.ok(fs.existsSync(path.join(dir,i.src)),"ícono inexistente: "+i.src));
 ["id","start_url","scope"].forEach(k=>assert.equal(man[k],"./","ruta relativa para alojar en subcarpetas: "+k))});
await T("E.2 Versionado: el nombre de la caché cambia con el contenido y se borran las cachés viejas",async()=>{
 const E=entorno();await E.caches.open("fv-viejo");await E.evt("install");await E.evt("activate");assert.ok(!E.alm["fv-viejo"]);assert.equal(Object.keys(E.alm).length,1);
 const html=fs.readFileSync(path.join(dir,"index.html"),"utf8");assert.ok(/<script>[\s\S]*serviceWorker[\s\S]*<\/script>/.test(html),"registro y aviso de actualización")});
await T("E.3 Navegación sin conexión: devuelve la última página guardada",async()=>{
 const E=entorno();await E.evt("install");E.setOnline(false);const r=await E.evt("fetch",{request:peticion("/","navigate")});assert.ok((await r.text()).includes("index.html"))});
await T("E.4 Un archivo JS/CSS/imagen que falla NUNCA devuelve index.html (error de red)",async()=>{
 const E=entorno();await E.evt("install");E.setOnline(false);
 for(const ruta of ["/app.js","/estilos.css","/foto.png"]){const r=await E.evt("fetch",{request:peticion(ruta)});assert.equal(r.type,"error",ruta)}});
await T("E.5 Recurso precargado disponible sin conexión desde la caché",async()=>{
 const E=entorno();await E.evt("install");E.setOnline(false);const r=await E.evt("fetch",{request:peticion("/icons/icon-192.png")});assert.ok((await r.text()).includes("icon-192"))});
await T("E.6 Sesión, autenticación y datos de la nube NO se interceptan ni se cachean",async()=>{
 const E=entorno();await E.evt("install");
 for(const u of ["https://abc.supabase.co/rest/v1/proyectos","https://abc.supabase.co/auth/v1/token","https://cdn.jsdelivr.net/npm/x.js","https://x.test/auth/v1/user","https://x.test/rest/v1/p"]){
  const r=new Request(u);Object.defineProperty(r,"mode",{value:"cors"});assert.equal(await E.evt("fetch",{request:r}),null,u)}
 assert.equal(await E.evt("fetch",{request:peticion("/x","cors","POST")}),null,"POST no se intercepta");
 assert.ok(![...Object.values(E.alm)[0].m.keys()].some(k=>/supabase|auth|rest/.test(k)))});
await T("E.8 Visitar la política de privacidad no reemplaza la app guardada sin conexión",async()=>{const E=entorno();await E.evt("install");await E.evt("fetch",{request:peticion("/privacy.html","navigate")});E.setOnline(false);
 const r=await E.evt("fetch",{request:peticion("/","navigate")});assert.ok((await r.text()).includes("index.html"))});
await T("E.9 Las librerías van con la app: sin scripts de otros sitios y precargadas",async()=>{const html=fs.readFileSync(path.join(dir,"index.html"),"utf8"),src=[...html.matchAll(/<script src="([^"]+)"/g)].map(x=>x[1]);assert.equal(src.length,2);
 const E=entorno();await E.evt("install");src.forEach(s=>{assert.ok(!/^https?:/.test(s)&&fs.existsSync(path.join(dir,s)),s);assert.ok([...Object.values(E.alm)[0].m.keys()].includes(BASE+s),"precarga "+s)})});
await T("E.7 Actualización: el mensaje 'saltar' activa la versión nueva",async()=>{const E=entorno();await E.evt("message",{data:"saltar"});assert.ok(E.self.saltado)});
})().catch(e=>{console.error("FALLO",e);process.exit(1)});
