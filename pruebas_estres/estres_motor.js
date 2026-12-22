// Prueba de estrés del motor de cálculo. No usa red. Uso: node pruebas_estres/estres_motor.js [casos=20000] [semilla=1]
// Genera proyectos al azar y al límite y comprueba reglas que SIEMPRE deberían cumplirse. Sale con código 1 si alguna no se cumple.
const fs=require("fs"),path=require("path"),vm=require("vm"),raiz=path.join(__dirname,"..");
const M=vm.runInNewContext(["data.js","strings.js","baterias.js","protecciones.js","arquitecturas.js","economia.js","catalogo.js","normativa.js","engine.js"]
 .map(f=>fs.readFileSync(path.join(raiz,f),"utf8")).join("\n")+"\n;({calc,C,valores,banco,CATALOGO_BASE,catAplicar,AMP,BRK,ETA_INV})",{console});
const {calc,C,valores,CATALOGO_BASE,catAplicar,AMP,BRK,ETA_INV}=M,N=+(process.argv[2]||20000);
let sd=+(process.argv[3]||1)*7919%2147483647;const rnd=()=>(sd=sd*16807%2147483647)/2147483647,uno=l=>l[Math.floor(rnd()*l.length)];
const reglas={},regla=(id,ok,ej)=>{const r=reglas[id]=reglas[id]||{n:0,mal:0,ej:null};r.n++;if(!ok){r.mal++;if(!r.ej)r.ej=ej()}};
const dato=(r,s,k)=>{const S=r.S.find(x=>x[0].startsWith(s));const l=S&&S[1].find(x=>x[0].startsWith(k));return l?l[1]:null};
const num=t=>parseFloat(String(t).replace(/\./g,"").replace(",","."));
const ENT=["fases","n_mppt","strings_mppt","tipo_bat"],eq=c=>CATALOGO_BASE.filter(x=>x.categoria===c).map(x=>catAplicar(x).valores);
const P=eq("paneles"),I=eq("inversores"),B=eq("baterias");
// Proyecto verosímil: equipos del catálogo y datos de sitio y consumo dentro de lo habitual.
function realista(){const d=Object.assign(valores(),uno(P),uno(I),rnd()<.5?uno(B):{});d.consumo=Math.round(100+rnd()*3000);d.p_pico=Math.round(1000+rnd()*8000);
 d.hsp=+(3.5+rnd()*2.5).toFixed(2);d.hsp_min=+(d.hsp*(.7+rnd()*.3)).toFixed(2);d.tmin=Math.round(rnd()*20);d.tmax=Math.round(25+rnd()*15);d.strings_mppt=uno([1,2,3]);d.area_disp=rnd()<.4?Math.round(10+rnd()*120):0;
 d.autonomia=uno([.25,.5,1,2,3]);d.frac_bat=Math.round(rnd()*100);d.vida_bat=uno([5,7.5,8,10,12.5,15]);d.tarifa=Math.round(500+rnd()*900);d.fases=uno([1,3]);if(d.p_inv_sel>0&&rnd()<.5)d.p_inv_sel=0;return d}
// Proyecto extremo: cada campo puede caer justo en su mínimo, en su máximo o en cualquier punto del rango permitido.
function extremo(){const d=valores();C.forEach(([k,,v,mn,mx])=>{const u=rnd();if(u<.08)d[k]=mn;else if(u<.16)d[k]=mx;else if(u<.45)d[k]=Math.min(mx,Math.max(mn,v*(.3+rnd()*2)))});ENT.forEach(k=>d[k]=Math.round(d[k]));if(d.fases===2)d.fases=3;return d}
function comprobar(d,m,clase){let r;try{r=calc(d,m)}catch(e){regla("M01 El motor no se cae con datos válidos",false,()=>({m,error:e.message,d}));return}
 regla("M01 El motor no se cae con datos válidos",true);regla("M02 Un diseño bloqueado no muestra resultados",!r.E.length||(!r.S.length&&!r.K.length),()=>({m,E:r.E}));
 if(r.E.length)return r;const x=r.datos,ej=o=>()=>Object.assign({m,consumo:d.consumo},o),txt=JSON.stringify(r.S)+JSON.stringify(r.A);
 regla("M03 Sin NaN, Infinity ni undefined en el informe",!/NaN|Infinity|undefined/.test(txt),ej({trozo:(txt.match(/.{40}(NaN|Infinity|undefined).{20}/)||[])[0]}));
 regla("M04 Voc en frío ≤ límite del inversor",x.vocString<=d.v_max_inv+1e-6,ej({voc:x.vocString,lim:d.v_max_inv}));
 regla("M05 Balance on-grid e híbrido suma 100 %",m==="O"||(m==="G"?Math.abs(x.bal.auto+x.bal.imp-d.consumo/30)<1e-6*d.consumo:Math.abs(x.bal.fv+x.bal.bat+x.bal.red-1)<1e-9),ej({bal:x.bal}));
 if(d.area_disp>0)regla("M06 Los paneles propuestos caben en el área disponible",x.n*d.area_panel<=d.area_disp+1e-6,ej({area:d.area_disp,ocupa:+(x.n*d.area_panel).toFixed(1),paneles:x.n}));
 const br=dato(r,"Protecciones","Breaker AC"),bv=num(br);regla("M07 El breaker AC es un valor comercial o se declara fuera de catálogo",BRK.includes(bv)||/^FUERA/.test(br),ej({breaker:br,kW:x.pAc}));
 if(m!=="G"){const bb=dato(r,"Protecciones","Protección DC de batería");regla("M08 La protección de batería es un valor comercial o se declara fuera de catálogo",BRK.includes(num(bb))||/^FUERA/.test(bb),ej({proteccion:bb,kW:x.pAc}))}
 const cab=dato(r,"Cables","Salida AC");if(cab&&!/^FUERA/.test(cab)&&BRK.includes(bv)){const mm=num(cab),iz=(AMP.find(a=>a[0]===mm)||[])[1]*d.derate;regla("M09 Breaker AC ≤ capacidad corregida del cable (criterio a revisar por el profesional)",bv<=iz+1e-9,ej({breaker:bv,cable:mm+" mm²",capacidad:+iz.toFixed(1)}))}
 if(m==="H"&&d.frac_bat>0){const dod=d.dod>0?d.dod:(d.tipo_bat===1?.8:.5),util=x.eNom*dod*ETA_INV,entrega=x.bal.bat*d.consumo/30;regla("M10 Híbrido: las baterías no entregan al día más energía de la que guardan",entrega<=util+1e-6,ej({autonomia:d.autonomia,cobertura:d.cobertura,entrega_kWh:+entrega.toFixed(2),util_kWh:+util.toFixed(2)}))}
 if(m!=="G"&&d.c_bat>0){const base=x.ec.flujo,om=x.ec.om,rep=x.nb*d.c_bat;let veces=0;for(let y=0;y<25;y++){const k=Math.pow(1-d.degrad/100,y),g=Math.pow(1+d.escal/100,y),ah=m==="O"?0:(x.desp*d.tarifa+x.exc*d.tarifa_exc)*k*g;if(ah-om-base[y]>rep*.5)veces++}
  const esp=Math.ceil(25/d.vida_bat-1e-9)-1;if(d.vida_bat>=1&&clase==="realista")regla("M11 Se cobran todas las reposiciones de baterías en 25 años",veces===esp,ej({vida_bat:d.vida_bat,cobradas:veces,esperadas:esp}))}
 if(m!=="O"&&x.ec.ahorro1>0){const suma=x.ec.flujo.reduce((a,b)=>a+b,0),tot=suma-x.ec.acum;if(tot>0&&suma>tot)regla("M12 Hay TIR cuando el proyecto recupera la inversión",x.ec.tir!==null,ej({inversion:Math.round(tot),ahorro_anio1:Math.round(x.ec.ahorro1)}))}
 return r}
