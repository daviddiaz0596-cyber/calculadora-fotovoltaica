// Cuentas, empresas y proyectos en la nube (Supabase). Si no hay configuración, la app sigue funcionando solo en local.
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const esRed=e=>(typeof navigator!=="undefined"&&navigator.onLine===false)||/fetch|network|load failed|timeout|sin respuesta/i.test((e&&(e.name+" "+e.message))||"");
const conTope=(p,ms)=>{let t;return Promise.race([p,new Promise((_,no)=>{t=setTimeout(()=>no(new Error("sin respuesta del servidor")),ms)})]).finally(()=>clearTimeout(t))};
const CUENTA="fv_cuenta"; // última cuenta usada en este dispositivo (id, correo y empresas): permite calcular sin internet
const Cloud={activo:false,c:null,user:null,org:null,rol:null,orgs:[],sinRed:false,recuperando:false,aviso:"",
init(){const k=window.FV_CONFIG||{};if(!window.supabase||!k.url||!k.key)return false;const h=location.hash;if(/type=recovery/.test(h))this.recuperando=true;else if(/error_code|error_description/.test(h))this.aviso="El enlace del correo venció o ya se usó. Pide uno nuevo.";
 this.c=window.supabase.createClient(k.url,k.key);this.c.auth.onAuthStateChange(ev=>{if(ev==="PASSWORD_RECOVERY"&&!this.recuperando){this.recuperando=true;setTimeout(refrescar,0)}});return true},
recordada(){try{const x=JSON.parse(localStorage.getItem(CUENTA)||"null");return x&&x.user&&x.user.id&&Array.isArray(x.orgs)&&x.orgs.length?x:null}catch(e){return null}},
recordar(){try{this.user&&this.org?localStorage.setItem(CUENTA,JSON.stringify({user:{id:this.user.id,email:this.user.email},orgs:this.orgs,org:this.org})):localStorage.removeItem(CUENTA)}catch(e){}},
desconectado(){const x=this.recordada();if(!x)return false;this.user=x.user;this.orgs=x.orgs;this.elegir(x.orgs.some(o=>o.id===x.org)?x.org:x.orgs[0].id);this.sinRed=true;return true},
async sesion(){if(navigator.onLine===false&&!this.recuperando&&this.desconectado())return this.user;
 try{const{data,error}=await conTope(this.c.auth.getSession(),8000);if(error)throw error;const u=data.session?data.session.user:null;
  if(!u){this.user=this.org=this.rol=null;this.orgs=[];this.sinRed=false;if(!this.recuperando)this.recordar();return null}
  this.user=u;const inv=await conTope(this.c.rpc("aceptar_invitaciones"),8000);if(inv.error&&esRed(inv.error))throw inv.error;await conTope(this.cargarOrgs(),8000);this.sinRed=false;this.recordar();return u}
 catch(e){if(esRed(e)&&this.desconectado())return this.user;throw e}},
async registrar(email,pw){const{error}=await this.c.auth.signUp({email,password:pw});if(error)throw error},
async entrar(email,pw){const{error}=await this.c.auth.signInWithPassword({email,password:pw});if(error)throw error;await this.sesion()},
async pedirClave(email){const{error}=await this.c.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname});if(error)throw error},
async cambiarClave(pw){const{error}=await this.c.auth.updateUser({password:pw});if(error)throw error;this.recuperando=false;history.replaceState(null,"",location.pathname);await this.sesion()},
async salir(){try{await conTope(this.c.auth.signOut({scope:"local"}),5000)}catch(e){}
 try{Object.keys(localStorage).filter(k=>/^sb-.+-auth-token/.test(k)).forEach(k=>localStorage.removeItem(k))}catch(e){} // sin red la librería no borra la sesión guardada
 this.user=this.org=this.rol=null;this.orgs=[];this.sinRed=false;this.recordar()},
