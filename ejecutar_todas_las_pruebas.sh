#!/bin/bash
# Ejecuta todas las pruebas que no necesitan base de datos. Preparación (una vez): npm ci
# Las de PostgreSQL (supabase/pruebas y pruebas_estres/estres_base_datos.py) se ejecutan aparte; ver SAAS.md.
cd "$(dirname "$0")" || exit 1
python3 build.py || { echo "HAY FALLOS: no se pudo generar la app"; exit 1; }
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT; fallos=0; i=0
pruebas=("node tests.js" "node tests_pwa.js" "node pruebas_estres/estres_motor.js 8000" "node pruebas_estres/estres_interfaz.js")
for f in pruebas_ui/test_*.js; do pruebas+=("node $f"); done
pids=(); for p in "${pruebas[@]}"; do $p >"$tmp/$i" 2>&1 & pids+=($!); i=$((i+1)); done
for i in "${!pruebas[@]}"; do
  if wait "${pids[$i]}"; then echo "OK    ${pruebas[$i]} — $(tail -1 "$tmp/$i")"; else fallos=$((fallos+1)); echo "FALLA ${pruebas[$i]}"; tail -25 "$tmp/$i"; fi
done
[ $fallos = 0 ] && echo "TODO OK" || { echo "HAY FALLOS: $fallos"; exit 1; }
