// Cuenta: personas y roles, recuperar contraseña y eliminar cuenta, con la nube simulada de la demo.
const {JSDOM}=require("jsdom"),fs=require("fs"),assert=require("assert"),html=fs.readFileSync(__dirname+"/../demo/demo_registro.html","utf8"),t=(ms=30)=>new Promise(r=>setTimeout(r,ms));
async function pagina(hash=""){const w=new JSDOM(html,{runScripts:"outside-only",pretendToBeVisual:true,url:"https://x.test/"+hash}).window;w.Element.prototype.scrollIntoView=()=>{};w.scrollTo=()=>{};w.matchMedia=()=>({matches:false});w.eval(html.match(/<script>([\s\S]*)<\/script>/)[1]+";window.DB=DB;window.Cloud=Cloud;");await t();return w}
(async()=>{const w=await pagina(),$=id=>w.document.getElementById(id);
const entrar=async(m,nuevo)=>{$("pt_m").value=m;$("pt_p").value="clave1234";if(nuevo){$("pt_reg").onclick();await t()}$("pt_in").onclick();await t()};
await entrar("ana@e.co",true);$("pt_n").value="Solar SAS";$("pt_new").onclick();await t();$("m_proyecto").value="Bodega";await w.guardar();
$("ac_ie").value="luis@e.co";$("ac_ir").value="lector";$("ac_inv").onclick();await t();$("ac_out").onclick();await t();
await entrar("luis@e.co",true);assert.ok(!$("ac_dq"),"un lector no ve la lista de personas");$("ac_out").onclick();await t();await entrar("ana@e.co");
const lista=async()=>{$("ac_dq").open=true;$("ac_dq").dispatchEvent(new w.Event("toggle"));await t();return[...$("ac_eq").querySelectorAll("select")]};
let s=await lista();assert.equal(s.length,2);assert.ok($("ac_eq").textContent.includes("luis@e.co"));console.log("OK CTA.1 el administrador ve a las personas de la empresa");
$("el_ok").onclick();await t();assert.ok($("ac_msg").textContent.includes("ELIMINAR"));$("el_t").value="ELIMINAR";$("el_ok").onclick();await t();assert.ok($("ac_msg").textContent.includes("nombra otro administrador")&&w.DB.usuarios.length===2);console.log("OK CTA.2 eliminar exige confirmación y otro administrador si hay equipo");
s[1].value="admin";await s[1].onchange();assert.equal(w.DB.miembros[1].rol,"admin");console.log("OK CTA.3 cambiar rol");
$("el_t").value="eliminar";$("el_ok").onclick();await t();assert.ok(!$("portada").hidden&&$("pt_msg").textContent.includes("se eliminó")&&w.DB.usuarios.length===1&&w.DB.proyectos.length===1&&!w.localStorage.getItem("fv_cuenta"));console.log("OK CTA.4 cuenta eliminada, el proyecto de la empresa se conserva");
$("pt_olv").onclick();await t();assert.ok($("pt_msg").textContent.includes("Escribe arriba tu correo"));$("pt_m").value="luis@e.co";$("pt_olv").onclick();await t();assert.ok($("pt_msg").textContent.includes("recibirás un enlace"));console.log("OK CTA.5 pedir enlace de contraseña");
const r=await pagina("#type=recovery&access_token=x"),q=id=>r.document.getElementById(id);r.DB.usuarios.push({id:"u9",email:"r@e.co",password:"vieja"});r.DB.sesion="u9";await r.Cloud.sesion();
assert.ok(q("pt_c"));q("pt_c").value="corta";await q("pt_cok").onclick();assert.ok(q("pt_msg").textContent.includes("8 caracteres"));q("pt_c").value="nueva12345";await q("pt_cok").onclick();await t();assert.equal(r.DB.usuarios[0].password,"nueva12345");assert.ok(q("pt_n")&&!/recovery/.test(r.location.hash));console.log("OK CTA.6 crear contraseña nueva desde el enlace");
const v=await pagina("#error_code=otp_expired&error_description=x");assert.ok(v.document.getElementById("pt_msg").textContent.includes("venció"));console.log("OK CTA.7 enlace vencido se explica");
console.log("CUENTA: OK")})().catch(e=>{console.error("FALLO",e);process.exit(1)});
