const EQ_APL={}; // equipos aplicados al cálculo por categoría: {id,nombre,valores}
const CAT_MODO={paneles:"GOH",inversores:"GOH",baterias:"OH",reguladores:"OH"};
// Textos para el resumen y el informe. Si un valor ya no es el de la ficha, se dice y se pierde el estado «Verificado».
function equiposAplicados(d,m){const r={};for(const c in EQ_APL){if(!CAT_MODO[c].includes(m))continue;const x=EQ_APL[c],dif=Object.keys(x.valores).filter(k=>d[k]!==x.valores[k]);
 r[c]=dif.length?`${x.nombre} — MODIFICADO A MANO (${dif.map(k=>(CAT_CAMPOS[c].find(y=>y[0]===k)||[k,k])[1]).join(", ")}): ya no corresponde a la ficha`:`${x.nombre} (${x.estado})`}return r}
const equiposIds=()=>Object.fromEntries(Object.entries(EQ_APL).map(([c,x])=>["_eq_"+c,x.id])); // se guarda con el proyecto
function equipoFijar(it){EQ_APL[it.categoria]={id:it.id,nombre:catNombre(it),estado:ESTADOS[it.estado],valores:Object.fromEntries(Object.entries(catAplicar(it).valores).filter(([k])=>it.datos[k]!==null))}}
function equiposRestaurar(v){Object.keys(EQ_APL).forEach(c=>delete EQ_APL[c]);for(const c in CAT_CAMPOS){const id=v["_eq_"+c],it=typeof id==="string"?catBuscar(id,catUsr):null;if(it&&it.categoria===c)equipoFijar(it)}}
// Interfaz del catálogo: ver, aplicar, crear, editar/duplicar y eliminar equipos (los del usuario se guardan en este dispositivo).
const CAT_META=[["fabricante","Fabricante"],["modelo","Modelo exacto"],["variante","Variante / sufijo"],["fuente_url","URL de la ficha oficial (https://…)"],["archivo","Nombre del PDF"],["revision","Revisión del documento"],["fecha_consulta","Fecha de consulta (AAAA-MM-DD)"],["notas","Notas"]];
let catUsr=(()=>{const r={};try{const o=JSON.parse(localStorage.getItem("fvcat")||"{}");for(const c in CAT_CAMPOS)if(o&&Array.isArray(o[c]))r[c]=o[c].filter(x=>x&&x.id&&x.categoria===c&&x.datos)}catch(e){}return r})(),catConf=0;
const catSave=()=>{try{localStorage.setItem("fvcat",JSON.stringify(catUsr));return true}catch(e){return false}};
const catSel=()=>catBuscar($("cat_e").value,catUsr),catNombre=x=>[x.fabricante,x.modelo,x.variante].filter(Boolean).join(" ");
function catRender(sel){$("cat_e").innerHTML=catListar($("cat_t").value,catUsr).map(x=>`<option value="${esc(x.id)}">${esc(catNombre(x))}</option>`).join("");if(sel)$("cat_e").value=sel;catInfo()}
function catInfo(){const it=catSel(),z=$("cat_info");$("cat_form").hidden=true;if(!it){z.innerHTML="";return}
 const cls=/^verificado/.test(it.estado)?"ok":"w",filas=CAT_CAMPOS[it.categoria].filter(([k])=>it.datos[k]!==undefined).map(([k,l])=>`<div class="row"><span>${esc(l)}</span><span>${it.datos[k]===null?"PENDIENTE":esc(it.datos[k])}</span></div>`).join("");
 z.innerHTML=`<div class="ban ${cls}"><b>${esc(ESTADOS[it.estado])}</b></div>${filas}<p><small>${/^https:\/\//.test(it.fuente_url||"")?`<a href="${esc(it.fuente_url)}" target="_blank" rel="noopener">Ficha: ${esc(it.archivo||"enlace")}</a>`:"Sin enlace a ficha"}${it.revision?" · revisión "+esc(it.revision):""}${it.fecha_consulta?" · consultada "+esc(it.fecha_consulta):""}</small></p>${it.notas?`<p><small>${esc(it.notas)}</small></p>`:""}`}
