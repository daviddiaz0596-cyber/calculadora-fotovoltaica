// Balance energético por arquitectura (Fase D). Modelo simplificado por día, SIN perfil horario: los supuestos se informan en el resultado.
const DIAS_RECARGA_REF=3; // criterio de referencia de diseño (no normativo) para avisar de recarga lenta
function balanceRed(d,gd,cons){const auto=Math.min(gd*d.pct_auto/100,cons);return{auto,exc:gd-auto,imp:cons-auto,cob:auto/cons}}
function balanceHib(cons,gd,fr,eta){const Ed=cons*(1-fr),Eb=cons*fr,Ein=Eb/eta,pd=Math.min(gd,Ed),pb=Math.min(gd-pd,Ein),bat=pb*eta;
 return{fv:pd/cons,bat:bat/cons,red:(Ed-pd+Eb-bat)/cons,exc:gd-pd-pb,pd,pb}}
function balanceOff(eDia,gdMin,eta,aut){const req=eDia/eta,exc=gdMin-req;return{req,exc,dias:exc>1e-9?eDia*aut/eta/exc:Infinity}}
