// Cuentas, empresas y proyectos en la nube (Supabase). Si no hay configuración, la app sigue funcionando solo en local.
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const Cloud={activo:false,c:null,user:null,org:null,rol:null,orgs:[],
init(){const k=window.FV_CONFIG||{};if(!window.supabase||!k.url||!k.key)return false;this.c=window.supabase.createClient(k.url,k.key);return true},
async sesion(){const{data}=await this.c.auth.getSession();this.user=data.session?data.session.user:null;if(this.user){await this.c.rpc("aceptar_invitaciones");await this.cargarOrgs()}return this.user},
async registrar(email,pw){const{error}=await this.c.auth.signUp({email,password:pw});if(error)throw error},
async entrar(email,pw){const{error}=await this.c.auth.signInWithPassword({email,password:pw});if(error)throw error;await this.sesion()},
async salir(){await this.c.auth.signOut();this.user=this.org=this.rol=null;this.orgs=[]},
async cargarOrgs(){const{data,error}=await this.c.from("miembros").select("rol,organizaciones(id,nombre)").eq("user_id",this.user.id);if(error)throw error;
 this.orgs=(data||[]).filter(r=>r.organizaciones).map(r=>({id:r.organizaciones.id,nombre:r.organizaciones.nombre,rol:r.rol}));this.elegir(this.org&&this.orgs.some(o=>o.id===this.org)?this.org:(this.orgs[0]||{}).id)},
elegir(id){const o=this.orgs.find(x=>x.id===id);this.org=o?o.id:null;this.rol=o?o.rol:null},
async crearOrg(nombre){const{data,error}=await this.c.rpc("crear_organizacion",{p_nombre:nombre});if(error)throw error;await this.cargarOrgs();this.elegir(data)},
async invitar(email,rol){const{error}=await this.c.from("invitaciones").upsert({org_id:this.org,email:email.trim().toLowerCase(),rol},{onConflict:"org_id,email"});if(error)throw error},
async listar(){const{data,error}=await this.c.from("proyectos").select("id,nombre,cliente,actualizado").eq("org_id",this.org).order("actualizado",{ascending:false});if(error)throw error;return data||[]},
async guardar(p){const{error}=await this.c.from("proyectos").upsert({org_id:this.org,...p,actualizado:new Date().toISOString()},{onConflict:"org_id,nombre"});if(error)throw error},
async abrir(id){const{data,error}=await this.c.from("proyectos").select("*").eq("id",id).single();if(error)throw error;return data},
async borrar(id){const{data,error}=await this.c.from("proyectos").delete().eq("id",id).select("id");if(error)throw error;if(!data||!data.length)throw new Error("tu rol no permite eliminarlo")}};
function refrescar(){const g=Cloud.activo,listo=!g||!!(Cloud.user&&Cloud.org);$("portada").hidden=listo;$("app").hidden=!listo;
 if(!listo)renderPortada();else{renderCuenta();proyectos();tutorialAuto()}scrollTo(0,0)}
