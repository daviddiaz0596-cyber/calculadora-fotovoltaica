// La interfaz muestra bloqueo, avisos y las secciones nuevas
const {JSDOM}=require("jsdom");const fs=require("fs");const assert=require("assert");
const html=fs.readFileSync(__dirname+"/../index.html","utf8");
const w=new JSDOM(html,{runScripts:"outside-only",pretendToBeVisual:true,url:"https://x.test/"}).window;w.Element.prototype.scrollIntoView=()=>{};w.scrollTo=()=>{};w.matchMedia=()=>({matches:false});
w.eval(html.match(/<script>([\s\S]*)<\/script>/)[1]);const $=id=>w.document.getElementById(id);
for(const m of ["G","O","H"]){$("modo").value=m;$("modo").onchange();$("calc").onclick();assert.ok($("res").innerHTML.includes("Protecciones")&&$("res").innerHTML.includes("Cables (cobre)"),m)}
$("modo").value="O";$("modo").onchange();$("c_v_bat").value="10";$("calc").onclick();
assert.ok($("res").querySelector(".ban.e")&&$("c_v_banco").classList.contains("bad"),"error visible y campo en rojo");
console.log("UI_B2_OK");
