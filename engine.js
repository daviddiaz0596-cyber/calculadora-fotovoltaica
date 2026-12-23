const MOTOR_VERSION="2.1.1";
// Motor de cálculo (una sola fuente). Sin interfaz: se prueba con `node tests.js`.
const SIG=48,SEC=[2.5,4,6,10,16,25,35,50,70,95,120,150,185,240],FUS=[10,12,15,20,25,30],BRK=[15,20,25,30,40,50,60,70,80,90,100,125,150,175,200,250,300,400,500,600],REG=[20,30,40,60,80,100,150,200],ETA_INV=.92;
// Ampacidad Cu 90 °C (NEC 310.16, ≤30 °C), tamaño comercial mm² → A. Verificar terminales a 75 °C.
const AMP=[[2.5,25],[4,30],[6,40],[10,55],[16,75],[25,95],[35,130],[50,145],[70,195],[95,225],[120,260],[150,320],[185,350],[240,380]];
const brk=v=>{const b=BRK.find(x=>x>=v-1e-9);return b?b+" A":`FUERA DE CATÁLOGO: requiere ≥ ${f(v,0)} A y la lista llega a ${BRK[BRK.length-1]} A. Solicita una selección técnica`}; // nunca se inventa un calibre
const nx=(v,l)=>l.find(x=>x>=v-1e-9)??Math.ceil(v),money=x=>"$"+Math.round(x).toLocaleString("es-CO"),f=(x,n=1)=>x.toLocaleString("es-CO",{maximumFractionDigits:n,minimumFractionDigits:n});
function cable(L,I,dv,k,Ireq){const s=k*L*I/(SIG*dv),a=(AMP.find(r=>r[1]>=Ireq)||[Infinity])[0];return{s,a,c:Math.max(nx(s,SEC),a)}}
function valores(){const d={};C.forEach(c=>d[c[0]]=c[2]);return d}
function validar(d,m){const E=[],B=[],bad=(k,t)=>{E.push(t);B.push(...[].concat(k))};
for(const[k,l,,mn,mx,,md]of C){if(!md.includes(m))continue;const v=d[k];if(!Number.isFinite(v))bad(k,l+": valor no numérico.");else if(v<mn||v>mx)bad(k,`${l}: debe estar entre ${mn} y ${mx}.`)}
if(E.length)return{E,B};
if(d.vmp>=d.voc)bad(["vmp","voc"],"Vmp debe ser menor que Voc.");if(d.imp>=d.isc)bad(["imp","isc"],"Imp debe ser menor que Isc.");
if(!(d.v_min_mppt<d.v_max_mppt&&d.v_max_mppt<=d.v_max_inv))bad(["v_min_mppt","v_max_mppt","v_max_inv"],"Debe cumplirse: Vmín MPPT < Vmáx MPPT ≤ Vdc máxima.");
if(d.tmin>=d.tmax)bad(["tmin","tmax"],"La temperatura mínima debe ser menor que la máxima.");
if(m!=="G"&&d.v_bat>d.v_banco)bad(["v_bat","v_banco"],"El voltaje de la batería no puede superar el del banco.");
if(m!=="G"&&d.hsp_min>d.hsp)bad(["hsp_min","hsp"],"El peor mes no puede superar el promedio.");
if(d.fases!==1&&d.fases!==3)bad("fases","Las fases deben ser 1 o 3.");
ENTEROS.forEach(k=>{const c=C.find(x=>x[0]===k);if(c[6].includes(m)&&!Number.isInteger(d[k]))bad(k,`${c[1]}: debe ser un número entero.`)});
return{E,B}}
function calc(d_in,m){const d=Object.assign(valores(),d_in),{E,B}=validar(d,m);if(E.length)return{E,A:[],S:[],B,K:[]};
const A=[],S=[],off=m!=="G",tipo=d.tipo_bat,etaBat=tipo===1?.95:.8,cRate=tipo===1?1:.2;
const eDia=d.consumo/30*d.cobertura/100,fr={G:0,O:1,H:d.frac_bat/100}[m],eReq=eDia*((1-fr)+fr/etaBat);
const prE=d.pr*(1-d.perd_orient/100)*(1-d.perd_sombra/100),hspDis=m==="O"?d.hsp_min:d.hsp; // off-grid: se dimensiona con el peor mes
const pk=eReq/(hspDis*prE);let n=Math.max(1,Math.ceil(+(pk*1000/d.p_panel).toFixed(6))),nMax=0;
if(d.area_disp>0){nMax=Math.floor(d.area_disp/d.area_panel);if(nMax<1)return{E:["El área disponible no alcanza para un panel."],A,S,B:["area_disp"],K:[]};if(n>nMax){A.push(`El área solo admite ${nMax} paneles y se necesitan ${n}: la cobertura será menor.`);n=nMax}}const nObj=n;
const st=disenoStrings(d,n,nMax);E.push(...st.E);B.push(...st.B);A.push(...st.A);const{se,pa,nr,pr,pm}=st;
const iRev=(pm-1)*st.iscC,fm=d.fusible_max,i156=1.56*st.iscC;let fz;
if(fm>0){if(iRev>fm){const fu=FUS.find(x=>x>=i156-1e-9);if(fu&&fu<=fm)fz=`${fu} A por string (requerido: corriente inversa ${f(iRev)} A > fusible máximo del panel ${fm} A)`;else{fz="ERROR (ver mensaje)";E.push(`Se requiere fusible por string (corriente inversa ${f(iRev)} A > ${fm} A) pero no hay valor estándar entre 1.56·Isc (${f(i156)} A) y el fusible máximo del panel (${fm} A). Reduce los strings en paralelo.`);B.push("fusible_max","isc")}}else fz=`No requerido: corriente inversa máxima ${f(iRev)} A ≤ fusible máximo del panel (${fm} A)`}
else{fz=`PENDIENTE: fusible máximo en serie del panel sin dato${pm>=3?" (con 3 o más strings en paralelo normalmente se requiere protección)":""}`;A.push("INFORMACIÓN: fusible máximo en serie del panel sin dato: protección de string pendiente de documentación.")}
if(nMax&&nr<nObj)A.push(`Por el área y los límites eléctricos se instalan ${nr} paneles (el objetivo era ${nObj}): la cobertura será menor.`);
S.push(["Generador fotovoltaico",[["Consumo diario objetivo",f(eDia,2)+" kWh"],["Potencia FV necesaria",f(pk,2)+" kWp"+(m==="O"?" (con el peor mes)":"")],["Paneles",`${nr} de ${d.p_panel} Wp (${se} en serie × ${pa} en paralelo)`],["Potencia instalada",f(pr,2)+" kWp"],["Área aproximada",f(nr*d.area_panel,0)+" m²"],["Rendimiento efectivo (PR × pérdidas)",f(prE,3)]]]);
S.push(["Strings y protección DC",[["Temperatura de célula de diseño",f(st.tc)+" °C"+(d.noct>0?" (modelo NOCT)":" (estimada)")],[`Voc por panel a ${d.tmin} °C`,f(st.vocF)+" V"],["Voc del string en frío",`${f(se*st.vocF,0)} V (límite ${d.v_max_inv} V)`],["Vmp por panel en calor",f(st.vmpC)+" V"],["Serie permitida",st.maxS>=1?`${st.minS} a ${st.maxS} paneles`:"ninguna"],...st.tabla.map(([i,k,im,is])=>[`MPPT ${i}`,`${k} string${k>1?"s":""}: Imp ${f(im,2)} A · Isc ${f(is)} A (límite ${d.i_max_inv} A)`]),["Fusible de string",fz]]]);
const pAcR=m==="G"?pr/1.2:d.p_pico*1.25/1000,pAc=d.p_inv_sel>0?d.p_inv_sel:pAcR,ratio=pr/pAc,kV=d.fases===3?Math.sqrt(3)*d.v_ac:d.v_ac,iAc=pAc*1000/kV;
if(ratio>1.5)A.push(`Relación DC/AC ${f(ratio,2)} muy alta: habrá recorte de potencia (recomendado 1.1 a 1.4).`);else if(ratio<1&&m==="G")A.push(`Relación DC/AC ${f(ratio,2)} baja: inversor sobredimensionado.`);
if(off&&pAc*1000<d.p_pico)A.push("El inversor elegido no cubre la carga simultánea máxima.");
S.push(["Inversor",[["Potencia AC usada",f(pAc,2)+" kW"+(d.p_inv_sel>0?" (elegido)":"")],["Potencia AC recomendada",f(pAcR,2)+" kW"],["Relación DC/AC",f(ratio,2)],[`Corriente AC nominal (${d.fases===3?"trifásico ":""}${d.v_ac} V)`,f(iAc)+" A"],["Breaker AC (×1.25)",brk(1.25*iAc)]]]);
let nb=0,iReg=0,iB=0,bat=null;
if(off){const b=banco(d,eDia,fr,pAc,pr,cRate);E.push(...b.E);B.push(...b.B);A.push(...b.A);
 if(!b.E.length){bat=b;nb=b.n;iB=b.iD;iReg=pr*1000/d.v_banco*1.25;
 const rg=regulador(d,{pr,pa,se,iscC:st.iscC,vocF:st.vocF});E.push(...rg.E);B.push(...rg.B);A.push(...rg.A);S.push(["Baterías y regulador",[["Tipo / eficiencia",(tipo===1?"Litio":"Plomo-ácido")+" / "+f(etaBat*100,0)+"%"],["DoD aplicado",f(b.dod*100,0)+" %"],["Energía nominal / utilizable",`${f(b.eNom,2)} / ${f(b.eUtil,2)} kWh`],["Tensión efectiva del banco",f(b.vReal,0)+" V"],["Capacidad requerida",`${f(b.ah,0)} Ah a ${d.v_banco} V`],["Baterías",`${nb} (${b.bs} en serie × ${b.bp} en paralelo)`],["Corriente de descarga",f(b.iD,0)+" A"],...rg.filas]])}}
if(E.length)return{E,A,S:[],B,K:[],bloqueado:true,checks:indicadores(E,A,m)};
const D=(L,I,dv,k,Id,mn)=>{const r=conductor(L,I,dv,k,Id,d.derate);if(r.ok&&mn)r.c=Math.max(r.c,mn);if(!r.ok)A.push("ADVERTENCIA: tramo fuera del catálogo de conductores: requiere selección técnica.");return r};
const vdc=d.caida_dc/100*se*d.vmp,cb=[];
cb.push(filaCable(d.l_comb>0?"1. Panel → caja combinadora (DC)":"Panel → inversor (DC string)",D(d.l_dc,d.imp,vdc,2,1.56*st.iscC,4)));
if(d.l_comb>0&&pa>1)cb.push(filaCable("2. Caja combinadora → inversor (DC)",D(d.l_comb,pm*d.imp,vdc,2,1.56*pm*st.iscC,4)));
cb.push(filaCable("Salida AC inversor → tablero",D(d.l_ac,iAc,d.caida_ac/100*d.v_ac,d.fases===3?Math.sqrt(3):2,Math.max(1.25*iAc,BRK.find(x=>x>=1.25*iAc-1e-9)||0)))) // el cable soporta al menos la corriente del breaker;
if(off)cb.push(filaCable("Batería → inversor (DC)",D(d.l_bat,iB,d.caida_bat/100*d.v_banco,2,1.25*iB)));
cb.push(["Criterio","Caída por tramo (la total es la suma); ampacidad a 90 °C con el factor de corrección ingresado. En la salida AC, la capacidad corregida del cable es igual o mayor que el breaker. Verifica terminales a 75 °C y NTC 2050."]);S.push(["Cables (cobre)",cb]);
S.push(["Protecciones (recomendaciones sujetas a validación normativa y técnica)",[["Interruptor/seccionador DC por MPPT",`${brk(1.25*st.iM).replace(/^(\d)/,"≥ $1")} DC y tensión asignada ≥ ${f(se*st.vocF,0)} V DC`],["Breaker AC",`${brk(1.25*iAc)}; poder de corte: PENDIENTE (corriente de cortocircuito de la red)`],...(off?[["Protección DC de batería",`${brk(1.25*iB)}; poder de corte: PENDIENTE (Icc de la batería según ficha)`]]:[]),["DPS (SPD) DC y AC","Recomendados; tensión de operación continua DC ≥ Voc en frío del string"],["Seccionamiento","Seccionador DC y AC accesible: verificar el requisito aplicable"],["Puesta a tierra","PENDIENTE de diseño y revisión por profesional competente"],["Coordinación de protecciones","PENDIENTE de estudio por profesional competente"]]]);
const gd=pr*d.hsp*prE,gm=gd*30,ga=gd*365;
S.push(["Producción (promedio anual)",[["Generación diaria",f(gd)+" kWh"],["Generación mensual",`${f(gm,0)} kWh (${f(100*gm/d.consumo,0)}% del consumo)`],["Generación anual",f(ga,0)+" kWh"]]]);
const consDia=d.consumo/30,gdMin=m==="G"?gd:pr*d.hsp_min*prE;let bal=null,balO=null,desp=0,exc=0;
if(m==="G"){bal=balanceRed(d,gd,consDia);desp=bal.auto*365;exc=bal.exc*365;
 S.push(["Balance energético (estimado)",[["Generación",`${f(gd)} kWh/día · ${f(gd*30,0)} kWh/mes`],[`Autoconsumida (supuesto ${d.pct_auto} %)`,f(bal.auto*30,0)+" kWh/mes"],["Excedentes",f(bal.exc*30,0)+" kWh/mes"],["Importada de la red",f(bal.imp*30,0)+" kWh/mes"],["Cobertura solar del consumo",f(bal.cob*100,0)+" %"]]]);
 A.push(`INFORMACIÓN: autoconsumo instantáneo supuesto de ${d.pct_auto} % de la generación (escenario simplificado, sin perfil horario).`);
 if(!(d.tarifa_exc>0))A.push("INFORMACIÓN: sin compensación de excedentes: no se valoran económicamente (escenario simplificado).")}
if(m==="H"){const tope=bat?bat.eUtil*ETA_INV:0;bal=balanceHib(consDia,gd,fr,etaBat,tope);const w=balanceHib(consDia,gdMin,fr,etaBat,tope);
 if(fr*consDia>tope+1e-9)A.push(`INFORMACIÓN: el banco entrega como máximo ${f(tope,2)} kWh al día, menos que los ${f(fr*consDia,2)} kWh previstos por baterías (${d.frac_bat} % del consumo): el resto lo cubre la red.`);bal.w=w;desp=(bal.fv+bal.bat)*consDia*365;exc=bal.exc*365;const horas=bat?bat.eUtil/(d.p_pico/1000):0;
 S.push(["Balance híbrido (promedio / peor mes)",[["Cubierto por paneles (directo)",`${f(bal.fv*100,0)} % / ${f(w.fv*100,0)} %`],["Cubierto por baterías (carga FV)",`${f(bal.bat*100,0)} % / ${f(w.bat*100,0)} %`],["Suministrado por la red",`${f(bal.red*100,0)} % / ${f(w.red*100,0)} %`],["Excedente FV",`${f(bal.exc,1)} / ${f(w.exc,1)} kWh/día`],["Energía respaldada por baterías",f(fr*100,0)+" % del consumo"],["Potencia de respaldo (inversor)",f(pAc,2)+" kW"],["Autonomía a carga pico",bat?f(horas,1)+" h":"—"],["Estrategia (modelo simplificado)","Cargas directas con FV → baterías con el resto → excedente a la red; la red cubre el faltante"]]]);
 A.push("INFORMACIÓN: balance híbrido simplificado por día, sin perfil horario de carga ni de generación.")}
if(m==="O"){balO=balanceOff(eDia,gdMin,etaBat,d.autonomia);desp=eDia*365;
 S.push(["Balance off-grid (peor mes)",[["Generación diaria en el peor mes",f(gdMin)+" kWh"],["Energía requerida (consumo ÷ eficiencia de batería)",f(balO.req)+" kWh"],["Excedente diario",f(balO.exc)+" kWh"],["Días para recargar tras usar la autonomía",isFinite(balO.dias)?f(balO.dias,1)+" días":"no se recupera"]]]);
 if(balO.exc<-1e-9){E.push(`El campo FV no cubre el consumo en el peor mes (genera ${f(gdMin)} kWh/día y se requieren ${f(balO.req)} kWh/día).`);B.push("area_disp","hsp_min","p_panel")}
 else if(!isFinite(balO.dias)){E.push("El banco no se recupera: no hay excedente FV en el peor mes.");B.push("hsp_min","autonomia")}
 else if(balO.dias>DIAS_RECARGA_REF)A.push(`ADVERTENCIA: recarga lenta: ${f(balO.dias,1)} días para recuperar la autonomía (referencia de diseño: ${DIAS_RECARGA_REF} días, no normativa).`)}
if(E.length)return{E,A,S:[],B,K:[],bloqueado:true,checks:indicadores(E,A,m)};
const cP=nr*d.c_panel,cI=pAc*d.c_inv_kw,cBt=off?nb*d.c_bat:0,cR=off?nx(iReg,REG)*d.c_reg:0,eq=cP+cI+cBt+cR,bos=eq*d.bos_pct/100,tot=eq+bos;
S.push(["Inversión",[["Paneles",money(cP)],["Inversor",money(cI)],...(off?[["Baterías",money(cBt)],["Regulador",money(cR)]]:[]),["Estructura, cableado y mano de obra",money(bos)],["INVERSIÓN TOTAL ESTIMADA",money(tot),1]]]);
const repBat=off?nb*d.c_bat:0,ec=economia(d,{tot,desp,exc,repBat,mode:m});
S.push(["Análisis económico",[["Energía autoconsumida / desplazada",f(desp,0)+" kWh/año"],["Excedentes",f(exc,0)+" kWh/año"+(m==="O"?"":d.tarifa_exc>0?" (valorados a "+money(d.tarifa_exc)+"/kWh)":" (sin valorar)")],["Ahorro año 1",money(ec.ahorro1)],["Operación y mantenimiento",money(ec.om)+"/año"],...(repBat>0?[["Reposición de baterías",`${money(repBat)} cada ${d.vida_bat} años`]]:[]),["Recuperación de la inversión",m==="O"?"No aplica (sin ahorro en factura)":ec.pb!==null?f(ec.pb)+" años":"más de 25 años"],[`VAN a 25 años (tasa ${d.tasa_desc} %, supuesto)`,money(ec.van)],["TIR",ec.tir===null?"No definida":f(ec.tir*100)+" %"],["Costo nivelado de la energía (LCOE)",money(ec.lcoe)+"/kWh"],["Flujo neto acumulado a 25 años",money(ec.acum)]]]);
if(m!=="O")S.push(["Ambiente",[["CO2 evitado (solo energía autoconsumida)",f(desp*d.co2/1000)+" t/año"],["Factor de emisión usado",`${d.co2} kgCO2/kWh — valor ingresado; fuente PENDIENTE de verificación`]]]);
if(m==="O")A.push("Sistema aislado: no hay ahorro en factura; el valor depende de la alternativa (planta, extensión de red). Se muestra el costo nivelado de la energía.");
return{E,A,S,B,K:[[nr,"paneles"],[f(pr,2)+" kWp","potencia instalada"],[f(pAc,2)+" kW","inversor AC"],[money(tot),"inversión estimada"]],datos:{n:nr,se,pa,pr,pAc,nb,vocF:st.vocF,vmpC:st.vmpC,tc:st.tc,vocString:se*st.vocF,tabla:st.tabla,eNom:bat?bat.eNom:0,vBanco:bat?bat.vReal:0,gd,gdMin,bal,ec,desp,exc,diasRecarga:balO?balO.dias:null,version:MOTOR_VERSION},checks:indicadores(E,A,m)}}
if(typeof module!=="undefined")module.exports={calc,C,valores};

