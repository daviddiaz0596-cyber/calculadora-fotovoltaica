-- Migración v2 → v3 (idempotente: se puede repetir). Ejecutar completa en el SQL Editor de un proyecto con el esquema v2.
-- No borra datos. Corrige: empresa sin administrador, límites superables con peticiones simultáneas, consultas lentas y borrado de cuentas.
begin;

-- Índices para buscar por usuario, por correo invitado, por autor y en la auditoría.
create index if not exists miembros_user_idx on public.miembros (user_id);
create index if not exists invitaciones_email_idx on public.invitaciones (email);
create index if not exists proyectos_creado_por_idx on public.proyectos (creado_por);
create index if not exists auditoria_org_fecha_idx on public.auditoria (org_id, fecha);

-- Al eliminar una cuenta, los proyectos de la empresa se conservan sin autor.
alter table public.proyectos drop constraint if exists proyectos_creado_por_fkey;
alter table public.proyectos add constraint proyectos_creado_por_fkey foreign key (creado_por) references auth.users on delete set null;

-- Empresas del usuario actual: se evalúa una vez por consulta, no una vez por fila.
create or replace function public.mis_empresas() returns uuid[]
language sql stable security definer set search_path = '' as
$$ select coalesce(array_agg(org_id), '{}'::uuid[]) from public.miembros where user_id = auth.uid() $$;
drop policy if exists org_ver on public.organizaciones;
create policy org_ver on public.organizaciones for select to authenticated using (id = any ((select public.mis_empresas())::uuid[]));
drop policy if exists mie_ver on public.miembros;
create policy mie_ver on public.miembros for select to authenticated using (org_id = any ((select public.mis_empresas())::uuid[]));
drop policy if exists pro_ver on public.proyectos;
create policy pro_ver on public.proyectos for select to authenticated using (org_id = any ((select public.mis_empresas())::uuid[]));

