# Calculadora fotovoltaica 2.1 (JavaScript)

Dimensiona sistemas on-grid, off-grid e híbridos (monofásico y trifásico). Estimación preliminar: debe validarla un profesional competente.

| Carpeta / archivo | Qué es |
|---|---|
| `engine.js` + `strings.js`, `baterias.js`, `protecciones.js`, `arquitecturas.js`, `economia.js` | Motor de cálculo (sin interfaz) |
| `data.js`, `catalogo.js`, `normativa.js` | Campos, catálogo de equipos con trazabilidad, registro de normativa |
| `ui.js`, `cat_ui.js`, `cloud.js`, `report.js`, `tutorial.js` | Interfaz, catálogo, cuentas y empresas, informe PDF, tutorial de bienvenida |
| `build.py` | Genera `index.html` (local), `deploy/index.html` (nube + PWA + PDF) y `demo/demo_registro.html` a partir de `plantilla.html` y los `.js` |
| `deploy/` | Lo que se sube al hosting HTTPS |
| `supabase/` | `schema.sql` (v3), `migracion_v1_a_v2.sql`, `migracion_v2_a_v3.sql`, `pruebas/` |
| `DOC_FORMULAS.md`, `CHANGELOG.md`, `SAAS.md`, `PLAYSTORE.md` | Documentación |

Pruebas: `bash ejecutar_todas_las_pruebas.sh` (una vez antes: `npm ci`). GitHub también las ejecuta y no publica si fallan.
Generar versiones: `python3 build.py`.
