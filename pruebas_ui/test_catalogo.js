const {JSDOM}=require("jsdom");const fs=require("fs");const assert=require("assert");
const html=fs.readFileSync(__dirname+"/../index.html","utf8");
const w=new JSDOM(html,{runScripts:"outside-only",pretendToBeVisual:true,url:"https://x.test/"}).window;w.Element.prototype.scrollIntoView=()=>{};w.scrollTo=()=>{};w.matchMedia=()=>({matches:false});
w.eval(html.match(/<script>([\s\S]*)<\/script>/)[1]);const $=id=>w.document.getElementById(id),ch=(e,v)=>{e.value=v;e.onchange&&e.onchange()};
assert.ok($("cat_e").options.length>=5);
ch($("cat_e"),"ja-jam72s30-550-mr");assert.ok($("cat_info").innerHTML.includes("Verificado en copia")&&$("cat_info").innerHTML.includes("PENDIENTE"));
$("cat_ap").onclick();assert.equal($("c_voc").value,"49.9");assert.equal($("c_noct").value,"45");assert.ok($("aviso").textContent.includes("Coef. Vmp"),"avisa lo que falta");
ch($("cat_t"),"inversores");ch($("cat_e"),"growatt-spf-5000-es");assert.ok($("cat_info").innerHTML.includes("Parcial"));$("cat_ap").onclick();assert.ok($("aviso").textContent.includes("Isc máx"));
ch($("cat_t"),"baterias");ch($("cat_e"),"dyness-b4850");assert.ok($("cat_info").innerHTML.includes("Pendiente de documentación"));
// alta de un equipo propio
ch($("cat_t"),"paneles");$("cat_new").onclick();assert.ok(!$("cat_form").hidden);
$("cf_fabricante").value="Mi marca";$("cf_modelo").value='M-1 <b>';$("cn_p_panel").value="500";$("cn_voc").value="48";$("cn_vmp").value="40";$("cn_isc").value="13";$("cn_imp").value="12";$("cf_ok").onclick();
assert.ok($("cat_e").innerHTML.includes("Mi marca")&&!$("cat_e").innerHTML.includes("<b>"),"alta y HTML escapado");assert.ok($("cat_info").innerHTML.includes("Pendiente de documentación"),"un equipo propio nace pendiente");
// no se puede marcar verificado sin URL
$("cat_ed").onclick();$("cf_ver").checked=true;$("cf_ok").onclick();assert.ok($("cf_msg").textContent.includes("URL"));
$("cf_fuente_url").value="https://ejemplo.com/ficha.pdf";$("cf_ok").onclick();assert.ok($("cat_info").innerHTML.includes("Verificado por el usuario"));
// fuera de rango
$("cat_ed").onclick();$("cn_voc").value="5000";$("cf_ok").onclick();assert.ok($("cf_msg").textContent.includes("Voc"));$("cf_no").onclick();
// de fábrica: no se elimina, se duplica
ch($("cat_e"),"ja-jam72s30-540-mr");$("cat_del").onclick();assert.ok($("aviso").textContent.includes("de fábrica"));
const n=$("cat_e").options.length;$("cat_ed").onclick();$("cf_modelo").value="JAM72S30-540/MR copia";$("cf_ok").onclick();assert.equal($("cat_e").options.length,n+1);assert.ok($("cat_info").innerHTML.includes("Pendiente"),"la copia pierde la verificación");
// baja con confirmación
$("cat_del").onclick();assert.equal($("cat_e").options.length,n+1,"primer clic solo pide confirmar");$("cat_del").onclick();assert.equal($("cat_e").options.length,n);
console.log("UI_CATALOGO_OK");
