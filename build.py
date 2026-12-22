"""Genera, a partir de plantilla.html y los .js: index.html (solo local), deploy/index.html (nube + PWA), deploy/sw.js y demo/demo_registro.html (nube simulada)."""
import hashlib, json, os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
leer = lambda f: open(f, encoding="utf-8").read()
def escribir(f, t): open(f, "w", encoding="utf-8", newline="\n").write(t)
def cambiar(t, a, b):
    assert t.count(a) == 1, f"se esperaba una vez: {a[:60]}"; return t.replace(a, b)
FUENTES = ("config.js", "data.js", "strings.js", "baterias.js", "protecciones.js", "arquitecturas.js", "economia.js", "engine.js", "cloud.js", "ui.js", "catalogo.js", "normativa.js", "cat_ui.js", "report.js", "tutorial.js")
VENDOR = ("vendor/nube-2.121.0.js", "vendor/jspdf-4.2.1.js")  # copias exactas de npm; la versión va en el nombre
SIN_NUBE = 'window.FV_CONFIG={url:"",key:""};'
head = leer("plantilla.html")
js = "".join(leer(f).replace('if(typeof module!=="undefined")module.exports={calc,C,valores};', "") + "\n" for f in FUENTES)
pagina = lambda h, *s: h + "".join(s) + "</body></html>"
codigo = lambda t: "<script>" + t + "</script>"
escribir("index.html", pagina(head, codigo(js)))

tema = '<meta name="theme-color" content="#0b2545">'
hd = cambiar(head, tema, tema + '<link rel="manifest" href="manifest.json"><link rel="icon" href="icons/icon-192.png"><link rel="apple-touch-icon" href="icons/icon-192.png">' + "".join(f'<script src="{v}"></script>' for v in VENDOR))
cfg = leer("config_deploy.js").strip().splitlines()[-1]
assert cfg.startswith("window.FV_CONFIG=") and "sb_secret" not in cfg and "service_role" not in cfg
dep = pagina(hd, codigo(cambiar(js, SIN_NUBE, cfg) + leer("sw_registro.js")))
escribir("deploy/index.html", dep)
plantilla_sw = cambiar(leer("sw.template.js"), "__VENDOR__", ",".join(f'"{v}"' for v in VENDOR))
huella = hashlib.sha1(dep.encode() + plantilla_sw.encode())
for v in VENDOR: huella.update(open("deploy/" + v, "rb").read())
escribir("deploy/sw.js", plantilla_sw.replace("__VERSION__", huella.hexdigest()[:10]))
m = json.loads(leer("deploy/manifest.json")); m.update({"id": "./", "start_url": "./", "scope": "./"}); escribir("deploy/manifest.json", json.dumps(m, ensure_ascii=False, indent=1))

banner = '<div style="background:#fff3cd;color:#5c4400;padding:8px 14px;text-align:center">Demostración: los datos se borran al cerrar la página.</div>\n'
hdemo = cambiar(cambiar(head, '<div id="portada"', banner + '<div id="portada"'), "Calculadora fotovoltaica</title>", "Demo · Registro de empresas</title>")
jdemo = cambiar(js, SIN_NUBE, 'window.FV_CONFIG={url:"demo",key:"demo"};\n' + leer("demo/nube_simulada.js"))
jdemo = cambiar(jdemo, "Te enviamos un correo para confirmar tu cuenta. Luego pulsa Entrar.", "Cuenta creada (en la demo no hace falta confirmar el correo). Ahora pulsa Entrar.")
escribir("demo/demo_registro.html", pagina(hdemo, codigo(jdemo)))
