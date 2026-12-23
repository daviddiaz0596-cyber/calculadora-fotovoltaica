// Interfaz: formulario, equipos, proyectos y resultados.
const $=id=>document.getElementById(id),Q=s=>document.querySelectorAll(s);let ultimo="";
const esObjeto=o=>!!o&&typeof o==="object"&&!Array.isArray(o);
// Proyectos en este dispositivo. Con cuenta, cada usuario y empresa tiene su propio espacio (proyectos guardados sin internet).
const store={clave:()=>Cloud.user&&Cloud.org?`fvp:${Cloud.user.id}:${Cloud.org}`:"fvp",
 get(){const r=Object.create(null);try{const o=JSON.parse(localStorage.getItem(this.clave())||"{}");if(esObjeto(o))for(const k of Object.keys(o)){const p=limpiarProyecto(o[k]);if(p)r[k]=p}}catch(e){}return r},
 set(o){try{localStorage.setItem(this.clave(),JSON.stringify(o));return true}catch(e){return false}}};
// Devuelve el proyecto con solo datos válidos, o null si no es un proyecto.
function limpiarProyecto(p){if(!esObjeto(p)||!["G","O","H"].includes(p.modo)||!esObjeto(p.v))return null;const v={};
 for(const k of Object.keys(p.v)){const x=p.v[k];if(x===null||typeof x==="number"||typeof x==="string")v[k]=x}
 return{modo:p.modo,cli:typeof p.cli==="string"?p.cli:"",v,eq:(Array.isArray(p.eq)?p.eq:[]).filter(Array.isArray).map(r=>r.slice(0,4))}}
let memoria={}; // valores de todos los campos, también los que el sistema elegido no muestra
let abierto=null; // proyecto abierto: {id,nombre,actualizado,org} en la nube o {nombre,local:true} en el dispositivo
const recordar=()=>C.forEach(c=>{const e=$("c_"+c[0]);if(e)memoria[c[0]]=e.value});
const MODULOS=[["2. Ubicación y condiciones solares",["Sitio","Peor mes","Pérdidas"]],["3. Consumo eléctrico",["Consumo"]],["4. Paneles solares",["Panel solar","Panel: datos térmicos"]],["5. Inversor",["Inversor","Inversor: límites","Red AC"]],["6. Baterías",["Baterías","Tipo de batería","Batería: límites"]],["7. Reguladores",["Regulador externo"]],["8. Protecciones y conductores",["Cables"]],["10. Análisis económico",["Costos","Autoconsumo y excedentes","Análisis económico","Retorno y ambiente"]]];
const AYUDAS={noct:"Temperatura nominal de operación de la célula (ficha del panel, ~45 °C). Con ella se estima la temperatura de célula; sin dato se usa ambiente + 25 °C (estimado).",coef_vmp:"Coeficiente de temperatura de Vmp. Muchas fichas no lo traen: con 0 se aproxima con otros coeficientes y se marca como estimado.",coef_isc:"Coeficiente de temperatura de Isc (positivo, de la ficha). Con 0 se usa la Isc de STC sin corregir.",fusible_max:"Fusible máximo en serie del módulo (ficha). Con él se decide si hace falta fusible por string.",p_fv_max:"Potencia FV máxima que admite el inversor (ficha). Superarla bloquea el diseño.",i_op_mppt:"Corriente de operación máxima por MPPT (ficha). Si la Imp de los strings la supera se avisa.",i_max_inv:"Corriente de cortocircuito admisible por MPPT (ficha). Superarla bloquea el diseño.",strings_mppt:"Número de strings que se conectan físicamente a cada MPPT.",dod:"Profundidad de descarga admisible de la batería (ficha). Con 0 se estima por tecnología (litio 0,8; plomo 0,5).",derate:"Producto del factor por temperatura ambiente y del factor por agrupamiento de conductores, tomados de la tabla normativa aplicable.",hsp_min:"Horas sol pico del mes más bajo (PVGIS o IDEAM). El sistema aislado se dimensiona con este valor.",pr:"Rendimiento global del sistema (típico 0,75 a 0,85). No lo combines con pérdidas que ya incluya.",perd_orient:"Pérdida adicional al PR por orientación e inclinación. Evita contarla dos veces.",perd_sombra:"Pérdida adicional al PR por sombras. Evita contarla dos veces.",pct_auto:"Parte de la generación que se consume en el momento. Es un supuesto: sin perfil horario no se puede calcular.",tasa_desc:"Tasa para el VAN: es un supuesto tuyo (costo de capital).",reg_vmax:"Tensión FV máxima absoluta del regulador en frío. 0 = sin regulador externo.",n_mppt:"Número de seguidores MPPT independientes del inversor."};
// Sin argumentos conserva lo escrito; con los datos de un proyecto, lo que falte toma el valor de fábrica (null = se guardó vacío).
function build(vals){const m=$("modo").value;if(vals){memoria={};C.forEach(c=>{if(c[0] in vals)memoria[c[0]]=vals[c[0]]===null?"":vals[c[0]]})}else recordar();const old=memoria;let h="";
 MODULOS.forEach(([tit,grs])=>{let cuerpo="";grs.forEach(g=>{const cs=C.filter(c=>c[5]===g&&c[6].includes(m));if(!cs.length)return;
  cuerpo+=`<h2>${g}</h2>`+cs.map(c=>{const ay=AYUDAS[c[0]];return `<div class="f"><label for="c_${c[0]}">${c[1]}${ay?` <span class="ay" role="button" tabindex="0" data-k="${c[0]}" aria-label="Ayuda: ${esc(c[1])}">ⓘ</span>`:""}</label>${campoHTML(c,old[c[0]]??c[2])}</div>${ay?`<small class="ayt" id="ay_${c[0]}" hidden>${ay}</small>`:""}`}).join("")});
  if(cuerpo)h+=`<details class="mod" open><summary>${tit}</summary>${cuerpo}</details>`});$("campos").innerHTML=h;validarVivo()}