let t0=process.hrtime.bigint(),n=0;for(let i=0;i<N;i++){const cl=i%2?"realista":"extremo",d=i%2?realista():extremo();for(const m of ["G","O","H"]){comprobar(d,m,cl);n++}}
const seg=Number(process.hrtime.bigint()-t0)/1e9;
// Barrido con los datos de fábrica: ¿se bloquea un consumo cuando otra distribución de strings sí cumpliría todos los límites?
let bloq=0,tot=0;const lista=[];for(let c=100;c<=1500;c+=10){tot++;const d=Object.assign(valores(),{consumo:c}),r=calc(d,"G");if(!r.E.length)continue;let alt=null;
 const x=calc(Object.assign({},d,{i_max_inv:100}),"G").datos;if(x){const maxS=Math.floor(Math.min(d.v_max_inv/x.vocF,d.v_max_mppt/(d.vmp*(1+d.coef_voc/100*(d.tmin-25))))),minS=Math.ceil(d.v_min_mppt/x.vmpC),nec=Math.ceil(c/30/(d.hsp*d.pr*(1-d.perd_orient/100)*(1-d.perd_sombra/100))*1000/d.p_panel);
  for(let s=minS;s<=maxS&&!alt;s++)for(let p=1;p<=d.n_mppt*d.strings_mppt;p++)if(s*p>=nec&&Math.ceil(p/d.n_mppt)*d.isc<=d.i_max_inv){alt={consumo:c,necesarios:nec,elegido:`${x.se}×${x.pa}`,valido:`${s}×${p}`};break}}
 if(alt){bloq++;lista.push(alt)}}
reglas["M13 No se bloquea un diseño si otra distribución de strings cumple (datos de fábrica)"]={n:tot,mal:bloq,ej:lista[0]};
// Consistencia: con más consumo no puede haber menos potencia; con más autonomía, no menos baterías.
for(let i=0;i<3000;i++){const d=realista();d.area_disp=0;for(const[k,m,v]of [["consumo","G","pr"],["autonomia","O","nb"]]){const a=calc(d,m),b=calc(Object.assign({},d,{[k]:d[k]*1.5}),m);if(a.E.length||b.E.length)continue;regla(`M14 Más ${k} no reduce el sistema`,b.datos[v]>=a.datos[v]-1e-9,()=>({m,antes:a.datos[v],despues:b.datos[v],d}))}}
// Campos que solo admiten opciones enteras.
for(const[k,v]of [["tipo_bat",1.5],["n_mppt",1.5],["strings_mppt",1.5]])regla("M15 Se rechazan decimales donde solo valen enteros",calc({[k]:v},"O").E.length>0,()=>({campo:k,valor:v}));
let mal=0;console.log(`${n} cálculos en ${seg.toFixed(1)} s (${Math.round(n/seg)} por segundo, con comprobaciones)\n`);
for(const k of Object.keys(reglas).sort()){const r=reglas[k],rev=k.startsWith("M09");if(r.mal&&!rev)mal++;console.log(`${r.mal?(rev?"REVISAR":"FALLA"):"OK   "} ${k}: ${r.mal} de ${r.n}${r.mal?` (${(100*r.mal/r.n).toFixed(2)} %)\n      ejemplo: ${JSON.stringify(r.ej).slice(0,330)}`:""}`)}
console.log(`\n${mal} reglas incumplidas de ${Object.keys(reglas).length}`);process.exit(mal?1:0);
