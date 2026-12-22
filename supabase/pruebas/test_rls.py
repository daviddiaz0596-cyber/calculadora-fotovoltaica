"""Pruebas de las políticas RLS y funciones contra PostgreSQL real (con stubs de Supabase).
Uso: python3 test_rls.py <base_de_datos> — se ejecuta contra un esquema nuevo (v2) y contra v1+migración."""
import json, sys, psycopg2
db = sys.argv[1]
def conn(uid=None, role=None):
    c = psycopg2.connect(dbname=db); c.autocommit = True; cur = c.cursor()
    if role: cur.execute("set role " + role)
    if uid: cur.execute("select set_config('request.jwt.claim.sub',%s,false), set_config('request.jwt.claims',%s,false)", (uid, json.dumps({"sub": uid})))
    return cur
def val(cur, sql, a=()): cur.execute(sql, a); r = cur.fetchone(); return r[0] if r else None
def rows(cur, sql, a=()): cur.execute(sql, a); return cur.fetchall()
def falla(cur, sql, a=(), frag=""):
    try: cur.execute(sql, a)
    except psycopg2.Error as e:
        assert frag.lower() in str(e).lower(), f"mensaje inesperado: {e}"; return
    raise AssertionError("debía fallar: " + sql[:70])
def nfilas(cur, sql, a=()): cur.execute(sql, a); return cur.rowcount
OK = lambda t: print("OK", t)
su = conn()
ids = {}
for n, conf in (("ana", True), ("luis", True), ("eva", True), ("mal", False)):
    ids[n] = val(su, "insert into auth.users(email,email_confirmed_at) values (%s, %s) returning id::text", (n + "@x.co", "now()" if conf else None))
