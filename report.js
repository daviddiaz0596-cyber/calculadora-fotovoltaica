// Informe PDF (Fase F). Se genera en el navegador con jsPDF (solo en la versión alojada: requiere el script de jsPDF).
// Distingue DATOS SUMINISTRADOS, RESULTADOS CALCULADOS y RECOMENDACIONES PENDIENTES DE VALIDACIÓN.
const PDF_MAPA={"≥":">=","≤":"<=","→":"->","η":"eta","√":"raiz","Σ":"suma","ⓘ":"i","✔":"OK","✖":"X","⚠":"!","◔":"?","−":"-"};
const pdfTxt=s=>String(s).replace(/[≥≤→η√Σⓘ✔✖⚠◔−]/g,c=>PDF_MAPA[c]).replace(/[^\x09\x0A\x0D\x20-\x7E\u00A0-\u00FF\u2013\u2014\u2018\u2019\u201C\u201D\u2022]/g,"?");
function construirPDF(JsPDF,x){const doc=new JsPDF({unit:"mm",format:"a4"}),W=210,M=15,AN=W-2*M;let y=M,pag=1;
 const pie=()=>{doc.setFont("helvetica","normal");doc.setFontSize(8);doc.setTextColor(110);doc.text(pdfTxt(`Calculadora fotovoltaica - motor de calculo v${x.version} - ${x.fecha} - pagina ${pag}`),M,290)};
 const esp=h=>{if(y+h>280){pie();doc.addPage();pag++;y=M}};
 const titulo=t=>{esp(14);doc.setFillColor(11,37,69);doc.rect(M,y,AN,7,"F");doc.setTextColor(255);doc.setFont("helvetica","bold");doc.setFontSize(10);doc.text(pdfTxt(t),M+2,y+5);y+=10;doc.setTextColor(20)};
 const sub=t=>{esp(8);doc.setFont("helvetica","bold");doc.setFontSize(9.5);doc.setTextColor(31,78,121);doc.text(pdfTxt(t),M,y+4);y+=6.5;doc.setTextColor(20)};
 const fila=(a,b)=>{const ta=doc.splitTextToSize(pdfTxt(a),72),tb=doc.splitTextToSize(pdfTxt(b),AN-76),h=Math.max(ta.length,tb.length)*4.2+1;esp(h);doc.setFont("helvetica","normal");doc.setFontSize(9);doc.setTextColor(90);doc.text(ta,M,y+3.5);doc.setTextColor(20);doc.setFont("helvetica","bold");doc.text(tb,M+76,y+3.5);y+=h};
 const parrafo=(t,col)=>{const l=doc.splitTextToSize(pdfTxt(t),AN);esp(l.length*4.2+2);doc.setFont("helvetica","normal");doc.setFontSize(9);doc.setTextColor(...(col||[20,20,20]));doc.text(l,M,y+3.5);y+=l.length*4.2+2;doc.setTextColor(20)};
 const r=x.res,warns=r.A.filter(a=>!a.startsWith("INFORMACIÓN")),infos=r.A.filter(a=>a.startsWith("INFORMACIÓN"));
 doc.setFont("helvetica","bold");doc.setFontSize(17);doc.setTextColor(11,37,69);doc.text("Informe de dimensionamiento fotovoltaico",M,y+6);y+=12;
 doc.setFontSize(9);doc.setTextColor(90);doc.setFont("helvetica","normal");doc.text(pdfTxt(`Generado el ${x.fecha} - Motor de calculo v${x.version}`),M,y+3);y+=9;
 titulo("1. Informacion del proyecto");[["Empresa",x.meta.empresa],["Proyecto",x.meta.proyecto],["Cliente",x.meta.cliente],["Tipo de sistema",x.modo]].forEach(([a,b])=>fila(a,b||"-"));
 Object.entries(x.equipos||{}).forEach(([c,n])=>fila("Equipo ("+c+")",n));
 titulo("2. Datos suministrados (ingresados por el usuario)");let g="";C.forEach(c=>{if(!(c[0] in x.entradas)||!Number.isFinite(x.entradas[c[0]]))return;if(c[5]!==g){g=c[5];sub(g)}fila(c[1],String(x.entradas[c[0]]))});
 titulo("3. Resultados calculados");
 if(r.E.length){parrafo("DISENO BLOQUEADO: "+r.E.join(" | "),[176,0,32])}else{r.S.filter(s=>!s[0].startsWith("Protecciones")).forEach(([t,fl])=>{sub(t);fl.forEach(([a,b])=>fila(a,b))})}
 titulo("4. Advertencias tecnicas");warns.length?warns.forEach(a=>parrafo("- "+a,[154,74,0])):parrafo("Sin advertencias.");
 titulo("5. Supuestos y datos pendientes (valores estimados)");infos.length?infos.forEach(a=>parrafo("- "+a)):parrafo("Sin supuestos adicionales.");
 titulo("6. Recomendaciones pendientes de validacion normativa y tecnica");
 const prot=r.S.find(s=>s[0].startsWith("Protecciones"));prot?prot[1].forEach(([a,b])=>fila(a,b)):parrafo("No disponible (diseno bloqueado).");
 parrafo("Las protecciones, la puesta a tierra y la coordinacion son recomendaciones sujetas a validacion normativa (RETIE, NTC 2050 vigentes) por un profesional competente. No se citan articulos que no hayan sido verificados.");
 titulo("7. Normativa de referencia (pendiente de verificacion)");NORMAS.forEach(n=>fila(n.parametro,"PENDIENTE: "+n.referencia));parrafo("No se citan numerales colombianos sin verificar. Cada referencia debe confirmarse en la edicion vigente por un profesional competente.");
 titulo("8. Alcance");parrafo("Esta herramienta es un apoyo al dimensionamiento. Sus resultados son estimaciones preliminares y no constituyen certificacion RETIE ni sustituyen el diseno, la revision, la aprobacion ni la responsabilidad del profesional electricista o disenador competente.");
 pie();return doc}