-- Crea la empresa (máx. 5 por usuario). El bloqueo por usuario evita superar el límite con peticiones simultáneas.
create or replace function public.crear_organizacion(p_nombre text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare nuevo uuid;
begin
  if auth.uid() is null then raise exception 'Debes iniciar sesión'; end if;
  perform pg_advisory_xact_lock(hashtextextended('empresas:' || auth.uid()::text, 0));
  if not exists (select 1 from auth.users where id = auth.uid() and email_confirmed_at is not null) then
    raise exception 'Confirma tu correo antes de crear una empresa'; end if;
  if (select count(*) from public.miembros where user_id = auth.uid() and rol = 'admin') >= 5 then
    raise exception 'Límite de empresas por usuario alcanzado'; end if;
  insert into public.organizaciones(nombre) values (trim(p_nombre)) returning id into nuevo;
  insert into public.miembros(org_id, user_id, rol) values (nuevo, auth.uid(), 'admin');
  return nuevo;
end $$;

-- Miembros: la empresa conserva al menos un admin. Se bloquea la empresa para que dos cambios a la vez se evalúen uno tras otro.
create or replace function public.proteger_miembros() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and (new.org_id <> old.org_id or new.user_id <> old.user_id) then
    raise exception 'No se pueden cambiar la empresa ni el usuario de una membresía'; end if;
  if old.rol = 'admin' and (tg_op = 'DELETE' or new.rol <> 'admin') then
    perform 1 from public.organizaciones where id = old.org_id for update;
    if found and not exists (select 1 from public.miembros where org_id = old.org_id and rol = 'admin' and user_id <> old.user_id) then
      raise exception 'La empresa debe conservar al menos un administrador'; end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;

-- Invitaciones: máximo 50 pendientes por empresa, también con peticiones simultáneas.
create or replace function public.proteger_invitacion() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.email := lower(trim(new.email));
  if new.email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Correo no válido'; end if;
  new.invitado_por := auth.uid();
  new.expira := now() + interval '14 days';
  if tg_op = 'INSERT' then
    perform pg_advisory_xact_lock(hashtextextended('invitaciones:' || new.org_id::text, 0));
    if (select count(*) from public.invitaciones where org_id = new.org_id and expira > now()) >= 50 then
      raise exception 'Demasiadas invitaciones pendientes'; end if;
  end if;
  return new;
end $$;

-- Proyectos: org_id y creado_por inmutables para los usuarios; solo el borrado de una cuenta (que ejecuta la base) deja el autor vacío.
create or replace function public.proteger_proyecto() returns trigger
language plpgsql set search_path = '' as $$
declare k text; v jsonb;
begin
  if tg_op = 'UPDATE' then
    if new.org_id <> old.org_id then raise exception 'No se puede mover un proyecto a otra empresa'; end if;
    if new.creado_por is null and current_user not in ('authenticated', 'anon') then return new; end if;
    new.creado_por := old.creado_por;
  else
    new.creado_por := coalesce(auth.uid(), new.creado_por);
  end if;
  new.actualizado := now();
  if jsonb_typeof(new.datos) <> 'object' or pg_column_size(new.datos) > 200000 then
    raise exception 'Datos del proyecto inválidos (objeto de hasta 200 KB)'; end if;
  for k, v in select key, value from jsonb_each(new.datos) loop
    if length(k) > 60 or jsonb_typeof(v) not in ('number','string','null')
       or (jsonb_typeof(v) = 'string' and length(v #>> '{}') > 1000) then
      raise exception 'Valor no permitido en "%"', k; end if;
  end loop;
  if jsonb_typeof(new.equipos) <> 'array' or jsonb_array_length(new.equipos) > 200 or pg_column_size(new.equipos) > 100000 then
    raise exception 'Lista de equipos inválida'; end if;
  return new;
end $$;

-- Miembros de una empresa con su correo (solo para sus administradores).
create or replace function public.listar_miembros(p_org uuid) returns table (user_id uuid, email text, rol text)
language sql stable security definer set search_path = '' as
$$ select m.user_id, u.email::text, m.rol from public.miembros m join auth.users u on u.id = m.user_id
   where m.org_id = p_org and public.mi_rol(p_org) = 'admin' order by u.email $$;

-- Elimina la cuenta del usuario actual y sus datos personales. Las empresas donde es el único miembro se eliminan con sus proyectos.
create or replace function public.eliminar_mi_cuenta() returns void
language plpgsql security definer set search_path = '' as $$
declare yo uuid := auth.uid(); v_email text; o record; pendientes text;
begin
  if yo is null then raise exception 'Debes iniciar sesión'; end if;
  select lower(email) into v_email from auth.users where id = yo;
  perform 1 from public.organizaciones where id in (select org_id from public.miembros where user_id = yo) order by id for update;
  select string_agg(org.nombre, ', ') into pendientes from public.miembros m join public.organizaciones org on org.id = m.org_id
    where m.user_id = yo and m.rol = 'admin'
      and exists (select 1 from public.miembros x where x.org_id = m.org_id and x.user_id <> yo)
      and not exists (select 1 from public.miembros x where x.org_id = m.org_id and x.user_id <> yo and x.rol = 'admin');
  if pendientes is not null then
    raise exception 'Antes de eliminar tu cuenta, nombra otro administrador en: %', pendientes; end if;
  for o in select m.org_id from public.miembros m where m.user_id = yo
      and not exists (select 1 from public.miembros x where x.org_id = m.org_id and x.user_id <> yo) loop
    delete from public.organizaciones where id = o.org_id;
    delete from public.auditoria where org_id = o.org_id;
  end loop;
  delete from public.invitaciones where email = v_email;
  delete from public.invitaciones where invitado_por = yo; -- sus invitaciones pendientes dejan de ser válidas
  delete from auth.users where id = yo;
  update public.auditoria set user_id = null where user_id = yo;
  update public.auditoria set detalle = detalle - 'user_id', fila_id = null where tabla = 'miembros' and detalle ->> 'user_id' = yo::text;
  update public.auditoria set detalle = detalle - 'email' where tabla = 'invitaciones' and detalle ->> 'email' = v_email;
end $$;

revoke all on function public.mis_empresas(), public.listar_miembros(uuid), public.eliminar_mi_cuenta() from public, anon;
grant execute on function public.mis_empresas(), public.listar_miembros(uuid), public.eliminar_mi_cuenta() to authenticated;
commit;
