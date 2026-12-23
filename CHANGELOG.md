# Versión 2.1.1 (motor de cálculo v2.1.1)

Corrige los errores encontrados en la prueba de estrés del 22/12/2026. **Antes de publicarla hay que ejecutar `supabase/migracion_v2_a_v3.sql`.**

- **Motor:** elige distribuciones de strings que cumplen la corriente por MPPT; nunca propone más paneles de los que caben; el híbrido no entrega más energía de la que guarda el banco; reposiciones de baterías con vida útil decimal; TIR mayor de 100 %; protecciones por encima de 600 A «fuera de catálogo»; los campos de opción exigen enteros.
- **Interfaz:** conserva lo escrito al cambiar de sistema; los proyectos antiguos no heredan datos; el resultado se marca como desactualizado y no se exporta; un equipo modificado a mano pierde el estado «Verificado»; guardar no pisa proyectos sin confirmar y detecta cambios de otra persona; no se guardan campos vacíos; respaldos y consumos validados; todos los proyectos de la empresa en la lista.
- **Cuenta:** uso sin internet con la sesión abierta, recuperar contraseña, eliminar cuenta, personas y roles.
- **Base de datos (v3):** último administrador y límites protegidos ante peticiones simultáneas, índices, permisos evaluados una vez por consulta, borrado de cuentas.
- **Publicación:** las librerías van con la app (`deploy/vendor/`), actualizadas; GitHub ejecuta las pruebas y no publica si alguna falla.
- **Conductores (motor 2.1.1):** el cable de la salida AC sube de calibre cuando el breaker supera su capacidad corregida. Criterio conservador elegido por el responsable; lo debe confirmar un profesional.

# Versión 2.0.0 (motor de cálculo v2.0.0)

Copia de seguridad de la 1.0: `../calculadora_js_v1_respaldo.zip`. Proyectos guardados con el formato anterior siguen abriéndose (los campos nuevos toman valores por defecto) y con los valores por defecto los tres sistemas dan el mismo dimensionamiento que en la 1.0.

## Fase B · Motor
- **Nuevos:** `strings.js` (temperaturas por NOCT, Voc/Vmp/Isc diferenciados, reparto por MPPT, límites de tensión/corriente/potencia), `baterias.js` (tensión efectiva, DoD de ficha o estimado, corrientes), `protecciones.js` (conductores por tramo, fusible por corriente inversa, regulador).
- **Cambio de comportamiento:** una incompatibilidad eléctrica crítica BLOQUEA el diseño (antes lo mostraba con un aviso).
- **Corregido:** banco con tensión distinta a la solicitada; "Infinity mm²"; fusible por número de strings; regulador solo por potencia/tensión; errores en cascada.
## Fase C · Catálogo
- `catalogo.js`, `cat_ui.js`: paneles, inversores, baterías y reguladores con trazabilidad (fuente, revisión, fecha, estado). Alta/edición/baja de equipos propios; los de fábrica se duplican. Nada se completa por suposición.
## Fase D · Arquitecturas y economía
- `arquitecturas.js`, `economia.js`: balance on-grid (autoconsumo/excedentes), híbrido (% paneles, baterías y red; peor mes; respaldo), off-grid (peor mes y recarga); VAN, TIR, LCOE, O&M, reposición de baterías.
## Fase E · Seguridad y PWA
- `supabase/schema.sql` (v2) y `migracion_v1_a_v2.sql`: org_id/creado_por inmutables, rol como único campo editable, último admin protegido, invitaciones solo con correo confirmado y vigencia, `search_path` vacío, JSON validado, `actualizado` en servidor, auditoría. Probado en PostgreSQL 16 (esquema nuevo y migración): `supabase/pruebas/`.
- `sw.template.js` → `deploy/sw.js` versionado; navegación con respaldo sin conexión; JS/CSS/imágenes nunca devuelven `index.html`; sin caché de sesión ni datos; aviso de nueva versión. Manifiesto con rutas relativas.
## Fase F · Interfaz e informe
- Módulos numerados, validación en tiempo real, ayudas, indicadores (correcto/advertencia/error/pendiente/estimado), banner de resultado preliminar, resumen del proyecto, normativa de referencia, informe PDF (`report.js`, solo en la versión alojada).
## Tutorial de bienvenida
- `tutorial.js`: recorrido guiado de 9 a 10 pasos (se omiten los que no aplican), con resaltado del elemento, teclado (flechas y Esc), foco contenido y lectura por lectores de pantalla. Se abre una vez por usuario y dispositivo al entrar a la calculadora (con cuentas, solo tras entrar a una empresa) y se reabre con «Ver tutorial». Pruebas: `pruebas_ui/test_tutorial.js`.
## Fase G · Verificación
- `bash ejecutar_todas_las_pruebas.sh` (motor, catálogo, arquitecturas y normativa: 37; PWA: 7; interfaz, informe y tutorial: 21) y `supabase/pruebas/test_rls.py` (25 comprobaciones).
## Pendiente (no resuelto)
- Fichas oficiales de Dyness y datos faltantes de Growatt; normativa colombiana sin numerales verificados (ver `normativa.js`); poder de corte, puesta a tierra y coordinación de protecciones; perfil horario de carga y de generación; rango de tensión a plena carga (Deye); factor de emisión de CO2 con fuente; equipos propios solo en el dispositivo (no en la nube); PDF probado con jsPDF en Node y el tutorial en un navegador simulado (no se revisó el aspecto visual del resaltado en un navegador real); nada probado contra un proyecto Supabase real.