async cargarOrgs(){const{data,error}=await this.c.from("miembros").select("rol,organizaciones(id,nombre)").eq("user_id",this.user.id);if(error)throw error;
 this.orgs=(data||[]).filter(r=>r.organizaciones).map(r=>({id:r.organizaciones.id,nombre:r.organizaciones.nombre,rol:r.rol}));const previa=this.org||(this.recordada()||{}).org;this.elegir(this.orgs.some(o=>o.id===previa)?previa:(this.orgs[0]||{}).id)},
elegir(id){const o=this.orgs.find(x=>x.id===id);this.org=o?o.id:null;this.rol=o?o.rol:null},
async crearOrg(nombre){const{data,error}=await this.c.rpc("crear_organizacion",{p_nombre:nombre});if(error)throw error;await this.cargarOrgs();this.elegir(data);this.recordar()},
async invitar(email,rol){const{error}=await this.c.from("invitaciones").upsert({org_id:this.org,email:email.trim().toLowerCase(),rol},{onConflict:"org_id,email"});if(error)throw error},
async miembros(){const{data,error}=await this.c.rpc("listar_miembros",{p_org:this.org});if(error)throw error;return data||[]},
async cambiarRol(id,rol){const{data,error}=await this.c.from("miembros").update({rol}).eq("org_id",this.org).eq("user_id",id).select("user_id");if(error)throw error;if(!data||!data.length)throw new Error("tu rol no lo permite")},
async quitar(id){const{data,error}=await this.c.from("miembros").delete().eq("org_id",this.org).eq("user_id",id).select("user_id");if(error)throw error;if(!data||!data.length)throw new Error("tu rol no lo permite")},
async eliminarCuenta(){const{error}=await this.c.rpc("eliminar_mi_cuenta");if(error)throw error;const id=this.user.id;try{Object.keys(localStorage).filter(k=>k.startsWith("fvp:"+id+":")||k==="fv_tutorial_v1:"+id).forEach(k=>localStorage.removeItem(k))}catch(e){}await this.salir()},
// La base entrega como máximo 1000 filas por consulta: se piden por páginas hasta completar el total.
async paginas(campos){const org=this.org,r=[];for(;;){const{data,error,count}=await this.c.from("proyectos").select(campos,{count:"exact"}).eq("org_id",org).order("actualizado",{ascending:false}).order("id").range(r.length,r.length+999);if(error)throw error;r.push(...(data||[]));if(!data||!data.length||r.length>=(count??0))return r}},
listar(){return this.paginas("id,nombre,cliente,actualizado")},
todos(){return this.paginas("id,nombre,cliente,modo,datos,equipos,actualizado")},
// abierto = {id,actualizado} si se edita un proyecto ya abierto. Devuelve {id,actualizado} o {conflicto:"cambio"|"existe"} sin haber guardado.
async guardar(p,abierto,reemplazar){const t=this.c.from("proyectos"),campos="id,actualizado",org=this.org;
 if(reemplazar){const{data,error}=await t.update(p).eq("org_id",org).eq("nombre",p.nombre).select(campos);if(error)throw error;if(data&&data.length)return data[0]}
 else if(abierto){const{data,error}=await t.update(p).eq("id",abierto.id).eq("actualizado",abierto.actualizado).select(campos);if(error)throw error;if(data&&data.length)return data[0];
  const q=await this.c.from("proyectos").select("id").eq("org_id",org).eq("nombre",p.nombre);if(q.error)throw q.error;if(q.data&&q.data.length)return{conflicto:"cambio"}}
 const{data,error}=await this.c.from("proyectos").insert({org_id:org,...p}).select(campos);if(error){if(error.code==="23505")return{conflicto:"existe"};throw error}return data[0]},