function campoHTML(c,v){const op=OPCIONES[c[0]];if(!op)return `<input id="c_${c[0]}" type="number" step="any" inputmode="decimal" value="${esc(v)}">`;
 const vale=op.some(([x])=>String(x)===String(v)); // un valor antiguo no válido se deja sin elegir para que se corrija
 return `<select id="c_${c[0]}">${vale?"":'<option value="" selected>Elige…</option>'}${op.map(([x,t])=>`<option value="${x}"${String(x)===String(v)?" selected":""}>${esc(t)}</option>`).join("")}</select>`}
function validarVivo(){Q("#campos .bad").forEach(e=>e.classList.remove("bad"));const r=validar(leer(),$("modo").value);
 r.B.forEach(k=>{const e=$("c_"+k);if(e)e.classList.add("bad")});Q("#campos input,#campos select").forEach(e=>e.setAttribute("aria-invalid",e.classList.contains("bad")?"true":"false"));
 $("vivo").innerHTML=r.E.length?`<div class="ban e" role="status"><b>Datos por revisar</b><ul>${r.E.map(x=>"<li>"+esc(x)+"</li>").join("")}</ul></div>`:""}

function setVals(o){Object.entries(o).forEach(([k,v])=>{memoria[k]=v;const e=$("c_"+k);if(e)e.value=v});marcarViejo();validarVivo()}
function leer(){recordar();const d={};C.forEach(c=>{const v=c[0] in memoria?parseFloat(memoria[c[0]]):c[2];d[c[0]]=!$("c_"+c[0])&&!Number.isFinite(v)?c[2]:v});return d}
// El resultado en pantalla deja de corresponder a los datos: se avisa y no se puede exportar hasta recalcular.
function marcarViejo(){if(!ultimoRes||ultimoRes.viejo)return;ultimoRes.viejo=true;const b=document.createElement("div");b.className="ban w";b.id="viejo";b.setAttribute("role","status");b.innerHTML="<b>⚠ Cambiaste los datos: este resultado está desactualizado. Pulsa Calcular.</b>";$("res").prepend(b);["cp","sh","pdf"].forEach(k=>{if($(k))$(k).disabled=true})}
function limpiarRes(){ultimoRes=null;ultimo="";$("res").innerHTML='<p class="vacio">Llena los datos y pulsa Calcular.</p>'}
function addEq(n="",w=100,c=1,h=4){const r=document.createElement("div");r.className="eq";r.innerHTML=`<input placeholder="Equipo" value="${esc(n)}"><input type="number" aria-label="W" value="${esc(w)}"><input type="number" aria-label="Cantidad" value="${esc(c)}"><input type="number" step="any" aria-label="Horas al día" value="${esc(h)}"><button type="button" aria-label="Quitar">✕</button>`;r.lastChild.onclick=()=>r.remove();$("eqs").appendChild(r)}
const leerEq=()=>[...Q("#eqs .eq")].map(r=>[...r.querySelectorAll("input")].map(i=>i.value));
function usarEq(){let kwh=0,w=0;const mal=[];leerEq().forEach(([n,p,c,h],i)=>{const[P,K,H]=[p,c,h].map(parseFloat);if(!(P>=0&&K>=0&&H>=0&&H<=24)){mal.push(n||"equipo "+(i+1));return}kwh+=P*K*H/1000*30;w+=P*K});
 if(mal.length){$("eqinfo").textContent=`Revisa ${mal.join(", ")}: potencia y cantidad no pueden ser negativas ni estar vacías, y las horas van de 0 a 24. No se aplicó nada.`;return}
 if(!(kwh>0)){$("eqinfo").textContent="Agrega al menos un equipo con consumo. No se aplicó nada.";return}
setVals({consumo:+kwh.toFixed(1),p_pico:Math.round(w*.8)});$("eqinfo").textContent=`${kwh.toFixed(0)} kWh/mes y ${Math.round(w*.8)} W de carga simultánea (factor 0.8) aplicados.`}
let pedidoLista=0,guardando=false,pedidoAbrir=0;
async function proyectos(){const n=++pedidoLista,org=Cloud.org,vigente=()=>n===pedidoLista&&org===Cloud.org,op=(v,t)=>`<option value="${esc(v)}">${esc(t)}</option>`; // solo pinta la última petición y de la empresa elegida
 let h='<option value="">Proyectos guardados…</option>';const loc=Object.keys(store.get());
 if(!Cloud.org){h+=loc.map(k=>op("d:"+k,k)).join("")}
 else{if(loc.length)h+=`<optgroup label="Solo en este dispositivo">${loc.map(k=>op("d:"+k,k)).join("")}</optgroup>`;
  if(!Cloud.sinRed){$("sel").innerHTML='<option value="">Cargando proyectos…</option>';try{const l=await Cloud.listar();if(!vigente())return;h+=l.map(p=>op("n:"+p.id,p.nombre)).join("")}catch(e){if(!vigente())return;msg("No se pudo leer la lista de proyectos de la empresa.")}}}
 $("sel").innerHTML=h}