function catAplicarUI(){const it=catSel();if(!it)return;const r=catAplicar(it);setVals(r.valores);equipoFijar(it);
 msg(`Aplicado: ${catNombre(it)} (${ESTADOS[it.estado]}).`+(r.pendientes.length?` Sin dato en la ficha: ${r.pendientes.join(", ")}. Revisa estos campos manualmente.`:"")+(it.categoria==="baterias"?" Ajusta también la tensión del banco.":""))}
function catFormulario(it){const c=$("cat_t").value,z=$("cat_form");const v=(k)=>it[k]==null?"":esc(it[k]);
 z.innerHTML=CAT_META.map(([k,l])=>`<div class="f"><label for="cf_${k}">${l}</label><input id="cf_${k}" value="${v(k)}"></div>`).join("")+CAT_CAMPOS[c].map(([k,l])=>`<div class="f"><label for="cn_${k}">${esc(l)}</label><input id="cn_${k}" type="number" step="any" value="${it.datos&&it.datos[k]!=null?esc(it.datos[k]):""}" placeholder="vacío = pendiente"></div>`).join("")+
 `<label><input id="cf_ver" type="checkbox"${it.verificado?" checked":""}> Verifiqué estos datos contra la ficha oficial (requiere URL)</label><div class="btns"><button id="cf_ok" class="main" type="button">Guardar equipo</button><button id="cf_no" type="button">Cancelar</button></div><p id="cf_msg" role="alert"></p>`;
 z.hidden=false;$("cf_no").onclick=()=>{z.hidden=true};
 $("cf_ok").onclick=()=>{const n={id:it.id,categoria:c,datos:{}};CAT_META.forEach(([k])=>{n[k]=$("cf_"+k).value.trim()||null});n.fabricante=n.fabricante||"";n.modelo=n.modelo||"";n.notas=n.notas||"";n.verificado=$("cf_ver").checked;
  CAT_CAMPOS[c].forEach(([k])=>{const s=$("cn_"+k).value.trim();n.datos[k]=s===""?null:parseFloat(s)});const err=catValidar(n);if(err.length){$("cf_msg").textContent=err.join(" ");return}
  n.estado=catEstadoUsuario(n);const g=catGuardar(catUsr,n);if(!g){$("cf_msg").textContent="No se encontró el equipo a editar.";return}
  if(!catSave()){$("cf_msg").textContent="No se pudo guardar en este navegador.";return}catRender(g.id);msg(`Equipo «${catNombre(g)}» guardado (${ESTADOS[g.estado]}).`)}}
$("cat_t").onchange=()=>catRender();$("cat_e").onchange=catInfo;$("cat_ap").onclick=catAplicarUI;
$("cat_new").onclick=()=>catFormulario({datos:{},categoria:$("cat_t").value});
$("cat_ed").onclick=()=>{const it=catSel();if(!it)return;const base=CATALOGO_BASE.some(x=>x.id===it.id);catFormulario(base?Object.assign({},it,{id:null,verificado:false,notas:"Copia editable de "+catNombre(it)+". "+it.notas}):it);if(base)msg("Los equipos de fábrica no se modifican: se creó una copia editable, marcada como pendiente hasta que la verifiques.")};
$("cat_del").onclick=()=>{const it=catSel();if(!it)return;if(CATALOGO_BASE.some(x=>x.id===it.id))return msg("Los equipos de fábrica no se eliminan; puedes duplicarlos y eliminar la copia.");
 if(!catConf){catConf=1;$("cat_del").textContent="Pulsa otra vez para confirmar";setTimeout(()=>{catConf=0;$("cat_del").textContent="Eliminar"},4000);return}
 catConf=0;$("cat_del").textContent="Eliminar";catEliminar(catUsr,it.categoria,it.id);catSave();catRender();msg("Equipo eliminado.")};
catRender();
