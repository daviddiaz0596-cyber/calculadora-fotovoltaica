// Conductores, protecciones y regulador (Fase B2). Las protecciones son RECOMENDACIONES sujetas a validación normativa y técnica.
function conductor(L,I,dvV,k,Idis,derate){const s=k*L*I/(SIG*dvV),req=Idis/derate,a=AMP.find(r=>r[1]>=req-1e-9),c=SEC.find(x=>x>=s-1e-9);
 if(!a||!c)return{ok:false,s,req};return{ok:true,s,req,a:a[0],c:Math.max(a[0],c)}}
function filaCable(t,r){return r.ok?[t,`${r.c} mm² (caída ≥ ${f(r.s)} mm²; ampacidad ≥ ${f(r.req,0)} A → ${r.a} mm²)`]:[t,`FUERA DE CATÁLOGO: requiere ≥ ${f(r.s)} mm² por caída y ≥ ${f(r.req,0)} A; el catálogo llega a 240 mm² / 380 A. Solicita una selección técnica válida (conductores en paralelo o mayor tensión).`]}
function regulador(d,x){const E=[],B=[],A=[],vb=d.v_banco,iMin=x.pr*1000/vb*1.25,filas=[["Corriente mínima teórica (1.25·P/V)",f(iMin,0)+" A a "+vb+" V"]];
 if(!(d.reg_vmax>0)){A.push("INFORMACIÓN: sin datos de regulador externo: solo se calcula el mínimo teórico; no se validó tensión, corriente ni potencia.");return{E,B,A,filas,iMin,n:1}}
 const vs=x.se*x.vocF;
 if(vs>d.reg_vmax){E.push(`Voc del string en frío (${f(vs,0)} V) supera la tensión FV máxima absoluta del regulador (${f(d.reg_vmax,0)} V).`);B.push("reg_vmax","voc")}
 if(d.reg_vb_min>0&&(vb<d.reg_vb_min||vb>d.reg_vb_max)){E.push(`El banco (${vb} V) está fuera de las tensiones admitidas por el regulador (${d.reg_vb_min}–${d.reg_vb_max} V).`);B.push("reg_vb_min","v_banco")}
 const iC=x.pr*1000/vb,n=Math.max(1,Math.ceil(Math.max(d.reg_pmax>0?x.pr*1000/d.reg_pmax:0,d.reg_imax>0?iC/d.reg_imax:0)-1e-9));
 if(d.reg_isc>0&&x.iscC*Math.ceil(x.pa/n)>d.reg_isc){E.push(`Isc por regulador (${f(x.iscC*Math.ceil(x.pa/n))} A) supera su máximo (${f(d.reg_isc)} A).`);B.push("reg_isc")}
 filas.push(["Reguladores necesarios",`${n} (potencia ${f(x.pr*1000/n,0)} W y carga ${f(iC/n,0)} A por regulador)`],["Voc en frío / límite del regulador",`${f(vs,0)} V / ${f(d.reg_vmax,0)} V`]);
 return{E,B,A,filas,iMin,n}}
