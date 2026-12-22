// Pruebas de la interfaz y del informe PDF (Fase F). Requiere: npm i jsdom jspdf@2.5.1  (NODE_PATH apuntando a node_modules)
const {JSDOM}=require("jsdom"),{jsPDF}=require("jspdf"),fs=require("fs"),assert=require("assert");
const pagina=(f="index.html")=>{const html=fs.readFileSync(__dirname+"/../"+f,"utf8"),w=new JSDOM(html,{runScripts:"outside-only",pretendToBeVisual:true,url:"https://x.test/"}).window;
 w.Element.prototype.scrollIntoView=()=>{};w.scrollTo=()=>{};w.matchMedia=()=>({matches:false});w.eval(html.match(/<script>([\s\S]*)<\/script>/)[1]+";window.__C=C;window.__calc=calc;window.__cp=construirPDF;window.__pdfTxt=pdfTxt;");return w};
const T=(n,f)=>{f();console.log("OK",n)};
let w=pagina(),$=id=>w.document.getElementById(id),Q=s=>[...w.document.querySelectorAll(s)];
T("F.1 Módulos numerados: todos los campos aplicables aparecen y los módulos se adaptan al tipo de sistema",()=>{
 for(const [m,n] of [["G",6],["O",8],["H",8]]){$("modo").value=m;$("modo").onchange();assert.equal(Q("details.mod").length,n,m);
  assert.equal(Q("#campos input,#campos select").length,w.__C.filter(c=>c[6].includes(m)).length,"campos en "+m)}
 assert.ok(Q("details.mod>summary").map(x=>x.textContent).every(t=>/^\d+\. /.test(t)))});
T("F.2 Validación en tiempo real: marca el campo, explica y se limpia al corregir",()=>{
 $("modo").value="G";$("modo").onchange();$("c_pr").value="0";$("c_pr").dispatchEvent(new w.Event("input",{bubbles:true}));
 assert.ok($("c_pr").classList.contains("bad")&&$("c_pr").getAttribute("aria-invalid")==="true"&&$("vivo").textContent.includes("Rendimiento"));
 $("c_vmp").value="60";$("c_vmp").dispatchEvent(new w.Event("input",{bubbles:true}));assert.ok(!$("c_pr").classList.contains("bad")===false);
 $("c_pr").value="0.75";$("c_vmp").value="41.5";$("c_pr").dispatchEvent(new w.Event("input",{bubbles:true}));assert.equal(Q("#campos input.bad").length,0);assert.equal($("vivo").innerHTML,"")});
T("F.3 Ayudas técnicas: el ⓘ muestra y oculta la explicación",()=>{
 const b=Q(".ay[data-k=noct]")[0];assert.ok($("ay_noct").hidden);b.click();assert.ok(!$("ay_noct").hidden&&$("ay_noct").textContent.includes("NOCT")||!$("ay_noct").hidden);b.click();assert.ok($("ay_noct").hidden)});
T("F.4 Resultado: indicadores, resumen del proyecto, estado 'Pendiente' y banner de resultado preliminar",()=>{
 $("m_proyecto").value="Bodega";$("calc").onclick();const h=$("res").innerHTML;
 assert.ok(Q("#res .chip").length>=6&&Q("#res .chip.p").length>=1&&Q("#res .chip.ok").length>=1);assert.ok(h.includes("Resultado preliminar")&&h.includes("tag p")&&h.includes("Resumen del proyecto")&&h.includes("Versión del motor de cálculo")&&h.includes("Normativa de referencia")&&h.includes("Bodega"));
 assert.ok(Q("#res .kpi").length===4&&$("pdf"))});
T("F.5 Diseño bloqueado: banner rojo, indicador en error, sin KPIs ni dimensionamiento",()=>{
 $("modo").value="O";$("modo").onchange();$("c_v_bat").value="10";$("calc").onclick();
 assert.ok(Q("#res .ban.e").length===1&&$("res").innerHTML.includes("Diseño bloqueado")&&Q("#res .chip.e").length>=1&&Q("#res .kpi").length===0&&!$("res").innerHTML.includes("Cables (cobre)"))});
T("F.6 Equipos aplicados desde el catálogo aparecen en el resumen",()=>{
 $("modo").value="G";$("modo").onchange();$("cat_t").value="paneles";$("cat_t").onchange();$("cat_e").value="ja-jam72s30-540-mr";$("cat_e").onchange();$("cat_ap").onclick();$("calc").onclick();
 assert.ok($("res").innerHTML.includes("JA Solar JAM72S30-540/MR")&&$("res").innerHTML.includes("Verificado en copia"))});
T("F.7 PDF sin jsPDF (página publicada) explica por qué; con jsPDF genera el archivo",()=>{
 $("pdf").onclick();assert.ok($("aviso").textContent.includes("alojada en tu sitio"));
 let guardado=null;w.jspdf={jsPDF:function(o){const d=new jsPDF(o);d.save=n=>{guardado=n};return d}};$("pdf").onclick();assert.equal(guardado,"informe-fotovoltaico.pdf")});
T("F.8 Contenido del PDF: tres bloques diferenciados, versión del motor, aviso de alcance, varias páginas",()=>{
 const r=w.__calc({},"G"),doc=w.__cp(jsPDF,{meta:{empresa:"Solar SAS",proyecto:"Bodega Norte",cliente:"ACME"},modo:"On-grid",res:r,entradas:{...Object.fromEntries(w.__C.map(c=>[c[0],c[2]]))},equipos:{paneles:"JA Solar 540 (Verificado en copia de la ficha)"},version:"2.0.0",fecha:"21/12/2026"}),s=doc.output();
 assert.ok(s.startsWith("%PDF")&&doc.getNumberOfPages()>=2);
 ["Datos suministrados","Resultados calculados","Recomendaciones pendientes de validaci","v2.0.0","Bodega Norte","Solar SAS","constituyen","certificacion"].forEach(t=>assert.ok(s.includes(t),t));
 const b=w.__cp(jsPDF,{meta:{},modo:"Off-grid",res:w.__calc({v_banco:48,v_bat:10},"O"),entradas:{consumo:300},equipos:{},version:"2.0.0",fecha:"x"}).output();assert.ok(b.includes("DISENO BLOQUEADO"))});
T("F.9 Texto del PDF: los símbolos fuera de la fuente estándar se convierten (≥ → >=, ✔ → OK) y no se pierden",()=>{
 const t=w.__pdfTxt("Voc ≥ 450 V → ✔ η ≤ 1");assert.equal(t,"Voc >= 450 V -> OK eta <= 1")});
console.log("FASE F: interfaz e informe OK");
