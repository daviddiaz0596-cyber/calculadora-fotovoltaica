const {JSDOM}=require("jsdom");const fs=require("fs");const assert=require("assert");
const mk=f=>{const html=fs.readFileSync(__dirname+"/../../"+f,"utf8");const w=new JSDOM(html,{runScripts:"outside-only",pretendToBeVisual:true,url:"https://x.test/"}).window;w.Element.prototype.scrollIntoView=()=>{};w.scrollTo=()=>{};w.matchMedia=()=>({matches:false});w.eval(html.match(/<script>([\s\S]*)<\/script>/)[1]+";window.Cloud=Cloud;");return w};
const t=()=>new Promise(r=>setTimeout(r,20));
(async()=>{
// local (sin nube): la calculadora se ve directo
let w=mk("calculadora_js/index.html");await t();assert.ok(w.document.getElementById("portada").hidden&&!w.document.getElementById("app").hidden);console.log("LOCAL_DIRECTO_OK");
// demo: primero el registro
w=mk("demo_registro.html");const $=id=>w.document.getElementById(id);await t();
assert.ok(!$("portada").hidden&&$("app").hidden,"portada primero");assert.ok($("pt_in"));
$("pt_in").onclick();await t();assert.ok($("pt_msg").textContent.includes("No se pudo entrar"));
$("pt_m").value="ana@e.co";$("pt_p").value="corta";$("pt_reg").onclick();await t();assert.ok($("pt_msg").textContent.includes("8 caracteres"));
$("pt_p").value="clave1234";$("pt_reg").onclick();await t();$("pt_in").onclick();await t();
assert.ok(!$("portada").hidden&&$("app").hidden&&$("pt_new"),"sin empresa: sigue la portada");
$("pt_n").value="Solar SAS";$("pt_new").onclick();await t();assert.ok($("portada").hidden&&!$("app").hidden,"con empresa: entra a la calculadora");
$("calc").onclick();$("m_proyecto").value="Bodega";await w.guardar();
$("ac_ie").value="luis@e.co";$("ac_ir").value="lector";$("ac_inv").onclick();await t();
$("ac_out").onclick();await t();assert.ok(!$("portada").hidden&&$("app").hidden,"al salir vuelve la portada");
$("pt_m").value="luis@e.co";$("pt_p").value="clave1234";$("pt_reg").onclick();await t();$("pt_in").onclick();await t();
assert.ok($("portada").hidden&&!$("app").hidden,"invitado entra directo");assert.ok($("sel").innerHTML.includes("Bodega"));
console.log("PORTADA_PRIMERO_OK");})().catch(e=>{console.error("FALLO",e);process.exit(1)});
