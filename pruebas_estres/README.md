# Pruebas de estrés

Todo se ejecuta en local. Ninguna de estas pruebas llama al Supabase real ni a la página publicada.

| Prueba | Qué fuerza | Cómo se ejecuta |
|---|---|---|
| `estres_motor.js` | 60 000 cálculos con datos al azar, al límite y verosímiles; 16 reglas | `node pruebas_estres/estres_motor.js [casos] [semilla]` |
| `estres_interfaz.js` | Clics repetidos, datos dañados, red lenta o caída, 1500 proyectos (nube simulada) | `node pruebas_estres/estres_interfaz.js` (antes: `npm ci`) |
| `estres_base_datos.py` | Peticiones simultáneas, 300 empresas, 60 000 proyectos, 40 usuarios a la vez | `python3 pruebas_estres/estres_base_datos.py <base>` (requiere PostgreSQL local y `psycopg2`) |

Preparar la base local (nueva en cada ejecución):

```bash
createdb estres
psql -d estres -f supabase/pruebas/stubs_supabase.sql -f supabase/schema.sql
```

Cada línea `FALLA` incluye un ejemplo y hace que el programa termine con código 1. `REVISAR` (M09) es un criterio que debe confirmar el profesional competente y no detiene nada.
En la versión 2.1.0 no queda ningún fallo.
