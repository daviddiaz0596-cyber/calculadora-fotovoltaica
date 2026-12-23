const assert=require("assert");global.C=undefined;const fs=require("fs");
eval(fs.readFileSync("data.js","utf8").replace(/^const /gm,"var ")+fs.readFileSync("strings.js","utf8").replace(/^const /gm,"var ")+fs.readFileSync("baterias.js","utf8").replace(/^const /gm,"var ")+fs.readFileSync("protecciones.js","utf8").replace(/^const /gm,"var ")+fs.readFileSync("arquitecturas.js","utf8").replace(/^const /gm,"var ")+fs.readFileSync("economia.js","utf8").replace(/^const /gm,"var ")+fs.readFileSync("catalogo.js","utf8").replace(/^const /gm,"var ")+fs.readFileSync("normativa.js","utf8").replace(/^const /gm,"var ")+fs.readFileSync("engine.js","utf8").replace(/^const /gm,"var "));
const r=m=>calc({},m);
assert.equal(r("G").datos.n,6);                       // 300 kWh/mes, HSP 4.5, PR efectivo 0.75*.97*.97
assert.ok(r("O").datos.nb>=8);                         // off-grid usa peor mes y litio
assert.ok(r("O").datos.n>r("G").datos.n);              // el peor mes exige más paneles
assert.ok(calc({pr:0},"G").B.includes("pr"));
assert.ok(calc({fases:2},"G").E.length>0);
const t1=calc({fases:3,v_ac:208},"G"),t0=calc({},"G");assert.ok(t1.S.length&&!t1.E.length);
assert.ok(calc({v_max_inv:50,v_max_mppt:50,v_min_mppt:10},"G").E.some(a=>a.includes("incompatibles")),"incompatibilidad de tensión bloquea el diseño");
let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
for(let i=0;i<2000;i++){const d={};C.forEach(c=>d[c[0]]=c[3]+rnd()*Math.min(c[4]-c[3],1000*Math.max(1,Math.abs(c[2]))));if(i%2)ENTEROS.forEach(k=>d[k]=Math.round(d[k]));["G","O","H"].forEach(m=>calc(d,m))}

// ===== FASE B1: equipos con datos verificados (fichas) y resultados esperados calculados a mano =====
const JA540={p_panel:540,voc:49.60,vmp:41.64,isc:13.86,imp:12.97,coef_voc:-0.275,coef_pmax:-0.35,coef_isc:0.045,noct:45,area_panel:2.584};
const JA550={p_panel:550,voc:49.90,vmp:41.96,isc:14.00,imp:13.11,coef_voc:-0.275,coef_pmax:-0.35,coef_isc:0.045,noct:45,area_panel:2.584};
const DEYE={v_max_inv:500,v_max_mppt:425,v_min_mppt:150,n_mppt:2,strings_mppt:1,i_max_inv:17,i_op_mppt:13,p_fv_max:6500,p_inv_sel:5};
const GROW={v_max_inv:450,v_max_mppt:430,v_min_mppt:120,n_mppt:1,strings_mppt:1,i_max_inv:40,p_fv_max:6000,p_inv_sel:5};
const cerca=(a,b,t=1e-6)=>Math.abs(a-b)<t, T=(nombre,f)=>{f();console.log("OK",nombre)};
T("B1.1 JA540+Deye: Voc en frío, Tc por NOCT, 6 en serie × 2 MPPT, sin errores ni advertencias de corriente",()=>{
 const r=calc({...JA540,...DEYE,tmin:10,tmax:35,consumo:600},"G"),x=r.datos;
 assert.equal(r.E.length,0);assert.ok(cerca(x.vocF,49.6*(1-0.00275*(10-25))),"Voc frío = 49.6·(1+β·ΔT)");
 assert.ok(cerca(x.tc,35+(45-20)*1000/800),"Tc = Ta+(NOCT-20)·G/800");assert.equal(x.se,6);assert.equal(x.pa,2);
 assert.ok(x.vocString<=500);assert.ok(!r.A.some(a=>a.startsWith("ADVERTENCIA")))});
T("B1.2 JA550+Deye: Imp 13,11 A > 13 A operativos genera ADVERTENCIA (no error)",()=>{
 const r=calc({...JA550,...DEYE,tmin:10,tmax:35,consumo:500},"G");
 assert.equal(r.E.length,0);assert.ok(r.A.some(a=>a.includes("supera la corriente operativa")))});