const guardarLocal=(n,p)=>{const o=store.get();o[n]=p;return store.set(o)};
// Guarda el proyecto. Si el nombre ya lo usa otro proyecto, o alguien lo cambió desde que se abrió, no lo pisa: pide confirmar.
async function guardar(reemplazar){if(guardando)return;const n=$("m_proyecto").value.trim();if(!n)return msg("Escribe un nombre de proyecto.");if(n.length>120)return msg("El nombre admite hasta 120 caracteres.");
 if(Cloud.org&&Cloud.rol==="lector")return msg("Tu rol es solo lectura.");
 const d=leer(),m=$("modo").value,vacios=C.filter(c=>c[6].includes(m)&&!Number.isFinite(d[c[0]])).map(c=>c[1]);if(vacios.length)return msg("No se guardó: falta completar "+vacios.join(", ")+".");
 const nombreAnt=abierto&&abierto.nombre===n?abierto:null,datos=Object.assign({},d,equiposIds()),cli=$("m_cliente").value,eq=leerEq(),pisar=reemplazar===true,org=Cloud.org;
 const local=t=>{if(!pisar&&!(nombreAnt&&nombreAnt.local)&&n in store.get())return confirmarReemplazo(`Ya existe «${n}» en este dispositivo.`);
  if(guardarLocal(n,{modo:m,cli,v:datos,eq})){abierto={nombre:n,local:true};msg(t)}else msg("No se pudo guardar en este navegador.")};
 guardando=true;$("save").disabled=true;
 try{if(!org)local(`Proyecto «${n}» guardado en este dispositivo.`);
  else if(Cloud.sinRed)local(`Sin conexión: «${n}» quedó guardado solo en este dispositivo. Cuando vuelva internet, ábrelo y pulsa Guardar para subirlo.`);
  else{const enNube=nombreAnt&&!nombreAnt.local&&nombreAnt.org===org?nombreAnt:null;
   try{const r=await Cloud.guardar({nombre:n,cliente:cli,modo:m,datos,equipos:eq},enNube,pisar);
    if(r.conflicto)confirmarReemplazo(r.conflicto==="cambio"?`Otra persona cambió «${n}» después de que lo abriste.`:`Ya existe «${n}» en la empresa.`);
    else{if(Cloud.org===org)abierto={id:r.id,nombre:n,actualizado:r.actualizado,org};
     let t=`Proyecto «${n}» guardado en la empresa.`;if(nombreAnt&&nombreAnt.local&&Cloud.org===org){const o=store.get();delete o[n];store.set(o);t+=" Se quitó la copia de este dispositivo."}msg(t)}}
   catch(e){if(esRed(e)){Cloud.sinRed=true;renderCuenta();local(`Se perdió la conexión: «${n}» quedó guardado solo en este dispositivo. Ábrelo y pulsa Guardar cuando vuelva internet.`)}else msg("No se pudo guardar: "+e.message)}}
 }finally{guardando=false;$("save").disabled=false}
 await proyectos()}
