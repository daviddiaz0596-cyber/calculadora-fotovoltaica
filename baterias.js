// Banco de baterías (Fase B1). Tensión efectiva = baterías en serie × tensión de la batería.
function banco(d,eDia,fr,pAc,pr,cRate){const E=[],B=[],A=[],tipo=d.tipo_bat,dod=d.dod>0?d.dod:(tipo===1?.8:.5);
if(!(d.dod>0))A.push(`INFORMACIÓN: DoD sin dato de ficha: se usa ${dod} (estimado para ${tipo===1?"litio":"plomo-ácido"}).`);
const bs=Math.round(d.v_banco/d.v_bat);
if(Math.abs(bs*d.v_bat-d.v_banco)>1e-6){E.push(`La tensión del banco (${d.v_banco} V) no es múltiplo de la tensión de la batería (${d.v_bat} V): cambia una de las dos.`);B.push("v_banco","v_bat");return{E,B,A}}
const kwh=eDia*fr*d.autonomia/ETA_INV/dod,ah=kwh*1000/d.v_banco,bp=Math.max(1,Math.ceil(+(ah/d.ah_bat).toFixed(6))),n=bs*bp,eNom=n*d.v_bat*d.ah_bat/1000;
const iD=pAc*1000/(d.v_banco*ETA_INV),iC=pr*1000/d.v_banco,est=!(d.i_bat_max>0),lim=est?cRate*d.ah_bat:d.i_bat_max;
[["descarga",iD],["carga FV",iC]].forEach(([t,i])=>{if(i/bp>lim){(est?A:E).push(`${est?"ADVERTENCIA (límite estimado)":"ERROR"}: corriente de ${t} por rama (${f(i/bp,0)} A) supera ${f(lim,0)} A. Agrega baterías en paralelo o revisa la ficha.`);if(!est)B.push("i_bat_max","ah_bat")}});
if(tipo===2&&dod>0.6)A.push("ADVERTENCIA: DoD alto para plomo-ácido: acorta mucho la vida útil (suele usarse 0.5).");
return{E,B,A,n,bs,bp,ah,eNom,eUtil:eNom*dod,vReal:bs*d.v_bat,iD,dod}}
