#!/bin/bash
# Ejecuta todas las pruebas del proyecto. Requisitos: node, y para la interfaz: npm i jsdom jspdf@2.5.1 (NODE_PATH=<carpeta>/node_modules).
# Las pruebas de PostgreSQL (supabase/pruebas) se ejecutan aparte; ver SAAS.md.
cd "$(dirname "$0")"; fallos=0
python3 build.py || exit 1
echo "== Motor de cálculo y catálogo"; node tests.js | tail -1 || fallos=1
echo "== PWA / service worker"; node tests_pwa.js | grep -c "^OK" | sed 's/$/ pruebas OK/' ; node tests_pwa.js >/dev/null || fallos=1
for f in pruebas_ui/test_*.js; do echo "== $f"; node "$f" | tail -1 || fallos=1; done
[ $fallos = 0 ] && echo "TODO OK" || { echo "HAY FALLOS"; exit 1; }