function confirmarReemplazo(t){msg(t+" No se guardó. Cambia el nombre para guardarlo aparte, o reemplaza el existente. ");const b=document.createElement("button");b.type="button";b.id="reemplazar";b.textContent="Reemplazar";b.onclick=()=>guardar(true);$("aviso").appendChild(b)}
async function cargar(){const v=$("sel").value;if(!v)return;const id=v.slice(2),k=++pedidoAbrir,org=Cloud.org;let p,ab;
 if(v[0]==="n"){try{const r=await Cloud.abrir(id);if(k!==pedidoAbrir||org!==Cloud.org)return;p=limpiarProyecto({modo:r.modo,cli:r.cliente||"",v:r.datos,eq:r.equipos});ab={id:r.id,nombre:r.nombre,actualizado:r.actualizado,org}}catch(e){return msg("No se pudo abrir: "+e.message)}}
 else{p=store.get()[id];ab={nombre:id,local:true}}
 if(!p)return msg("El proyecto está dañado y no se puede abrir.");
 abierto=ab;$("modo").value=p.modo;$("m_proyecto").value=ab.nombre;$("m_cliente").value=p.cli;build(p.v);equiposRestaurar(p.v);limpiarRes();$("eqs").innerHTML="";p.eq.forEach(r=>addEq(...r));
 const vac=C.filter(c=>c[6].includes(p.modo)&&p.v[c[0]]===null).map(c=>c[1]);msg(vac.length?"Este proyecto se guardó con campos vacíos: "+vac.join(", ")+".":"")}
let porBorrar=null;
async function borrar(){const v=$("sel").value;if(!v)return msg("Elige primero un proyecto de la lista.");
 if(porBorrar!==v){porBorrar=v;$("del").textContent="Pulsa otra vez para eliminar";setTimeout(()=>{porBorrar=null;$("del").textContent="Eliminar seleccionado"},4000);return}
 porBorrar=null;$("del").textContent="Eliminar seleccionado";const id=v.slice(2);
 if(v[0]==="n"){try{await Cloud.borrar(id)}catch(e){return msg("No se pudo eliminar: "+e.message)}if(abierto&&abierto.id===id)abierto=null}else{const p=store.get();delete p[id];if(!store.set(p))return msg("No se pudo eliminar en este navegador.");if(abierto&&abierto.local&&abierto.nombre===id)abierto=null}
 msg("Proyecto eliminado.");await proyectos()}