async abrir(id){const{data,error}=await this.c.from("proyectos").select("*").eq("id",id).single();if(error)throw error;return data},
async borrar(id){const{data,error}=await this.c.from("proyectos").delete().eq("id",id).select("id");if(error)throw error;if(!data||!data.length)throw new Error("tu rol no permite eliminarlo")}};
// Al salir se limpia el formulario para que la siguiente persona no vea los datos.
async function cerrarSesion(){await Cloud.salir();formularioVacio();refrescar()}
function formularioVacio(){abierto=null;$("m_proyecto").value=$("m_cliente").value="";$("eqs").innerHTML="";equiposRestaurar({});build({});limpiarRes();msg("")}
async function reconectar(){if(!Cloud.activo||!Cloud.sinRed)return;const antes=Cloud.org;try{await Cloud.sesion()}catch(e){return}if(!Cloud.user||!Cloud.org)return refrescar();if(Cloud.org!==antes)abierto=null;renderCuenta();await proyectos();if(!Cloud.sinRed)msg("Conexión recuperada."+(Object.keys(store.get()).length?" Tienes proyectos guardados solo en este dispositivo: ábrelos y pulsa Guardar para subirlos.":""))}
addEventListener("online",reconectar);
function refrescar(){const g=Cloud.activo,listo=!g||!!(Cloud.user&&Cloud.org&&!Cloud.recuperando);$("portada").hidden=listo;$("app").hidden=!listo;
 if(!listo)renderPortada();else{$("portada").innerHTML="";renderCuenta();proyectos();tutorialAuto()}scrollTo(0,0)}
function renderPortada(){const p=$("portada"),m=t=>{$("pt_msg").textContent=t};
 const marca='<div class="pt"><h1>☀ Calculadora fotovoltaica</h1><p class="sub">Dimensionamiento solar para equipos de ingeniería</p>';
 if(Cloud.recuperando){p.innerHTML=marca+'<div class="card"><h2>Crea una contraseña nueva</h2><div class="f1"><input id="pt_c" type="password" placeholder="Contraseña nueva (mín. 8 caracteres)" aria-label="Contraseña nueva" autocomplete="new-password"></div><div class="btns"><button class="main" id="pt_cok" type="button">Guardar contraseña</button><button id="pt_cno" type="button">Cancelar</button></div><p id="pt_msg" role="status"></p></div></div>';
  $("pt_cok").onclick=async()=>{const c=$("pt_c").value;if(c.length<8)return m("La contraseña debe tener al menos 8 caracteres.");try{await Cloud.cambiarClave(c);refrescar()}catch(e){m("No se pudo cambiar: "+e.message)}};
  $("pt_cno").onclick=async()=>{Cloud.recuperando=false;history.replaceState(null,"",location.pathname);await cerrarSesion()};return}
 if(!Cloud.user){p.innerHTML=marca+'<div class="card"><h2>Ingresa o crea tu cuenta</h2><div class="f1"><input id="pt_m" type="email" placeholder="Correo" autocomplete="username"><input id="pt_p" type="password" placeholder="Contraseña (mín. 8 caracteres)" autocomplete="current-password"></div><div class="btns"><button class="main" id="pt_in" type="button">Entrar</button><button id="pt_reg" type="button">Registrarme</button></div><div class="btns"><button id="pt_olv" type="button">Olvidé mi contraseña</button></div><p id="pt_msg" role="status"></p></div></div>';
  const dat=()=>[$("pt_m").value.trim(),$("pt_p").value];
  if(Cloud.aviso){m(Cloud.aviso);Cloud.aviso=""}
  $("pt_olv").onclick=async()=>{const[a]=dat();if(!a)return m("Escribe arriba tu correo y vuelve a pulsar «Olvidé mi contraseña».");try{await Cloud.pedirClave(a);m("Si ese correo tiene cuenta, recibirás un enlace para crear una contraseña nueva. Ábrelo en este mismo dispositivo.")}catch(e){m("No se pudo enviar: "+e.message)}};
  $("pt_in").onclick=async()=>{try{await Cloud.entrar(...dat());refrescar()}catch(e){m("No se pudo entrar: "+e.message)}};
  $("pt_reg").onclick=async()=>{const[a,b]=dat();if(!a||b.length<8)return m("Escribe tu correo y una contraseña de al menos 8 caracteres.");try{await Cloud.registrar(a,b);m("Te enviamos un correo para confirmar tu cuenta. Luego pulsa Entrar.")}catch(e){m("No se pudo registrar: "+e.message)}};return}
 p.innerHTML=marca+`<div class="card"><h2>Bienvenido</h2><p><small>${esc(Cloud.user.email)}</small></p><p>Crea la empresa de tu equipo o pide a un administrador que te invite con este correo.</p><div class="f1"><input id="pt_n" placeholder="Nombre de la empresa"></div><div class="btns"><button class="main" id="pt_new" type="button">Crear empresa</button><button id="pt_chk" type="button">Ya me invitaron: actualizar</button><button id="pt_out" type="button">Salir</button></div>${eliminarHTML}<p id="pt_msg" role="status"></p></div></div>`;if(Cloud.aviso){m(Cloud.aviso);Cloud.aviso=""}eliminarUI(m);
 $("pt_new").onclick=async()=>{const n=$("pt_n").value.trim();if(n.length<2)return m("Escribe el nombre de la empresa.");try{await Cloud.crearOrg(n);refrescar()}catch(e){m("No se pudo crear: "+e.message)}};
 $("pt_chk").onclick=async()=>{try{await Cloud.sesion();if(Cloud.org)refrescar();else m("Aún no tienes invitaciones para este correo.")}catch(e){m("No se pudo actualizar: "+e.message)}};
 $("pt_out").onclick=cerrarSesion}
