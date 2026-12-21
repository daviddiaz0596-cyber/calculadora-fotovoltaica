if("serviceWorker" in navigator)addEventListener("load",()=>navigator.serviceWorker.register("sw.js").then(reg=>{
 const aviso=w=>{if(document.getElementById("sw_aviso"))return;const b=document.createElement("div");b.id="sw_aviso";b.className="ban w";b.setAttribute("role","status");b.innerHTML='<b>Hay una nueva versión.</b> <button type="button" id="sw_up">Actualizar ahora</button>';document.body.prepend(b);document.getElementById("sw_up").onclick=()=>w.postMessage("saltar")};
 if(reg.waiting&&navigator.serviceWorker.controller)aviso(reg.waiting);
 reg.addEventListener("updatefound",()=>{const w=reg.installing;if(w)w.addEventListener("statechange",()=>{if(w.state==="installed"&&navigator.serviceWorker.controller)aviso(w)})});
 let rec=false;navigator.serviceWorker.addEventListener("controllerchange",()=>{if(rec)return;rec=true;location.reload()})}).catch(()=>{}));
