"""Prueba de estrés de la base de datos en un PostgreSQL LOCAL (nunca contra el Supabase real).
Preparación: base nueva con supabase/pruebas/stubs_supabase.sql y después supabase/schema.sql.
Uso: python3 pruebas_estres/estres_base_datos.py <base>   (conexión por PGHOST/PGPORT/PGUSER). Sale con código 1 si algo falla."""
import json, os, random, sys, threading, time
import psycopg2
if "supabase" in (os.environ.get("PGHOST", "") + sys.argv[1]).lower(): sys.exit("Solo se permite una base local.")
DB, mal = sys.argv[1], 0
def con(uid=None, auto=True):
    c = psycopg2.connect(dbname=DB); c.autocommit = True; k = c.cursor()
    if uid: k.execute("select set_config('request.jwt.claim.sub',%s,false)", (uid,)); k.execute("set role authenticated")
    c.autocommit = auto; return k
def val(k, q, a=()): k.execute(q, a); return k.fetchone()[0]
def T(nombre, fallo, nota=""):
    global mal; mal += bool(fallo); print(("FALLA " if fallo else "OK    ") + nombre + (f"\n      {fallo or nota}" if fallo or nota else ""), flush=True)
def paralelo(fs):
    b, r = threading.Barrier(len(fs)), [None] * len(fs)
    def h(i):
        try: b.wait(); r[i] = fs[i]()
        except Exception as e: r[i] = e
    ts = [threading.Thread(target=h, args=(i,)) for i in range(len(fs))]; [t.start() for t in ts]; [t.join() for t in ts]; return r
su = con()
usuario = lambda n: val(su, "insert into auth.users(email,email_confirmed_at) values (%s,now()) returning id::text", (f"{n}-{random.random()}@x.test",))
D = json.dumps({f"campo{i}": i * 1.5 for i in range(60)})

# D01-D03: varias peticiones a la vez sobre las reglas de negocio
u = usuario("limite"); ks = [con(u) for _ in range(20)]
paralelo([lambda k=k: k.execute("select public.crear_organizacion('Simultánea')") for k in ks]); n = val(su, "select count(*) from public.miembros where user_id=%s", (u,))
T("D01 El límite de 5 empresas por usuario resiste 20 peticiones simultáneas", n > 5 and f"se crearon {n} empresas")
sin = 0
for _ in range(15):
    a, b = usuario("a"), usuario("b"); org = val(con(a), "select public.crear_organizacion('Dos admins')"); su.execute("insert into public.miembros values (%s,%s,'admin')", (org, b)); ka, kb = con(a, False), con(b, False)
    def baja(k, quien): k.execute("update public.miembros set rol='lector' where org_id=%s and user_id=%s", (org, quien)); time.sleep(.02); k.connection.commit()
    paralelo([lambda: baja(ka, a), lambda: baja(kb, b)]); sin += val(su, "select count(*) from public.miembros where org_id=%s and rol='admin'", (org,)) == 0
T("D02 Una empresa nunca se queda sin administrador (dos admins se quitan el rol a la vez)", sin and f"{sin} de 15 empresas quedaron sin ningún administrador")
a = usuario("inv"); org = val(con(a), "select public.crear_organizacion('Invitaciones')"); ks = [con(a) for _ in range(20)]
paralelo([lambda k=k, i=i: [k.execute("insert into public.invitaciones(org_id,email,rol) values (%s,%s,'lector')", (org, f"i{i}-{j}@x.test")) for j in range(5)] for i, k in enumerate(ks)])
n = val(su, "select count(*) from public.invitaciones where org_id=%s", (org,)); T("D03 El límite de 50 invitaciones resiste peticiones simultáneas", n > 50 and f"quedaron {n} invitaciones pendientes")

# D04-D05: edición simultánea (como la hace la app: solo guarda si la versión abierta sigue vigente) y borrado de cuentas
p = val(con(a), "insert into public.proyectos(org_id,nombre,modo,datos) values (%s,'Compartido','G','{\"v\":0}') returning id::text", (org,)); b = usuario("col"); su.execute("insert into public.miembros values (%s,%s,'admin')", (org, b)); ka, kb = con(a), con(b)
va, vb = (val(k, "select actualizado::text from public.proyectos where id=%s", (p,)) for k in (ka, kb)); ed = lambda k, v, q: (k.execute("update public.proyectos set datos=%s where id=%s and actualizado=%s", (json.dumps({"v": q}), p, v)), k.rowcount)[1]
r = paralelo([lambda: ed(ka, va, "Ana"), lambda: ed(kb, vb, "Luis")]); T("D04 Dos personas editan el mismo proyecto: solo una guarda y la otra recibe el conflicto", sorted(r, key=str) != [0, 1] and f"filas guardadas: {r}")
G = "insert into public.proyectos(org_id,nombre,modo,datos) values (%s,'Compartido','G',%s) on conflict (org_id,nombre) do update set datos=excluded.datos"
def borrar(uid):
    try: con(uid).execute("select public.eliminar_mi_cuenta()"); return "" if val(su, "select count(*) from auth.users where id=%s", (uid,)) == 0 else "la cuenta sigue existiendo"
    except psycopg2.Error as e: return str(e).split("\n")[0]