const eliminarHTML='<details class="cat" id="el_d"><summary>Eliminar mi cuenta</summary><p><small>Se borran tu usuario y tu correo. Las empresas en las que eres la única persona se eliminan con todos sus proyectos. En las demás, los proyectos se conservan sin tu nombre. No se puede deshacer.</small></p><div class="sel"><input id="el_t" placeholder="Escribe ELIMINAR" aria-label="Escribe ELIMINAR para confirmar" autocomplete="off"><button id="el_ok" type="button">Eliminar mi cuenta</button></div></details>';
function eliminarUI(m){$("el_ok").onclick=async()=>{if($("el_t").value.trim().toUpperCase()!=="ELIMINAR")return m("Para confirmar, escribe ELIMINAR en el cuadro.");$("el_ok").disabled=true;try{await Cloud.eliminarCuenta();formularioVacio();Cloud.aviso="Tu cuenta se eliminó.";refrescar()}catch(e){m("No se eliminó la cuenta: "+e.message);if($("el_ok"))$("el_ok").disabled=false}}}
async function equipoUI(m){const z=$("ac_eq");let l;try{l=await Cloud.miembros()}catch(e){z.textContent="No se pudo leer el equipo: "+e.message;return}if(!z.isConnected)return;
 z.innerHTML=l.map((x,i)=>`<div class="per"><small>${esc(x.email)}${x.user_id===Cloud.user.id?" (tú)":""}</small><div class="sel"><select data-i="${i}" aria-label="Rol de ${esc(x.email)}">${["admin","ingeniero","lector"].map(r=>`<option${r===x.rol?" selected":""}>${r}</option>`).join("")}</select>${x.user_id===Cloud.user.id?"":`<button type="button" data-i="${i}">Quitar</button>`}</div></div>`).join("");
 z.querySelectorAll("select").forEach(s=>s.onchange=async()=>{const x=l[s.dataset.i];try{await Cloud.cambiarRol(x.user_id,s.value);if(x.user_id===Cloud.user.id){await Cloud.cargarOrgs();Cloud.recordar();renderCuenta();return}x.rol=s.value;m("Rol actualizado.")}catch(e){s.value=x.rol;m("No se pudo cambiar el rol: "+e.message)}});
 z.querySelectorAll("button").forEach(b=>b.onclick=async()=>{const x=l[b.dataset.i];if(!b.dataset.ok){b.dataset.ok=1;b.textContent="Pulsa otra vez";setTimeout(()=>{delete b.dataset.ok;b.textContent="Quitar"},4000);return}try{await Cloud.quitar(x.user_id);m("Persona retirada de la empresa.");equipoUI(m)}catch(e){m("No se pudo quitar: "+e.message)}})}