T("B1.3 Growatt (1 MPPT, 1 string): 18 paneles no caben → diseño BLOQUEADO sin resultados",()=>{
 const r=calc({...JA540,...GROW,tmin:10,tmax:35,consumo:900},"G");
 assert.ok(r.E.some(a=>a.includes("solo admite 1")));assert.ok(r.bloqueado&&r.S.length===0&&r.K.length===0)});
T("B1.4 Potencia FV sobre el máximo del inversor → ERROR",()=>{
 const r=calc({...JA540,...DEYE,tmin:10,tmax:35,consumo:700},"G");assert.ok(r.E.some(a=>a.includes("supera la máxima admitida")))});
T("B1.5 Isc por MPPT sobre el límite admisible → ERROR",()=>{
 const r=calc({...JA540,...DEYE,i_max_inv:14,tmin:10,tmax:35,consumo:600},"G");assert.ok(r.E.some(a=>a.includes("supera el máximo admisible")))});
T("B1.6 Banco 48 V con baterías de 10 V → ERROR y bloqueo",()=>{
 const r=calc({v_banco:48,v_bat:10},"O");assert.ok(r.E.some(a=>a.includes("no es múltiplo"))&&r.bloqueado&&r.B.includes("v_banco"))});
T("B1.7 Litio: 10 kWh/día, 1 día, DoD estimado 0,8, η 0,92 → 8 baterías 4S×2P, 48 V, 19,2 kWh nominales",()=>{
 const x=calc({},"O").datos;assert.equal(x.nb,8);assert.ok(cerca(x.vBanco,48));assert.ok(cerca(x.eNom,19.2))});
T("B1.8 Plomo-ácido: DoD estimado 0,5 → 12 baterías (4S×3P)",()=>{assert.equal(calc({tipo_bat:2},"O").datos.nb,12)});
T("B1.9 Límite de corriente de la ficha superado → ERROR (no advertencia)",()=>{
 assert.ok(calc({i_bat_max:30},"O").E.some(a=>a.startsWith("ERROR")))});
T("B1.10 Sin NOCT/coeficientes: INFORMACIÓN de supuestos, sin inventar valores",()=>{
 const r=calc({},"G");assert.equal(r.E.length,0);assert.ok(r.A.some(a=>a.includes("sin NOCT"))&&r.A.some(a=>a.includes("sin coeficiente de Isc")))});
T("B1.11 Propiedades (3000 casos): si no hay error, serie·paralelo=n, Voc en frío ≤ límite, strings ≤ entradas, tensión del banco exacta, sin NaN/Infinity",()=>{
 let sd=11;const rr=()=>(sd=sd*16807%2147483647)/2147483647;let ok=0;
 for(let i=0;i<3000;i++){const d=valores();C.forEach(c=>{if(rr()<0.35)d[c[0]]=Math.min(c[4],Math.max(c[3],c[2]*(0.5+rr()*1.5)))});
  ["G","O","H"].forEach(m=>{const r=calc(d,m);if(r.E.length){assert.ok(!r.K.length&&!r.S.length,"bloqueado sin resultados");return}
   const x=r.datos;ok++;assert.ok(Number.isFinite(x.pr)&&x.pr>0);assert.equal(x.n,x.se*x.pa);assert.ok(x.vocString<=d.v_max_inv+1e-9);
   assert.ok(x.pa<=Math.floor(d.n_mppt)*Math.floor(d.strings_mppt));if(d.p_fv_max>0)assert.ok(x.pr*1000<=d.p_fv_max+1e-6);
   if(m!=="G")assert.ok(cerca(x.vBanco,d.v_banco,1e-9));assert.ok(!/NaN|Infinity/.test(JSON.stringify(r.S)),"NaN/Infinity en "+m)})}
 assert.ok(ok>500,"casos válidos evaluados: "+ok)});

// ===== FASE B2: conductores, protecciones y regulador =====
const VIC={reg_vmax:250,reg_imax:100,reg_pmax:5800,reg_isc:70,reg_vb_min:12,reg_vb_max:48};
T("B2.1 Conductor: s = 2·L·I/(σ·ΔV) y comercial por ampacidad",()=>{
 let r=conductor(20,13.25,0.015*6*41.5,2,1.56*13.9,0.8);assert.ok(r.ok&&cerca(r.s,2*20*13.25/(48*3.735),1e-9)&&r.c===4);
 r=conductor(30,60,1,2,75,1);assert.ok(r.ok&&cerca(r.s,75,1e-9)&&r.a===16&&r.c===95,"manda la caída: 95 mm²")});
