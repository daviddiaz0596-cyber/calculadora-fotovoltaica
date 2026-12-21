// Análisis económico a 25 años (Fase D): autoconsumo, excedentes, O&M, reposición de baterías, VAN, TIR y LCOE.
function economia(d,x){const N=25,deg=d.degrad/100,esc=d.escal/100,r=d.tasa_desc/100,om=x.tot*d.om_pct/100,flujo=[];
 let acum=0,pb=null,van=-x.tot,pvC=x.tot,pvE=0,ahorro1=0;
 for(let y=1;y<=N;y++){const k=Math.pow(1-deg,y-1),g=Math.pow(1+esc,y-1),df=Math.pow(1+r,-y);
  const ah=x.mode==="O"?0:x.desp*k*d.tarifa*g+x.exc*k*d.tarifa_exc*g,rep=(x.repBat>0&&y%d.vida_bat===0&&y<N)?x.repBat:0,fl=ah-om-rep;
  if(y===1)ahorro1=ah;flujo.push(fl);if(pb===null&&x.tot>0&&x.mode!=="O"&&acum+fl>=x.tot)pb=y-1+(x.tot-acum)/fl;
  acum+=fl;van+=fl*df;pvC+=(om+rep)*df;pvE+=(x.desp+x.exc)*k*df}
 const npv=q=>flujo.reduce((s,fl,i)=>s+fl/Math.pow(1+q,i+1),-x.tot);let lo=-0.9,hi=1,tir=null;
 if(x.mode!=="O"&&npv(lo)*npv(hi)<0){for(let i=0;i<80;i++){const mid=(lo+hi)/2;npv(lo)*npv(mid)<=0?hi=mid:lo=mid}tir=(lo+hi)/2}
 return{ahorro1,om,pb,van,tir,lcoe:pvE>0?pvC/pvE:0,acum:acum-x.tot,flujo}}