c = usuario("solo"); val(con(c), "select public.crear_organizacion('Unipersonal')"); e1 = borrar(c)
con(b).execute("insert into public.proyectos(org_id,nombre,modo,datos) values (%s,'De b','G','{}')", (org,)); e2 = borrar(b)
T("D05 Se puede eliminar la cuenta de un usuario", (e1 or e2) and f"único miembro: {e1 or 'ok'} | autor de proyectos: {e2 or 'ok'}")
sin = 0
for _ in range(10):
    x, y = usuario("x"), usuario("y"); o = val(con(x), "select public.crear_organizacion('Salen los dos')"); su.execute("insert into public.miembros values (%s,%s,'admin')", (o, y)); paralelo([lambda: borrar(x), lambda: borrar(y)])
    sin += val(su, "select count(*) from public.organizaciones e where id=%s and not exists (select 1 from public.miembros where org_id=e.id)", (o,))
T("D09 Dos miembros eliminan su cuenta a la vez: no queda una empresa sin dueño", sin and f"{sin} de 10 empresas huérfanas")

# D06-D08: volumen (300 empresas, 60 000 proyectos) y 40 usuarios a la vez
su.execute("set session_replication_role=replica")
su.execute("create temp table e as select gen_random_uuid() o, gen_random_uuid() u, g from generate_series(1,300) g")
su.execute("insert into auth.users select u,'v'||g||'@x.test',now() from e"); su.execute("insert into public.organizaciones(id,nombre) select o,'Vol '||g from e"); su.execute("insert into public.miembros select o,u,'admin' from e")
su.execute("insert into public.proyectos(org_id,creado_por,nombre,modo,datos) select o,u,'P'||s,'G',%s::jsonb from e, generate_series(1,200) s", (D,)); su.execute("set session_replication_role=origin"); su.execute("analyze")
su.execute("select o::text,u::text from e limit 40"); us = su.fetchall(); lat, ajenos = [], [0]
def sesion(o, uid):
    k = con(uid)
    for i in range(25):
        t = time.perf_counter(); k.execute("select id,nombre,cliente,actualizado,org_id::text from public.proyectos where org_id=%s order by actualizado desc", (o,)); f = k.fetchall(); lat.append(time.perf_counter() - t)
        ajenos[0] += sum(x[4] != o for x in f) + (len(f) < 200); k.execute(G.replace("Compartido", f"N{i}"), (o, D))
er = [x for x in paralelo([lambda o=o, uid=uid: sesion(o, uid) for o, uid in us]) if x]; lat.sort()
T("D06 40 usuarios a la vez, 2000 operaciones: sin errores ni datos de otra empresa", (er or ajenos[0]) and f"errores {er[:1]} ajenos {ajenos[0]}", f"listar 200 proyectos: mediana {lat[len(lat)//2]*1e3:.0f} ms, p95 {lat[int(len(lat)*.95)]*1e3:.0f} ms")
k = con(us[0][1]); t = time.perf_counter(); n = val(k, "select count(*) from public.proyectos"); s = time.perf_counter() - t; t = time.perf_counter(); val(k, "select count(*) from public.proyectos where org_id=%s", (us[0][0],)); s2 = time.perf_counter() - t
T("D07 Consultar proyectos SIN filtrar por empresa no recorre toda la base", s > 20 * s2 and s > .1 and f"{s*1e3:.0f} ms frente a {s2*1e3:.1f} ms con filtro; solo ve los suyos ({n}), pero la base evalúa el permiso fila por fila en las 60 000")
k.execute("select tablename||'('||string_agg(split_part(indexdef,'USING ',2),'; ')||')' from pg_indexes where schemaname='public' group by tablename"); ix = " ".join(x[0] for x in k.fetchall())
T("D08 Hay índices para buscar por usuario y para la auditoría", ("btree (user_id" not in ix or "btree (org_id, fecha" not in ix) and "faltan miembros(user_id) y auditoria(org_id, fecha): esas búsquedas recorren la tabla completa")
print(f"\n{mal} comprobaciones fallidas de 9"); sys.exit(1 if mal else 0)
