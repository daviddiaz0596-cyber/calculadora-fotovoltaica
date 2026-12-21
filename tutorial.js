// Tutorial de bienvenida: guiado, accesible (diálogo modal, teclado, foco) y mostrado una sola vez por usuario y dispositivo. Se reabre con «Ver tutorial».
const TUT_PASOS=[
[null,"Bienvenido a la calculadora fotovoltaica","En un minuto verás cómo dimensionar un sistema solar: elegir el tipo, ingresar los datos, calcular y leer los resultados. Puedes cerrar este tutorial en cualquier momento y volver a abrirlo con el botón «Ver tutorial»."],
["#modo","1. Elige el tipo de sistema","On-grid: conectado a la red. Off-grid: aislado, con baterías. Híbrido: red y baterías. Al cambiarlo, el formulario muestra solo los datos que ese sistema necesita."],
["details.cat","2. Elige tus equipos (opcional)","En el catálogo selecciona un panel, inversor, batería o regulador y pulsa «Aplicar al cálculo». Cada equipo muestra su estado: verificado, parcial, pendiente o genérico. Si falta un dato lo verás como PENDIENTE: la calculadora no lo inventa."],
["#campos","3. Completa los datos por módulos","Ubicación y sol, consumo, paneles, inversor, baterías, cables y costos. Toca ⓘ para ver una ayuda. Un campo en rojo está fuera de rango o es incompatible, y debajo se explica el motivo. En los campos «0 = sin dato», el 0 significa que no conoces ese valor."],
["#eqs","Consumo por equipos (opcional)","Si no conoces tu consumo mensual, agrega tus equipos con potencia, cantidad y horas al día, y pulsa «Usar como consumo»."],
["#calc","4. Calcula","Pulsa Calcular. Si hay una incompatibilidad eléctrica crítica, el diseño se bloquea y se explica por qué: corrige los campos en rojo y calcula de nuevo."],
["#res","5. Lee los resultados","Los indicadores de color significan: verde correcto, ámbar advertencia, rojo error, azul pendiente o estimado. Un resultado marcado como preliminar depende de datos estimados o pendientes."],
["#save","6. Guarda y comparte","Escribe un nombre de proyecto y pulsa «Guardar proyecto». En los resultados puedes copiar el informe, compartirlo o descargar el PDF (el PDF está en la versión alojada en tu sitio)."],
["#cuenta","Tu empresa","Aquí cambias de empresa, invitas a tu equipo y ves tu rol: administrador, ingeniero (crea y edita proyectos) o lector (solo consulta)."],
[null,"Antes de usar los resultados","Esta herramienta es un apoyo al diseño: sus cifras son estimaciones preliminares y deben ser validadas por un profesional competente con las fichas de los fabricantes y la normativa vigente (RETIE, NTC 2050). Puedes volver a ver este tutorial cuando quieras."]];
var tutAbierto=false,tutI=0,tutPasos=[],tutPrev=null; // var: refrescar() puede llamar a tutorialAuto antes de que este archivo termine de ejecutarse
const tutClave=()=>"fv_tutorial_v1:"+(typeof Cloud!=="undefined"&&Cloud.user?Cloud.user.id:"local");
function tutVisto(){try{return localStorage.getItem(tutClave())==="1"}catch(e){return false}}
function tutMarcar(){try{localStorage.setItem(tutClave(),"1")}catch(e){}}
const tutVisible=el=>!!el&&!el.closest("[hidden]");
function tutorialIniciar(){if(tutAbierto)return;tutPasos=TUT_PASOS.filter(([s])=>!s||tutVisible(document.querySelector(s)));tutI=0;tutAbierto=true;tutPrev=document.activeElement;tutCrear();tutMostrar()}
function tutCrear(){let t=$("tut");if(!t){t=document.createElement("div");t.id="tut";t.setAttribute("role","dialog");t.setAttribute("aria-modal","true");t.setAttribute("aria-labelledby","tut_t");t.setAttribute("aria-describedby","tut_x");
 t.innerHTML='<div class="tut-card"><small id="tut_p" aria-live="polite"></small><h3 id="tut_t"></h3><p id="tut_x"></p><div class="btns"><button type="button" id="tut_a">Anterior</button><button type="button" id="tut_s" class="main">Siguiente</button><button type="button" id="tut_k">Saltar tutorial</button></div></div>';document.body.appendChild(t);
 $("tut_a").onclick=()=>tutIr(-1);$("tut_s").onclick=()=>tutIr(1);$("tut_k").onclick=tutCerrar;
 t.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();tutCerrar()}else if(e.key==="ArrowRight")tutIr(1);else if(e.key==="ArrowLeft")tutIr(-1);
  else if(e.key==="Tab"){const b=[...t.querySelectorAll("button:not([disabled])")],i=b.indexOf(document.activeElement);if(e.shiftKey&&i<=0){e.preventDefault();b[b.length-1].focus()}else if(!e.shiftKey&&i===b.length-1){e.preventDefault();b[0].focus()}}})}
 t.hidden=false}
function tutMostrar(){Q(".tut-foco").forEach(e=>e.classList.remove("tut-foco"));const[sel,tit,txt]=tutPasos[tutI],el=sel?document.querySelector(sel):null,t=$("tut");
 t.classList.toggle("centro",!el);t.classList.remove("arriba");
 if(el){if(el.tagName==="DETAILS")el.open=true;el.classList.add("tut-foco");el.scrollIntoView({block:"center",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});t.classList.toggle("arriba",el.getBoundingClientRect().top>innerHeight/2)}
 $("tut_p").textContent=`Paso ${tutI+1} de ${tutPasos.length}`;$("tut_t").textContent=tit;$("tut_x").textContent=txt;$("tut_a").disabled=tutI===0;$("tut_s").textContent=tutI===tutPasos.length-1?"Entendido":"Siguiente";$("tut_s").focus()}
function tutIr(d){const n=tutI+d;if(n<0)return;if(n>=tutPasos.length)return tutCerrar();tutI=n;tutMostrar()}
function tutCerrar(){tutMarcar();tutAbierto=false;Q(".tut-foco").forEach(e=>e.classList.remove("tut-foco"));const t=$("tut");if(t)t.hidden=true;const f=tutPrev&&tutPrev.isConnected&&tutPrev!==document.body?tutPrev:$("tut_ver");if(f)f.focus()}
function tutorialAuto(){if(tutAbierto||tutVisto()||$("app").hidden)return;setTimeout(()=>{if(!tutAbierto&&!tutVisto()&&!$("app").hidden)tutorialIniciar()},300)}
$("tut_ver").onclick=tutorialIniciar;