async function copiar(t,b,ok){try{await navigator.clipboard.writeText(t);b.textContent=ok}catch(e){b.textContent="No se pudo copiar"}}
// Importa un respaldo sin pisar lo que ya existe: si el nombre está ocupado, agrega «(importado)».
function importar(){let o;try{o=JSON.parse($("imp").value)}catch(e){o=null}const ent=esObjeto(o)?Object.keys(o).map(k=>[k,limpiarProyecto(o[k])]):[],ok=ent.filter(x=>x[1]);
 if(!ok.length)return msg("El texto no es un respaldo válido: no se importó nada.");const s=store.get();
 ok.forEach(([k,p])=>{let n=k,i=1;while(n in s)n=`${k} (importado${i++>1?" "+(i-1):""})`;s[n]=p});
 if(!store.set(s))return msg("No se pudo guardar en este navegador.");proyectos();msg(`Se importaron ${ok.length} proyectos en este dispositivo.`+(ok.length<ent.length?` ${ent.length-ok.length} no eran válidos y se omitieron.`:""))}
// El respaldo incluye los proyectos de este dispositivo y, con cuenta y conexión, los de la empresa.
async function respaldo(){const o=store.get(),b=$("bk");if(Cloud.org&&!Cloud.sinRed){try{(await Cloud.todos()).forEach(r=>{const p=limpiarProyecto({modo:r.modo,cli:r.cliente||"",v:r.datos,eq:r.equipos});if(p)o[r.nombre in o?r.nombre+" (empresa)":r.nombre]=p})}catch(e){return msg("No se pudo leer los proyectos de la empresa: "+e.message)}}
 if(!Object.keys(o).length)return msg("No hay proyectos para respaldar.");await copiar(JSON.stringify(o),b,"Copiado")}