function renderPortada(){const p=$("portada"),m=t=>{$("pt_msg").textContent=t};
 const marca='<div class="pt"><h1>☀ Calculadora fotovoltaica</h1><p class="sub">Dimensionamiento solar para equipos de ingeniería</p>';
 if(!Cloud.user){p.innerHTML=marca+'<div class="card"><h2>Ingresa o crea tu cuenta</h2><div class="f1"><input id="pt_m" type="email" placeholder="Correo" autocomplete="username"><input id="pt_p" type="password" placeholder="Contraseña (mín. 8 caracteres)" autocomplete="current-password"></div><div class="btns"><button class="main" id="pt_in" type="button">Entrar</button><button id="pt_reg" type="button">Registrarme</button></div><p id="pt_msg" role="status"></p></div></div>';
  const dat=()=>[$("pt_m").value.trim(),$("pt_p").value];
  $("pt_in").onclick=async()=>{try{await Cloud.entrar(...dat());refrescar()}catch(e){m("No se pudo entrar: "+e.message)}};
  $("pt_reg").onclick=async()=>{const[a,b]=dat();if(!a||b.length<8)return m("Escribe tu correo y una contraseña de al menos 8 caracteres.");try{await Cloud.registrar(a,b);m("Te enviamos un correo para confirmar tu cuenta. Luego pulsa Entrar.")}catch(e){m("No se pudo registrar: "+e.message)}};return}
 p.innerHTML=marca+`<div class="card"><h2>Bienvenido</h2><p><small>${esc(Cloud.user.email)}</small></p><p>Crea la empresa de tu equipo o pide a un administrador que te invite con este correo.</p><div class="f1"><input id="pt_n" placeholder="Nombre de la empresa"></div><div class="btns"><button class="main" id="pt_new" type="button">Crear empresa</button><button id="pt_chk" type="button">Ya me invitaron: actualizar</button><button id="pt_out" type="button">Salir</button></div><p id="pt_msg" role="status"></p></div></div>`;
 $("pt_new").onclick=async()=>{const n=$("pt_n").value.trim();if(n.length<2)return m("Escribe el nombre de la empresa.");try{await Cloud.crearOrg(n);refrescar()}catch(e){m("No se pudo crear: "+e.message)}};
 $("pt_chk").onclick=async()=>{try{await Cloud.sesion();if(Cloud.org)refrescar();else m("Aún no tienes invitaciones para este correo.")}catch(e){m("No se pudo actualizar: "+e.message)}};
 $("pt_out").onclick=async()=>{await Cloud.salir();refrescar()}}
function renderCuenta(){const z=$("cuenta");if(!Cloud.activo||!Cloud.user){z.hidden=true;return}z.hidden=false;
 const opts=Cloud.orgs.map(o=>`<option value="${esc(o.id)}"${o.id===Cloud.org?" selected":""}>${esc(o.nombre)} (${esc(o.rol)})</option>`).join("");
 z.innerHTML=`<h2>Cuenta de empresa</h2><p><small>${esc(Cloud.user.email)}</small></p><div class="sel"><select id="ac_org" aria-label="Empresa">${opts}</select><button id="ac_out" type="button">Salir</button></div><div class="sel"><input id="ac_n" placeholder="Nombre de nueva empresa"><button id="ac_new" type="button">Crear otra empresa</button></div>`+
  (Cloud.rol==="admin"?'<div class="sel"><input id="ac_ie" type="email" placeholder="Correo a invitar"><select id="ac_ir"><option value="ingeniero">ingeniero</option><option value="lector">lector</option><option value="admin">admin</option></select></div><div class="btns"><button id="ac_inv" type="button">Invitar</button></div>':"")+'<p id="ac_msg" role="status"></p>';
 const m=t=>$("ac_msg").textContent=t;
 $("ac_out").onclick=async()=>{await Cloud.salir();refrescar()};
 $("ac_org").onchange=()=>{Cloud.elegir($("ac_org").value);renderCuenta();proyectos()};
 $("ac_new").onclick=async()=>{const n=$("ac_n").value.trim();if(n.length<2)return m("Escribe el nombre de la empresa.");try{await Cloud.crearOrg(n);renderCuenta();proyectos()}catch(e){m("No se pudo crear: "+e.message)}};
 if($("ac_inv"))$("ac_inv").onclick=async()=>{const e=$("ac_ie").value.trim();if(!e)return m("Escribe el correo.");try{await Cloud.invitar(e,$("ac_ir").value);m("Invitación creada. La persona debe registrarse con ese correo.")}catch(x){m("No se pudo invitar: "+x.message)}}}
async function iniciarCuenta(){Cloud.activo=Cloud.init();if(Cloud.activo){try{await Cloud.sesion()}catch(e){}}refrescar()}
