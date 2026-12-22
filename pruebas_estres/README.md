# Pruebas de estrés

Todo se ejecuta en local. Ninguna de estas pruebas llama al Supabase real ni a la página publicada.

| Prueba | Qué fuerza | Cómo se ejecuta |
|---|---|---|
| `estres_motor.js` | 60 000 cálculos con datos al azar, al límite y verosímiles; 16 reglas | `node pruebas_estres/estres_motor.js [casos] [semilla]` |
| `estres_interfaz.js` | Clics repetidos, datos dañados, red lenta o caída, 1500 proyectos (nube simulada) | `NODE_PATH=<carpeta>/node_modules node pruebas_estres/estres_interfaz.js` (requiere `jsdom`) |
| `estres_base_datos.py` | Peticiones simultáneas, 300 empresas, 60 000 proyectos, 40 usuarios a la vez | `python3 pruebas_estres/estres_base_datos.py <base>` (requiere PostgreSQL local y `psycopg2`) |

Preparar la base local (nueva en cada ejecución):

```bash
createdb estres
psql -d estres -f supabase/pruebas/stubs_supabase.sql -f supabase/schema.sql
```

Cada línea `FALLA` es una mejora pendiente e incluye un ejemplo; el programa termina con código 1 mientras quede alguna.
Por eso todavía no forman parte de `ejecutar_todas_las_pruebas.sh`. Al 22/12/2026 hay fallos conocidos: motor 9 de 16, interfaz 15 de 17, base de datos 7 de 8.
M09 es un criterio que debe confirmar el profesional competente, no un error demostrado.