ana, luis, eva, mal = (conn(ids[n], "authenticated") for n in ("ana", "luis", "eva", "mal"))
anon = conn(role="anon")
D = json.dumps({"consumo": 300, "nota": "ok"})
org = val(ana, "select public.crear_organizacion('Solar SAS')"); org2 = val(eva, "select public.crear_organizacion('Otra SA')")
assert rows(ana, "select rol from public.miembros where org_id=%s", (org,)) == [("admin",)]; OK("crear empresa → admin")
falla(mal, "select public.crear_organizacion('Falsa')", frag="confirma tu correo"); OK("correo sin confirmar no crea empresas")
falla(anon, "select public.crear_organizacion('X')", frag="permission denied"); falla(anon, "select * from public.proyectos", frag="permission denied"); OK("anon sin acceso")
p1 = val(ana, "insert into public.proyectos(org_id,nombre,modo,datos) values (%s,'P1','G',%s::jsonb) returning id::text", (org, D))
assert val(luis, "select count(*) from public.proyectos") == 0 and val(eva, "select count(*) from public.proyectos") == 0; OK("aislamiento: otros no ven proyectos")
falla(luis, "insert into public.proyectos(org_id,nombre,modo,datos) values (%s,'X','G',%s::jsonb)", (org, D), "row-level security"); OK("no miembro no crea proyectos")
falla(luis, "insert into public.invitaciones(org_id,email,rol) values (%s,'luis@x.co','admin')", (org,), "row-level security"); OK("no admin no invita")
ana.execute("insert into public.invitaciones(org_id,email,rol) values (%s,' LUIS@x.co ','ingeniero')", (org,))
assert val(ana, "select email from public.invitaciones where org_id=%s", (org,)) == "luis@x.co"; OK("invitación normalizada")
assert val(luis, "select public.aceptar_invitaciones()") == 1 and val(luis, "select count(*) from public.proyectos") == 1; OK("invitado confirmado acepta y ve proyectos")
ana.execute("insert into public.invitaciones(org_id,email,rol) values (%s,'mal@x.co','admin')", (org,))
assert val(mal, "select public.aceptar_invitaciones()") == 0 and val(mal, "select count(*) from public.miembros") == 0; OK("correo SIN confirmar no acepta invitaciones")
su.execute("set session_replication_role = replica")  # el trigger fija siempre 14 días: se desactiva solo para fabricar una invitación vencida
su.execute("insert into public.invitaciones(org_id,email,rol,expira) values (%s,'eva@x.co','lector', now() - interval '1 day')", (org,))
su.execute("set session_replication_role = origin")
assert val(eva, "select public.aceptar_invitaciones()") == 0; OK("invitación vencida no se acepta")
luis.execute("update public.proyectos set cliente='C' where id=%s", (p1,)); assert val(luis, "select cliente from public.proyectos where id=%s", (p1,)) == "C"; OK("ingeniero edita")
falla(luis, "update public.proyectos set org_id=%s where id=%s", (org2, p1), "otra empresa"); OK("no se mueve a otra empresa (sin rol en destino)")
su.execute("insert into public.miembros(org_id,user_id,rol) values (%s,%s,'ingeniero')", (org2, ids["luis"]))
falla(luis, "update public.proyectos set org_id=%s where id=%s", (org2, p1), "otra empresa"); OK("tampoco con rol en ambas empresas (trigger)")
luis.execute("update public.proyectos set creado_por=%s where id=%s", (ids["luis"], p1)); assert val(su, "select creado_por::text from public.proyectos where id=%s", (p1,)) == ids["ana"]; OK("creado_por inmutable")
assert nfilas(luis, "delete from public.proyectos where id=%s", (p1,)) == 0; OK("ingeniero no borra proyectos ajenos")
falla(ana, "update public.miembros set user_id=%s where org_id=%s", (ids["eva"], org), "permission denied"); falla(ana, "update public.miembros set org_id=%s where org_id=%s", (org2, org), "permission denied"); OK("admin solo puede cambiar 'rol' (no user_id ni org_id)")
ana.execute("update public.miembros set rol='lector' where org_id=%s and user_id=%s", (org, ids["luis"]))
falla(luis, "insert into public.proyectos(org_id,nombre,modo,datos) values (%s,'L','G',%s::jsonb)", (org, D), "row-level security"); OK("lector no crea proyectos")
falla(ana, "update public.miembros set rol='lector' where org_id=%s and user_id=%s", (org, ids["ana"]), "al menos un administrador"); OK("no se puede degradar al último admin")
assert nfilas(ana, "delete from public.miembros where org_id=%s and user_id=%s", (org, ids["ana"])) == 0; OK("admin no se elimina a sí mismo (0 filas)")
ana.execute("update public.miembros set rol='admin' where org_id=%s and user_id=%s", (org, ids["luis"])); ana.execute("update public.miembros set rol='ingeniero' where org_id=%s and user_id=%s", (org, ids["ana"])); OK("con otro admin sí se puede degradar")
luis.execute("update public.miembros set rol='admin' where org_id=%s and user_id=%s", (org, ids["ana"]))  # luis (admin) restaura a ana
assert val(su, "select rol from public.miembros where org_id=%s and user_id=%s", (org, ids["ana"])) == "admin"
falla(ana, "insert into public.proyectos(org_id,nombre,modo,datos) values (%s,'J','G','[1]'::jsonb)", (org,), "inválidos"); falla(ana, "insert into public.proyectos(org_id,nombre,modo,datos) values (%s,'J','G',%s::jsonb)", (org, json.dumps({"a": {"b": 1}})), "no permitido")
falla(ana, "insert into public.proyectos(org_id,nombre,modo,datos) values (%s,'J','G',%s::jsonb)", (org, json.dumps({"a": "x" * 300000})), ""); OK("JSON: debe ser objeto plano y acotado")
ana.execute("insert into public.proyectos(org_id,nombre,modo,datos,actualizado) values (%s,'P2','G',%s::jsonb,'2000-01-01')", (org, D)); assert val(su, "select extract(year from actualizado) from public.proyectos where nombre='P2'") >= 2024; OK("'actualizado' lo fija el servidor")
assert val(ana, "select count(*) from public.auditoria") > 5 and val(luis, "select count(*) from public.auditoria") > 0 and val(eva, "select count(*) from public.auditoria where org_id=%s", (org,)) == 0; OK("auditoría visible para admins de su empresa")
su.execute("update public.miembros set rol='lector' where org_id=%s and user_id=%s", (org, ids["luis"]))
assert val(luis, "select count(*) from public.auditoria") == 0; falla(ana, "insert into public.auditoria(tabla,accion) values ('x','y')", frag="permission denied"); OK("no admin no ve auditoría y nadie la escribe")
assert val(su, "select count(*) from public.auditoria where tabla='miembros' and detalle->>'rol_anterior' is not null") >= 1; OK("auditoría registra cambios de rol")
for i in range(4): ana.execute("select public.crear_organizacion(%s)", (f"E{i}",))
falla(ana, "select public.crear_organizacion('E9')", frag="límite"); OK("máximo 5 empresas por usuario")
su.execute("delete from public.organizaciones where id=%s", (org2,)); OK("borrar una empresa en cascada no se bloquea por la regla del último admin")
# --- v3: miembros, administrador único y eliminación de cuenta
def persona(n): i = val(su, "insert into auth.users(email,email_confirmed_at) values (%s, now()) returning id::text", (n + "@v3.co",)); return i, conn(i, "authenticated")
(ir, rita), (ip, pepe), (iz, zoe) = persona("rita"), persona("pepe"), persona("zoe")
o3 = val(rita, "select public.crear_organizacion('Tres')"); solo = val(rita, "select public.crear_organizacion('Solo Rita')")
su.execute("insert into public.miembros values (%s,%s,'ingeniero')", (o3, ip))
assert len(rows(rita, "select * from public.listar_miembros(%s)", (o3,))) == 2 and not rows(zoe, "select * from public.listar_miembros(%s)", (o3,)) and not rows(pepe, "select * from public.listar_miembros(%s)", (o3,)); OK("solo un admin ve los correos de su empresa")
falla(anon, "select public.eliminar_mi_cuenta()", frag="permission denied"); OK("anon no puede eliminar cuentas")
pp = val(pepe, "insert into public.proyectos(org_id,nombre,modo,datos) values (%s,'De Pepe','G',%s::jsonb) returning id::text", (o3, D))
pepe.execute("update public.proyectos set creado_por=null where id=%s", (pp,)); assert val(su, "select creado_por::text from public.proyectos where id=%s", (pp,)) == ip; OK("un usuario no puede borrar el autor de un proyecto")
rita.execute("insert into public.proyectos(org_id,nombre,modo,datos) values (%s,'Privado','G',%s::jsonb)", (solo, D))
rita.execute("insert into public.invitaciones(org_id,email,rol) values (%s,'zoe@v3.co','lector')", (o3,))
falla(rita, "select public.eliminar_mi_cuenta()", frag="nombra otro administrador en: Tres"); assert val(su, "select count(*) from public.organizaciones where id=%s", (solo,)) == 1; OK("único admin con equipo: debe nombrar otro y no se borra nada a medias")
rita.execute("update public.miembros set rol='admin' where org_id=%s and user_id=%s", (o3, ip)); rita.execute("select public.eliminar_mi_cuenta()")
assert val(su, "select count(*) from auth.users where id=%s", (ir,)) == 0 and val(su, "select count(*) from public.organizaciones where id=%s", (solo,)) == 0 and val(su, "select count(*) from public.proyectos where nombre='Privado'") == 0 and val(su, "select count(*) from public.auditoria where org_id=%s", (solo,)) == 0; OK("eliminar cuenta: borra usuario, su empresa individual y sus proyectos")
assert val(su, "select count(*) from public.auditoria where user_id=%s or fila_id=%s or detalle->>'user_id'=%s", (ir, ir, ir)) == 0; OK("la auditoría no conserva la identidad de la cuenta eliminada")
rita2 = val(su, "select count(*) from public.miembros where org_id=%s", (o3,)); assert rita2 == 1
io, otro = persona("otro"); su.execute("insert into public.miembros values (%s,%s,'admin')", (o3, io)); pepe.execute("select public.eliminar_mi_cuenta()")
assert rows(su, "select creado_por, nombre from public.proyectos where id=%s", (pp,)) == [(None, "De Pepe")]; OK("los proyectos de la empresa se conservan sin autor")
print("TODAS LAS PRUEBAS RLS OK en", db)