T("B2.2 Sin calibre en catálogo → FUERA DE CATÁLOGO (nunca un calibre inexistente ni Infinity)",()=>{
 assert.equal(conductor(10,1000,5,2,1250,0.8).ok,false);
 const r=calc({p_inv_sel:900},"G");assert.ok(r.A.some(a=>a.includes("fuera del catálogo"))&&JSON.stringify(r.S).includes("FUERA DE CATÁLOGO")&&!/Infinity|NaN/.test(JSON.stringify(r.S)))});
T("B2.3 Fusible de string: requerido si la corriente inversa supera el fusible máximo del panel",()=>{
 const base={...JA540,tmin:10,tmax:35,n_mppt:1,strings_mppt:3,i_max_inv:50};
 let r=calc({...base,consumo:1200,fusible_max:25},"G");assert.equal(r.E.length,0);assert.ok(JSON.stringify(r.S).includes("25 A por string"));
 r=calc({...base,consumo:1200,fusible_max:20},"G");assert.ok(r.E.some(a=>a.includes("no hay valor estándar")));
 r=calc({...base,consumo:600,strings_mppt:2,fusible_max:25},"G");assert.ok(JSON.stringify(r.S).includes("No requerido: corriente inversa"));
 r=calc({...base,consumo:1200},"G");assert.ok(JSON.stringify(r.S).includes("PENDIENTE: fusible máximo"))});
T("B2.4 Regulador Victron 250/100: Voc de string de 8 paneles (413 V) supera 250 V → ERROR",()=>{
 assert.ok(calc({...JA540,...VIC,tmin:10},"O").E.some(a=>a.includes("tensión FV máxima absoluta del regulador")))});
T("B2.5 Regulador Victron con 4 en serie (206,6 V): válido, 1 regulador",()=>{
 const r=calc({...JA540,...VIC,tmin:10,v_max_inv:250,v_max_mppt:245},"O");assert.equal(r.E.length,0);
 assert.ok(JSON.stringify(r.S).includes("Reguladores necesarios")&&r.datos.se===4)});
T("B2.6 Banco fuera de las tensiones del regulador → ERROR",()=>{
 assert.ok(calc({...JA540,...VIC,tmin:10,v_max_inv:250,v_max_mppt:245,v_banco:96,v_bat:12},"O").E.some(a=>a.includes("fuera de las tensiones admitidas")))});
T("B2.7 Protecciones: pendientes marcadas, nunca inventadas",()=>{
 const s=JSON.stringify(calc({},"O").S);assert.ok(s.includes("PENDIENTE")&&s.includes("validación normativa"))});