function renderCuenta(){const z=$("cuenta");if(!Cloud.activo||!Cloud.user){z.hidden=true;return}z.hidden=false;
 if(Cloud.sinRed){z.innerHTML=`<h2>Cuenta de empresa</h2><div class="ban w" role="status"><b>Sin conexión.</b> Puedes calcular y guardar en este dispositivo. Los proyectos de la empresa se verán cuando vuelva internet.</div><p><small>${esc(Cloud.user.email)} · ${esc((Cloud.orgs.find(o=>o.id===Cloud.org)||{}).nombre)}</small></p><div class="btns"><button id="ac_re" type="button">Reintentar conexión</button></div><p id="ac_msg" role="status"></p>`;
  $("ac_re").onclick=async()=>{$("ac_msg").textContent="Conectando…";await reconectar();if(Cloud.sinRed&&$("ac_msg"))$("ac_msg").textContent="Todavía no hay conexión."};return}
 const opts=Cloud.orgs.map(o=>`<option value="${esc(o.id)}"${o.id===Cloud.org?" selected":""}>${esc(o.nombre)} (${esc(o.rol)})</option>`).join("");
 z.innerHTML=`<h2>Cuenta de empresa</h2><p><small>${esc(Cloud.user.email)}</small></p><div class="sel"><select id="ac_org" aria-label="Empresa">${opts}</select><button id="ac_out" type="button">Salir</button></div><div class="sel"><input id="ac_n" placeholder="Nombre de nueva empresa"><button id="ac_new" type="button">Crear otra empresa</button></div>`+
  (Cloud.rol==="admin"?'<div class="sel"><input id="ac_ie" type="email" placeholder="Correo a invitar"><select id="ac_ir"><option value="ingeniero">ingeniero</option><option value="lector">lector</option><option value="admin">admin</option></select></div><div class="btns"><button id="ac_inv" type="button">Invitar</button></div><details class="cat" id="ac_dq"><summary>Personas de la empresa</summary><div id="ac_eq">Cargando…</div></details>':"")+eliminarHTML+'<p id="ac_msg" role="status"></p>';
 const m=t=>$("ac_msg").textContent=t;
 $("ac_out").onclick=cerrarSesion;eliminarUI(m);if($("ac_dq"))$("ac_dq").addEventListener("toggle",()=>{if($("ac_dq").open)equipoUI(m)});
 $("ac_org").onchange=()=>{Cloud.elegir($("ac_org").value);Cloud.recordar();abierto=null;renderCuenta();proyectos()};
 $("ac_new").onclick=async()=>{const n=$("ac_n").value.trim();if(n.length<2)return m("Escribe el nombre de la empresa.");try{await Cloud.crearOrg(n);abierto=null;renderCuenta();proyectos()}catch(e){m("No se pudo crear: "+e.message)}};
 if($("ac_inv"))$("ac_inv").onclick=async()=>{const e=$("ac_ie").value.trim();if(!e)return m("Escribe el correo.");try{await Cloud.invitar(e,$("ac_ir").value);m("Invitación creada. La persona debe registrarse con ese correo.")}catch(x){m("No se pudo invitar: "+x.message)}}}
async function iniciarCuenta(){Cloud.activo=Cloud.init();if(Cloud.activo){try{await Cloud.sesion()}catch(e){Cloud.aviso="No se pudo cargar tu cuenta: "+e.message+". Revisa la conexión y vuelve a intentar."}}refrescar()}