// Indicadores de compatibilidad para la interfaz y el informe: ok | w advertencia | e error | p pendiente | i estimado
function indicadores(E,A,m){const has=(L,re)=>L.some(x=>re.test(x)),off=m!=="G",c=[];
 c.push(["Tensión de strings",has(E,/incompatibles en tensión|Voc del string/)?"e":"ok"]);
 c.push(["Corriente por MPPT",has(E,/Isc|MPPT \d+: Isc|Se necesitan \d+ strings/)?"e":has(A,/ADVERTENCIA: MPPT/)?"w":has(A,/corriente operativa por MPPT sin dato/)?"p":"ok"]);
 c.push(["Potencia FV del inversor",has(E,/máxima admitida/)?"e":has(A,/potencia FV máxima del inversor sin dato/)?"p":"ok"]);
 if(off){c.push(["Banco de baterías",has(E,/múltiplo|corriente de (descarga|carga)|no cubre el consumo|no se recupera/)?"e":has(A,/ADVERTENCIA/)&&has(A,/límite estimado|DoD alto|recarga lenta/)?"w":has(A,/DoD sin dato/)?"i":"ok"]);
  c.push(["Regulador",has(E,/regulador|Isc por regulador/)?"e":has(A,/sin datos de regulador/)?"p":"ok"])}
 c.push(["Conductores",has(A,/fuera del catálogo/)?"w":"ok"]);
 c.push(["Protecciones","p"]);
 c.push(["Supuestos",has(A,/^INFORMACIÓN/)?"i":"ok"]);
 return c}
