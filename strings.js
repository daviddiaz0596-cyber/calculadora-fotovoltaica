// Diseño de strings (Fase B1). Fórmulas documentadas en DOC_FORMULAS.md.
function disenoStrings(d,n){const E=[],B=[],A=[];
const estT=!(d.noct>0),tc=estT?d.tmax+25:d.tmax+(d.noct-20)*1000/800; // Tc = Ta + (NOCT-20)·G/800, G = 1000 W/m²
if(estT)A.push("INFORMACIÓN: sin NOCT: temperatura de célula estimada como ambiente máxima + 25 °C.");
const kv=1+d.coef_voc/100*(d.tmin-25),vocF=d.voc*kv,cV=d.coef_vmp!==0?d.coef_vmp:null;
if(cV===null)A.push("INFORMACIÓN: sin coeficiente de Vmp: se aproxima con el de Voc en frío y el de Pmax en calor (valor estimado).");
const vmpF=d.vmp*(1+(cV??d.coef_voc)/100*(d.tmin-25)),vmpC=d.vmp*(1+(cV??d.coef_pmax)/100*(tc-25));
const iscC=d.coef_isc>0?d.isc*(1+d.coef_isc/100*(tc-25)):d.isc;
if(!(d.coef_isc>0))A.push("INFORMACIÓN: sin coeficiente de Isc: se usa la Isc de STC sin corregir.");
const maxS=Math.floor(Math.min(d.v_max_inv/vocF,d.v_max_mppt/vmpF)),minS=Math.ceil(+(d.v_min_mppt/vmpC).toFixed(6)),mp=Math.floor(d.n_mppt),slots=mp*Math.floor(d.strings_mppt);
let se=Math.max(1,maxS),pa=Math.ceil(n/se);
if(maxS<1||minS>maxS){E.push(`Panel e inversor incompatibles en tensión: serie permitida ${minS} a ${maxS} (Voc en frío ${f(vocF)} V, Vmp en calor ${f(vmpC)} V).`);B.push("voc","vmp","v_max_inv","v_max_mppt","v_min_mppt")}
else{let m=null;for(let s=maxS;s>=minS;s--){const P=Math.ceil(n/s);if(P<=slots&&(!m||s*P<m[0]*m[1]))m=[s,P]}
 if(m){se=m[0];pa=m[1]}else{se=maxS;pa=Math.ceil(n/maxS);E.push(`Se necesitan ${pa} strings de hasta ${maxS} paneles y el inversor solo admite ${slots} (${mp} MPPT × ${d.strings_mppt}). Elige un inversor con más entradas.`);B.push("n_mppt","strings_mppt")}}
const nr=se*pa,pr=nr*d.p_panel/1000,tabla=[];let pm=0;
for(let i=0;i<mp;i++){const k=Math.floor(pa/mp)+(i<pa%mp?1:0);if(!k)continue;pm=Math.max(pm,k);tabla.push([i+1,k,k*d.imp,k*iscC]);
 if(k*iscC>d.i_max_inv){E.push(`MPPT ${i+1}: Isc ${f(k*iscC)} A supera el máximo admisible (${f(d.i_max_inv)} A).`);B.push("isc","i_max_inv")}
 if(d.i_op_mppt>0&&k*d.imp>d.i_op_mppt)A.push(`ADVERTENCIA: MPPT ${i+1}: Imp ${f(k*d.imp,2)} A supera la corriente operativa del inversor (${f(d.i_op_mppt)} A). Revisa las condiciones de diseño del fabricante.`)}
if(!(d.i_op_mppt>0))A.push("INFORMACIÓN: corriente operativa por MPPT sin dato: no se pudo verificar.");
if(d.p_fv_max>0){if(pr*1000>d.p_fv_max){E.push(`La potencia FV (${f(pr*1000,0)} W) supera la máxima admitida por el inversor (${f(d.p_fv_max,0)} W).`);B.push("p_panel","p_fv_max")}}else A.push("INFORMACIÓN: potencia FV máxima del inversor sin dato: no se pudo verificar.");
return{E,B,A,se,pa,nr,pr,pm,tabla,vocF,vmpF,vmpC,tc,iscC,minS,maxS,iM:iscC*pm}}