// ===== FASE C: catálogo =====
const ESTV=Object.keys(ESTADOS);
T("C.1 Estructura: ids únicos, categorías y estados válidos, nombre exacto, sin 'verificado' sin URL de ficha",()=>{
 const ids=CATALOGO_BASE.map(x=>x.id);assert.equal(new Set(ids).size,ids.length);
 CATALOGO_BASE.forEach(x=>{assert.ok(CAT_CAMPOS[x.categoria],x.id);assert.ok(ESTV.includes(x.estado),x.id);assert.ok(x.fabricante&&x.modelo,x.id);
  if(/^verificado/.test(x.estado))assert.ok(/^https:\/\//.test(x.fuente_url)&&x.fecha_consulta,"verificado sin fuente: "+x.id);
  if(x.estado==="generico")assert.equal(x.fabricante,"Genérico")})});
T("C.2 Todos los valores del catálogo respetan los rangos del motor",()=>{CATALOGO_BASE.forEach(x=>assert.deepEqual(catValidar(x),[],x.id))});
T("C.3 Datos de las fichas conservan los valores verificados y los desconocidos siguen en null",()=>{
 const g=id=>CATALOGO_BASE.find(x=>x.id===id).datos;assert.equal(g("ja-jam72s30-540-mr").voc,49.60);assert.equal(g("ja-jam72s30-550-mr").imp,13.11);
 assert.equal(g("ja-jam72s30-540-mr").coef_vmp,null);assert.equal(g("growatt-spf-5000-es").i_max_inv,null);assert.equal(g("growatt-spf-5000-es").i_op_mppt,null);
 assert.equal(CATALOGO_BASE.find(x=>x.id==="dyness-b4850").estado,"pendiente")});
T("C.4 Aplicar equipos del catálogo reproduce el resultado de la prueba B1.1 (JA540 + Deye)",()=>{
 const p=catAplicar(catBuscar("ja-jam72s30-540-mr")),i=catAplicar(catBuscar("deye-sun-5k-sg03lp1-eu"));
 const r=calc({...p.valores,...i.valores,tmin:10,tmax:35,consumo:600},"G");assert.equal(r.E.length,0);assert.equal(r.datos.se,6);assert.equal(r.datos.pa,2);
 assert.deepEqual(p.pendientes,["Coef. Vmp (%/°C)"]);assert.deepEqual(i.pendientes,["Tensión AC (V)"])});
T("C.5 Dato desconocido no se inventa: Growatt deja pendiente Isc admisible y no pisa el campo; las 'sin dato' del motor quedan en 0",()=>{
 const r=catAplicar(catBuscar("growatt-spf-5000-es"));assert.ok(r.pendientes.includes("Isc máx. por MPPT (A)")&&!("i_max_inv" in r.valores));assert.equal(r.valores.i_op_mppt,0)});
T("C.6 Catálogo→motor: JA550+Deye avisa Imp > 13 A; Victron+JA540 bloquea 8 en serie (igual que B1.2/B2.4)",()=>{
 const v=o=>catAplicar(catBuscar(o)).valores;
 assert.ok(calc({...v("ja-jam72s30-550-mr"),...v("deye-sun-5k-sg03lp1-eu"),tmin:10,tmax:35,consumo:500},"G").A.some(a=>a.includes("supera la corriente operativa")));
 assert.ok(calc({...v("ja-jam72s30-540-mr"),...v("victron-smartsolar-250-100"),tmin:10},"O").E.some(a=>a.includes("regulador")))});
T("C.7 Alta, edición, duplicado de fábrica y baja de equipos de usuario",()=>{
 const usr={};let n=catGuardar(usr,{categoria:"paneles",fabricante:"X",modelo:"M1",datos:{p_panel:500,voc:48,vmp:40,isc:13,imp:12}});
 assert.ok(n.id.startsWith("u-")&&catListar("paneles",usr).some(x=>x.id===n.id));
 n=catGuardar(usr,{...n,modelo:"M2"});assert.equal(catBuscar(n.id,usr).modelo,"M2");assert.equal(usr.paneles.length,1,"edita sin duplicar");
 const base=CATALOGO_BASE.find(x=>x.id==="ja-jam72s30-540-mr"),c=catGuardar(usr,{...base,id:null});assert.notEqual(c.id,base.id);assert.equal(usr.paneles.length,2);
 assert.equal(catEliminar(usr,"paneles",n.id),true);assert.equal(catEliminar(usr,"paneles","no-existe"),false);assert.equal(catListar("paneles",usr).filter(x=>x.id===base.id).length,1,"el de fábrica sigue")});
T("C.8 Validación de equipos de usuario: faltan datos, fuera de rango y 'verificado' sin URL",()=>{
 assert.ok(catValidar({categoria:"paneles",fabricante:"",modelo:"",datos:{}}).length>=2);
 assert.ok(catValidar({categoria:"paneles",fabricante:"A",modelo:"B",datos:{voc:5000}}).some(e=>e.includes("Voc")));
 assert.ok(catValidar({categoria:"paneles",fabricante:"A",modelo:"B",datos:{},verificado:true}).some(e=>e.includes("URL")));
 assert.equal(catEstadoUsuario({fuente_url:"https://x",verificado:true}),"verificado_usuario");assert.equal(catEstadoUsuario({verificado:true}),"pendiente")});

// ===== FASE D: arquitecturas y economía =====
const PRE=0.75*0.97*0.97;
T("D.1 On-grid: autoconsumo, excedentes e importación (balance diario)",()=>{
 const x=calc({},"G").datos,gd=x.pr*4.5*PRE,auto=Math.min(gd*0.7,10);
 assert.ok(cerca(x.gd,gd,1e-9)&&cerca(x.bal.auto,auto,1e-9)&&cerca(x.bal.exc,gd-auto,1e-9)&&cerca(x.bal.imp,10-auto,1e-9)&&cerca(x.bal.auto+x.bal.imp,10,1e-9))});
T("D.2 On-grid: sin compensación de excedentes se informa el escenario simplificado",()=>{
 assert.ok(calc({},"G").A.some(a=>a.includes("sin compensación de excedentes")));assert.ok(!calc({tarifa_exc:300},"G").A.some(a=>a.includes("sin compensación")))});
T("D.3 Híbrido: % paneles + baterías + red = 100 %, con detalle manual (40 % por baterías, η 0,95)",()=>{
 const x=calc({},"H").datos,gd=x.gd,pd=Math.min(gd,6),pb=Math.min(gd-pd,4/0.95);
 assert.ok(cerca(x.bal.fv,pd/10,1e-9)&&cerca(x.bal.bat,pb*0.95/10,1e-9));assert.ok(cerca(x.bal.fv+x.bal.bat+x.bal.red,1,1e-9));assert.ok(cerca(x.bal.w.fv+x.bal.w.bat+x.bal.w.red,1,1e-9))});
T("D.4 Híbrido: sin energía por baterías (0 %) el aporte de baterías es 0 y no es un on-grid con baterías",()=>{
 const x=calc({frac_bat:0},"H").datos;assert.equal(x.bal.bat,0);assert.ok(JSON.stringify(calc({},"H").S).includes("Estrategia"))});
T("D.5 Off-grid: peor mes, excedente y días de recarga = consumo·autonomía/η / excedente",()=>{
 const x=calc({},"O").datos,req=10/0.95,exc=x.gdMin-req;assert.ok(exc>0&&cerca(x.diasRecarga,10*1/0.95/exc,1e-9))});
T("D.6 Off-grid limitado por área no cubre el peor mes → ERROR y bloqueo",()=>{
 const r=calc({area_disp:10},"O");assert.ok(r.E.some(a=>a.includes("no cubre el consumo en el peor mes"))&&r.bloqueado)});
const EC={tot:5000,desp:1000,exc:0,repBat:0,mode:"G"},ECd={...valores(),tarifa:1,escal:0,degrad:0,om_pct:0,tasa_desc:10,tarifa_exc:0};
T("D.7 Economía: flujo constante 1000/año sobre 5000 → recuperación 5 años, VAN 4077,04, TIR ≈ 19,8 %, LCOE 5000/9077,04",()=>{
 const e=economia(ECd,EC);assert.ok(cerca(e.pb,5,1e-9)&&cerca(e.van,-5000+1000*(1-Math.pow(1.1,-25))/0.1,1e-6)&&e.tir>0.197&&e.tir<0.199&&cerca(e.lcoe,5000/(1000*(1-Math.pow(1.1,-25))/0.1),1e-9))});
T("D.8 Economía: O&M y reposición de baterías cada 10 años reducen el flujo exactamente en su valor",()=>{
 const e=economia({...ECd,om_pct:2,vida_bat:10},{...EC,repBat:700});assert.ok(cerca(e.flujo[0],1000-100,1e-9)&&cerca(e.flujo[9],1000-100-700,1e-9)&&cerca(e.flujo[19],1000-100-700,1e-9)&&cerca(e.flujo[23],900,1e-9))});
T("D.9 Economía: excedentes valorados solo si hay compensación; off-grid sin ahorro ni recuperación",()=>{
 assert.equal(economia(ECd,{...EC,exc:500}).ahorro1,1000);assert.equal(economia({...ECd,tarifa_exc:0.5},{...EC,exc:500}).ahorro1,1250);
 const o=economia(ECd,{...EC,mode:"O"});assert.equal(o.ahorro1,0);assert.equal(o.pb,null);assert.equal(o.tir,null)});
T("D.10 Propiedades (arquitecturas): economía finita y balance híbrido suma 100 %",()=>{
 let sd=5;const rr=()=>(sd=sd*16807%2147483647)/2147483647;let n=0;
 for(let i=0;i<2500;i++){const d=valores();C.forEach(c=>{if(rr()<0.35)d[c[0]]=Math.min(c[4],Math.max(c[3],c[2]*(0.5+rr()*1.5)))});
  ["G","O","H"].forEach(m=>{const r=calc(d,m);if(r.E.length)return;n++;const x=r.datos;assert.ok(Number.isFinite(x.ec.van)&&Number.isFinite(x.ec.lcoe)&&(x.ec.tir===null||Number.isFinite(x.ec.tir)));
   if(m==="H")assert.ok(cerca(x.bal.fv+x.bal.bat+x.bal.red,1,1e-9)&&x.bal.exc>=-1e-9)})}assert.ok(n>300,"casos válidos: "+n)});

// ===== FASE G / Etapa 10: normativa =====
T("N.1 Registro de normativa: campos obligatorios, ninguna entrada marcada como verificada, sin numerales colombianos inventados",()=>{
 NORMAS.forEach(n=>{["norma","edicion","numeral","parametro","aplicacion"].forEach(k=>assert.ok(k in n,n.id+":"+k));assert.equal(n.estado,"pendiente_revision",n.id);assert.equal(n.numeral,null,"sin numeral verificado: "+n.id)});
 assert.ok(NORMAS.some(n=>/RETIE/.test(n.norma))&&NORMAS.some(n=>/NTC 2050/.test(n.norma)))});

// ===== Versión 2.1: errores encontrados en la prueba de estrés =====
T("R.1 740 kWh/mes con datos de fábrica: no se bloquea por corriente (8 en serie × 2) y respeta la Isc por MPPT",()=>{
 const r=calc({consumo:740},"G");assert.equal(r.E.length,0);assert.equal(r.datos.se,8);assert.equal(r.datos.pa,2)});
T("R.2 Área limitada: los paneles instalados caben y se avisa la menor cobertura",()=>{
 const r=calc({consumo:1000,area_disp:30},"G");assert.equal(r.E.length,0);assert.ok(r.datos.n*2.58<=30&&r.datos.n===10);assert.ok(r.A.some(a=>a.includes("cobertura será menor")));
 assert.ok(calc({area_disp:6},"G").E.some(a=>a.includes("en serie")),"área menor que la serie mínima")});
T("R.3 Por encima de 600 A no se inventa un breaker",()=>{
 const s=JSON.stringify(calc({p_inv_sel:900},"G").S);assert.ok(s.includes('"Breaker AC","FUERA DE CATÁLOGO')&&!s.includes('"Breaker AC","4688'))});
T("R.4 Híbrido con 0,25 días de autonomía: la batería entrega solo lo que guarda y la red cubre el resto",()=>{
 const r=calc({autonomia:0.25,ah_bat:10,frac_bat:80},"H"),x=r.datos;assert.equal(r.E.length,0);const tope=x.eNom*0.8*0.92;
 assert.ok(x.bal.bat*10<=tope+1e-9&&cerca(x.bal.fv+x.bal.bat+x.bal.red,1,1e-9));assert.ok(r.A.some(a=>a.includes("el banco entrega como máximo")))});
T("R.5 Vida útil de 7,5 años: 3 reposiciones (años 8, 15 y 23); 12,5 años: 1; 25 años: 0",()=>{
 const años=v=>{const o=[];for(let y=1;y<=25;y++)for(let k=reposiciones(v,y,25);k>0;k--)o.push(y);return o};
 assert.deepEqual(años(7.5),[8,15,23]);assert.deepEqual(años(12.5),[13]);assert.deepEqual(años(25),[]);assert.deepEqual(años(10),[10,20])});
T("R.6 TIR mayor que 100 %: flujo constante de 3 veces la inversión → 300 %",()=>{
 const e=economia(ECd,{...EC,desp:15000});assert.ok(cerca(e.tir,3,1e-6))});
T("R.7 Decimales en campos de opción se rechazan",()=>{["tipo_bat","n_mppt","strings_mppt"].forEach(k=>assert.ok(calc({[k]:1.5},"O").B.includes(k),k));assert.equal(calc({tipo_bat:1.5},"G").E.length,0,"no aplica en on-grid")});
T("R.8 Salida AC: la capacidad corregida del cable nunca es menor que el breaker (criterio elegido el 23/12/2026)",()=>{
 // 4,5 kW a 240 V: 18,75 A × 1,25 = 23,4 A → breaker 25 A; con factor 0,8 un cable de 4 mm² (30 A) queda en 24 A: debe subir a 6 mm²
 const s=calc({p_inv_sel:4.5},"G").S,fila=(t,k)=>s.find(x=>x[0].startsWith(t))[1].find(x=>x[0].startsWith(k))[1];
 assert.ok(fila("Protecciones","Breaker AC").startsWith("25 A"));assert.ok(fila("Cables","Salida AC").startsWith("6 mm²"))});
console.log("TODAS LAS PRUEBAS OK");