function msg(t){$("aviso").textContent=t;if(t)$("aviso").scrollIntoView({block:"nearest"})}
const CHIP={ok:["✔","Correcto"],w:["⚠","Advertencia"],e:["✖","Error"],p:["◔","Pendiente"],i:["ⓘ","Estimado"]};
const fila=(a,b,z)=>{const p=/PENDIENTE|FUERA DE CATÁLOGO/.test(b);return `<div class="row${z?" tot":""}"><span>${esc(a)}</span><span>${p?'<span class="tag p">Pendiente</span> ':""}${esc(b)}</span></div>`};
function run(){const m=$("modo").value,d=leer(),r=calc(d,m),R=$("res");validarVivo();
 const info={proyecto:$("m_proyecto").value,cliente:$("m_cliente").value,empresa:(Cloud.orgs.find(o=>o.id===Cloud.org)||{}).nombre||"",sistema:$("modo").selectedOptions[0].text,equipos:equiposAplicados(d,m)};ultimoRes={r,d,m,info,viejo:false};
 const chips=r.checks&&r.checks.length?`<div class="chips" aria-label="Indicadores de compatibilidad">${r.checks.map(([n,s])=>`<span class="chip ${s}">${CHIP[s][0]} ${esc(n)} · ${CHIP[s][1]}</span>`).join("")}</div>`:"";
 if(r.E.length){(r.B||[]).forEach(k=>{const e=$("c_"+k);if(e){e.classList.add("bad");e.setAttribute("aria-invalid","true")}});const b=document.querySelector("#campos .bad");if(b)b.scrollIntoView({block:"center",behavior:"smooth"});
  R.innerHTML=chips+`<div class="ban e" role="alert"><b>✖ ${r.bloqueado?"Diseño bloqueado: incompatibilidad crítica (no se muestra ningún dimensionamiento)":"Hay datos por corregir (marcados en rojo)"}</b><ul>${r.E.map(x=>"<li>"+esc(x)+"</li>").join("")}</ul></div>`+(r.A.length?`<div class="ban i"><b>ⓘ Supuestos y datos pendientes</b><ul>${r.A.map(x=>"<li>"+esc(x)+"</li>").join("")}</ul></div>`:"");ultimo="";return}
 const warns=r.A.filter(x=>!x.startsWith("INFORMACIÓN")),infos=r.A.filter(x=>x.startsWith("INFORMACIÓN")),pend=JSON.stringify(r.S).includes("PENDIENTE");
 let h=chips+(warns.length?`<div class="ban w"><b>⚠ Avisos</b><ul>${warns.map(x=>"<li>"+esc(x)+"</li>").join("")}</ul></div>`:'<div class="ban ok"><b>✔ Sin errores ni advertencias</b></div>');
 if(infos.length||pend)h+=`<div class="ban i"><b>◔ Resultado preliminar: depende de datos estimados o pendientes. No es un resultado definitivo.</b><ul>${infos.map(x=>"<li>"+esc(x)+"</li>").join("")}</ul></div>`;
 h+='<div class="kpis">'+r.K.map(([v,l])=>`<div class="kpi"><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join("")+"</div>";
 const eqs=Object.entries(info.equipos),resumen=[["Proyecto",info.proyecto||"—"],["Cliente",info.cliente||"—"],["Tipo de sistema",info.sistema],["Consumo / sitio",`${d.consumo} kWh/mes · HSP ${d.hsp} kWh/m²·día`],...eqs,["Versión del motor de cálculo",MOTOR_VERSION]];
 h+="<h2>Resumen del proyecto</h2>"+resumen.map(([a,b])=>fila(a,String(b))).join("");
 let t=`INFORME DE DIMENSIONAMIENTO FOTOVOLTAICO\n${info.proyecto}${info.cliente?" — "+info.cliente:""}\nSistema: ${info.sistema}\nVersión del motor: ${MOTOR_VERSION}\n\n`;
 r.S.forEach(([ti,fl])=>{h+=`<h2>${esc(ti)}</h2>`;t+=ti.toUpperCase()+"\n";fl.forEach(([a,b,z])=>{h+=fila(a,b,z);t+=`${a}: ${b}\n`});t+="\n"});
 h+="<h2>Normativa de referencia (pendiente de verificación)</h2>"+NORMAS.map(n=>fila(n.parametro,"PENDIENTE: "+n.referencia)).join("");t+="NORMATIVA DE REFERENCIA (pendiente de revisión por profesional competente)\n"+NORMAS.map(n=>`${n.parametro}: ${n.referencia}`).join("\n")+"\n\n";
 if(r.A.length)t+="AVISOS Y SUPUESTOS\n"+r.A.map(x=>"- "+x).join("\n")+"\n\n";
 const dis="Estimación preliminar de apoyo al diseño. Debe ser validada por un ingeniero con datos del fabricante y la normativa vigente (RETIE, NTC 2050) antes de instalar; no sustituye la revisión, aprobación ni responsabilidad del profesional competente.";
 h+=`<div class="btns"><button id="cp" type="button">Copiar informe</button><button id="sh" type="button">Compartir</button><button id="pdf" type="button">Descargar PDF</button></div><p class="dis">${dis}</p>`;t+=dis;ultimo=t;R.innerHTML=h;
 $("cp").onclick=()=>copiar(ultimo,$("cp"),"Copiado");$("sh").onclick=()=>navigator.share?navigator.share({title:"Informe fotovoltaico",text:ultimo}).catch(()=>{}):copiar(ultimo,$("sh"),"Copiado");
 $("pdf").onclick=()=>{if(!(window.jspdf&&window.jspdf.jsPDF))return msg("La descarga de PDF está disponible en la versión alojada en tu sitio (esta página no permite descargas). Usa «Copiar informe».");
  const entradas=Object.fromEntries(C.filter(c=>c[6].includes(m)).map(c=>[c[0],d[c[0]]]));construirPDF(window.jspdf.jsPDF,{meta:info,modo:info.sistema,res:r,entradas,equipos:info.equipos,version:MOTOR_VERSION,fecha:new Date().toLocaleDateString("es-CO")}).save("informe-fotovoltaico.pdf")};
 if(matchMedia("(max-width:859px)").matches)R.scrollIntoView({behavior:"smooth"})}
let ultimoRes=null;
$("modo").onchange=()=>{build();marcarViejo()};["m_proyecto","m_cliente"].forEach(k=>$(k).addEventListener("input",marcarViejo));$("campos").addEventListener("input",marcarViejo);$("calc").onclick=run;$("campos").addEventListener("input",validarVivo);$("campos").addEventListener("click",e=>{const k=e.target.dataset&&e.target.dataset.k;if(k){const t=$("ay_"+k);t.hidden=!t.hidden}});$("campos").addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.dataset&&e.target.dataset.k)e.target.click()});
$("addeq").onclick=()=>addEq();$("useq").onclick=usarEq;$("save").onclick=()=>guardar();$("sel").onchange=cargar;$("del").onclick=borrar;$("bk").onclick=()=>respaldo();$("imp_btn").onclick=importar;
addEq("Nevera",150,1,8);addEq("Iluminación LED",10,8,5);build();iniciarCuenta();
