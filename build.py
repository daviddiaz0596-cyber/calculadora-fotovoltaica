# Genera index.html (solo local), deploy/index.html (nube + PWA) y ../demo_registro.html a partir de los .js
import re
h=open("index.html",encoding="utf-8").read(); head=h.split("<script>")[0]
demo=open("../demo_registro.html",encoding="utf-8").read()
banner=re.search(r'<div style="background:#fff3cd.*?</div>',demo,re.S).group(0)
fake=re.search(r'(const DB=.*?window\.supabase=\{createClient:\(\)=>FAKE\};\n)',demo,re.S).group(1)
if 'id="portada"' not in head:
    head=head.replace('<header class="top">','<div id="portada" class="portada" hidden></div>\n<div id="app"><header class="top">',1).replace("</main>","</main></div>",1)
    head=head.replace("</style>","[hidden]{display:none!important}.portada{min-height:100vh;display:grid;place-items:center;padding:16px;background:var(--navy);border-bottom:4px solid var(--sun)}.pt{width:100%;max-width:420px}.pt h1{color:#fff;text-align:center}.pt .sub{text-align:center;margin-bottom:16px}.f1{display:grid;gap:8px;margin:8px 0}</style>",1)
src=lambda f:open(f,encoding="utf-8").read().replace('if(typeof module!=="undefined")module.exports={calc,C,valores};',"")+"\n"
js=''.join(src(f) for f in ("config.js","data.js","strings.js","baterias.js","protecciones.js","arquitecturas.js","economia.js","engine.js","cloud.js","ui.js","catalogo.js","normativa.js","cat_ui.js","report.js","tutorial.js"))
open("index.html","w",encoding="utf-8").write(head+"<script>"+js+"</script></body></html>")
d=head.replace('<meta name="theme-color" content="#0b2545">','<meta name="theme-color" content="#0b2545"><link rel="manifest" href="manifest.json"><link rel="icon" href="icons/icon-192.png"><link rel="apple-touch-icon" href="icons/icon-192.png"><script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js"></script><script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"></script>',1)
import hashlib
reg=open("sw_registro.js",encoding="utf-8").read()
cfg=open("config_deploy.js",encoding="utf-8").read().strip().splitlines()[-1]
js_dep=js.replace('window.FV_CONFIG={url:"",key:""};',cfg,1)
assert cfg in js_dep
deploy_html=d+"<script>"+js_dep+reg+"</script></body></html>"
open("deploy/index.html","w",encoding="utf-8").write(deploy_html)
ver=hashlib.sha1(deploy_html.encode("utf-8")).hexdigest()[:10]
open("deploy/sw.js","w",encoding="utf-8").write(open("sw.template.js",encoding="utf-8").read().replace("__VERSION__",ver))
import json
m=json.load(open("deploy/manifest.json",encoding="utf-8")); m.update({"id":"./","start_url":"./","scope":"./"}); json.dump(m,open("deploy/manifest.json","w",encoding="utf-8"),ensure_ascii=False,indent=1)
dj=js.replace('window.FV_CONFIG={url:"",key:""};','window.FV_CONFIG={url:"demo",key:"demo"};'+fake,1).replace("Te enviamos un correo para confirmar tu cuenta. Luego pulsa Entrar.","Cuenta creada (en la demo no hace falta confirmar el correo). Ahora pulsa Entrar.")
dh=head.replace('<div id="portada"',banner+'\n<div id="portada"',1).replace("Calculadora fotovoltaica</title>","Demo · Registro de empresas</title>",1)
open("../demo_registro.html","w",encoding="utf-8").write(dh+"<script>"+dj+"</script></body></html>")
