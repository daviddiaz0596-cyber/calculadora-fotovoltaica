// Pruebas del tutorial de bienvenida. Requiere: npm i jsdom (NODE_PATH apuntando a node_modules)
const {JSDOM}=require("jsdom"),fs=require("fs"),assert=require("assert");
const esperar=ms=>new Promise(r=>setTimeout(r,ms));
function pagina(f,previo){const html=fs.readFileSync(__dirname+"/"+f,"utf8"),dom=new JSDOM(html,{runScripts:"outside-only",pretendToBeVisual:true,url:"https://x.test/"}),w=dom.window;
 w.Element.prototype.scrollIntoView=()=>{};w.scrollTo=()=>{};w.matchMedia=()=>({matches:false});if(previo)previo(w);w.eval(html.match(/<script>([\s\S]*)<\/script>/)[1]);return w}
const T=async(n,f)=>{await f();console.log("OK",n)};
const IDX="../index.html",DEMO="../demo/demo_registro.html",VISTO=w=>w.localStorage.setItem("fv_tutorial_v1:local","1");
(async()=>{
let w=pagina(IDX),$=id=>w.document.getElementById(id),Q=s=>[...w.document.querySelectorAll(s)];
await T("TUT.1 Primera visita: se abre solo con el paso 1, accesible y sin resaltar nada",async()=>{
 assert.equal($("tut"),null,"no aparece de golpe: espera a que cargue la pantalla");await esperar(450);
 const t=$("tut");assert.ok(t&&!t.hidden);assert.equal(t.getAttribute("role"),"dialog");assert.equal(t.getAttribute("aria-modal"),"true");assert.ok(t.getAttribute("aria-labelledby")&&t.getAttribute("aria-describedby"));
 assert.equal($("tut_p").textContent,"Paso 1 de 9");assert.ok($("tut_t").textContent.includes("Bienvenido"));assert.ok($("tut_a").disabled);assert.equal(Q(".tut-foco").length,0);assert.ok(t.classList.contains("centro"));assert.equal(w.document.activeElement,$("tut_s"))});
await T("TUT.2 Navegación: cada paso resalta UN elemento y abre el catálogo cuando toca",async()=>{
 $("tut_s").click();assert.equal($("tut_p").textContent,"Paso 2 de 9");assert.deepEqual(Q(".tut-foco").map(e=>e.id),["modo"]);
 $("tut_s").click();assert.equal(Q(".tut-foco").length,1);assert.ok(Q("details.cat")[0].classList.contains("tut-foco")&&Q("details.cat")[0].open);
 $("tut_t");$("tut").dispatchEvent(new w.KeyboardEvent("keydown",{key:"ArrowLeft",bubbles:true}));assert.equal($("tut_p").textContent,"Paso 2 de 9");
 $("tut").dispatchEvent(new w.KeyboardEvent("keydown",{key:"ArrowRight",bubbles:true}));assert.equal($("tut_p").textContent,"Paso 3 de 9")});
await T("TUT.3 Recorrido completo: omite «Tu empresa» sin cuenta, termina en «Entendido» y no vuelve a salir",async()=>{
 const titulos=[];for(let i=0;i<9;i++){titulos.push($("tut_t").textContent);if(i<8)$("tut_s").click()}
 assert.ok(!titulos.some(t=>t.includes("Tu empresa"))&&titulos[8].includes("Antes de usar")&&titulos.some(t=>t.includes("Calcula"))&&titulos.some(t=>t.includes("resultados")));assert.equal($("tut_s").textContent,"Entendido");
 $("tut_s").click();assert.ok($("tut").hidden&&Q(".tut-foco").length===0);assert.equal(w.localStorage.getItem("fv_tutorial_v1:local"),"1")});
await T("TUT.4 Usuario que vuelve: no se abre solo, pero «Ver tutorial» lo reabre desde el principio",async()=>{
 w=pagina(IDX,VISTO);$=id=>w.document.getElementById(id);Q=s=>[...w.document.querySelectorAll(s)];await esperar(450);assert.equal($("tut"),null);
 $("tut_ver").click();assert.ok(!$("tut").hidden&&$("tut_p").textContent==="Paso 1 de 9")});
await T("TUT.5 Escape cierra, recuerda que ya se vio y devuelve el foco",async()=>{
 w=pagina(IDX);$=id=>w.document.getElementById(id);Q=s=>[...w.document.querySelectorAll(s)];await esperar(450);
 $("tut").dispatchEvent(new w.KeyboardEvent("keydown",{key:"Escape",bubbles:true}));assert.ok($("tut").hidden);assert.equal(w.localStorage.getItem("fv_tutorial_v1:local"),"1");assert.equal(w.document.activeElement,$("tut_ver"))});
await T("TUT.6 El foco no escapa del diálogo (Tab y Mayús+Tab dan la vuelta)",async()=>{
 w=pagina(IDX);$=id=>w.document.getElementById(id);await esperar(450);
 $("tut_k").focus();$("tut").dispatchEvent(new w.KeyboardEvent("keydown",{key:"Tab",bubbles:true,cancelable:true}));assert.equal(w.document.activeElement,$("tut_s"));
 $("tut").dispatchEvent(new w.KeyboardEvent("keydown",{key:"Tab",shiftKey:true,bubbles:true,cancelable:true}));assert.equal(w.document.activeElement,$("tut_k"))});
await T("TUT.7 Con cuentas: no aparece en la portada, aparece al entrar a la empresa (con el paso «Tu empresa»), una vez por usuario",async()=>{
 w=pagina(DEMO);$=id=>w.document.getElementById(id);await esperar(450);assert.ok(!$("portada").hidden);assert.equal($("tut"),null,"nada de tutorial antes de entrar");
 const entrar=async(m,nuevo)=>{$("pt_m").value=m;$("pt_p").value="clave1234";if(nuevo)$("pt_reg").onclick();await esperar(30);$("pt_in").onclick();await esperar(30)};
 await entrar("ana@e.co",true);$("pt_n").value="Solar SAS";$("pt_new").onclick();await esperar(450);
 assert.ok($("portada").hidden&&$("tut")&&!$("tut").hidden&&$("tut_p").textContent==="Paso 1 de 10");
 for(let i=0;i<9;i++)$("tut_s").click();assert.ok($("tut_t").textContent.includes("Antes de usar"));$("tut_k").click();assert.ok($("tut").hidden);
 $("ac_out").onclick();await esperar(30);await entrar("luis@e.co",true);$("pt_n").value="Otra SA";$("pt_new").onclick();await esperar(450);
 assert.ok(!$("tut").hidden&&$("tut_p").textContent==="Paso 1 de 10","otro usuario lo ve aunque otro ya lo cerró");$("tut_k").click();
 $("ac_out").onclick();await esperar(30);await entrar("ana@e.co",false);await esperar(450);assert.ok($("tut").hidden,"quien ya lo vio no lo ve al volver")});
console.log("TUTORIAL: OK")})().catch(e=>{console.error("FALLO",e.message,"\n",(e.stack||"").split("\n").slice(1,4).join("\n"));process.exit(1)});
