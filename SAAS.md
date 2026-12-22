# Registro de empresas y usuarios (Supabase)

## Poner en marcha (≈20 min)
1. Crea un proyecto gratis en https://supabase.com.
2. **Authentication → Providers → Email**: activa **Confirm email** (obligatorio: las invitaciones se validan por correo).
3. **SQL Editor**: proyecto nuevo → ejecuta `supabase/schema.sql` (v3). Si ya tenías la v1 → ejecuta `supabase/migracion_v1_a_v2.sql` y después `supabase/migracion_v2_a_v3.sql`. Si ya tienes la v2 → ejecuta solo `supabase/migracion_v2_a_v3.sql` (se puede repetir; no vuelvas a ejecutar la de v1 después).
4. **Project Settings → API**: copia *Project URL* y la clave *anon public*. Pégalas en `config.js`
   (`window.FV_CONFIG={url:"...",key:"..."}`) y vuelve a generar `deploy/index.html` (o pégalas directo en su bloque de configuración).
5. **Authentication → URL Configuration**: pon la URL de tu sitio como *Site URL* y agrégala también en *Redirect URLs* (la usa «Olvidé mi contraseña»).
   Para enviar correos a clientes, configura un SMTP propio: el incluido solo envía a miembros del proyecto y muy pocos por hora.
6. Sube `deploy/` a tu hosting HTTPS. Sin configuración, la app sigue funcionando solo en local.

## Cómo funciona
- Una persona se registra, confirma su correo y **crea su empresa** (queda como `admin`) o **recibe una invitación**.
- Roles: `admin` (todo, invita y elimina), `ingeniero` (crea y edita proyectos; elimina los suyos), `lector` (solo ve).
- Los proyectos pertenecen a la empresa; el aislamiento entre empresas lo garantiza el RLS de la base de datos, no la app.
- La invitación se acepta sola cuando la persona entra con ese mismo correo.

## Pendiente (fase siguiente)
Cobro de planes. En la política de privacidad faltan el responsable y el correo de contacto.


## Seguridad v2 (probada en PostgreSQL 16)
Solo el rol es editable en una membresía; la empresa conserva siempre un admin; invitaciones con correo confirmado y 14 días de vigencia; proyectos con JSON validado, `org_id` y `creado_por` inmutables; auditoría visible solo para admins; máximo 5 empresas por usuario. Las pruebas están en `supabase/pruebas/` (necesitan PostgreSQL y psycopg2). Tampoco se ha probado contra un proyecto Supabase real.
