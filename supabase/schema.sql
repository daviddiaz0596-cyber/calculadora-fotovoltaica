-- Calculadora fotovoltaica · esquema multiempresa v2 (Supabase / PostgreSQL)
-- Requiere activar "Confirm email" en Authentication. Ejecutar completo en SQL Editor.

create table public.organizaciones (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (length(nombre) between 2 and 80),
  creada timestamptz not null default now()
);
create table public.miembros (
  org_id uuid not null references public.organizaciones on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  rol text not null check (rol in ('admin','ingeniero','lector')),
  primary key (org_id, user_id)
);
create table public.invitaciones (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizaciones on delete cascade,
  email text not null check (email = lower(email)),
  rol text not null check (rol in ('admin','ingeniero','lector')),
  invitado_por uuid,
  expira timestamptz not null default now() + interval '14 days',
  unique (org_id, email)
);
create table public.proyectos (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizaciones on delete cascade,
  creado_por uuid references auth.users default auth.uid(),
  nombre text not null check (length(nombre) between 1 and 120),
  cliente text,
  modo text not null check (modo in ('G','O','H')),
  datos jsonb not null,
  equipos jsonb not null default '[]'::jsonb,
  schema_version integer not null default 2,
  actualizado timestamptz not null default now(),
  unique (org_id, nombre)
);

create table if not exists public.auditoria (
  id bigint generated always as identity primary key,
  org_id uuid, user_id uuid, tabla text not null, accion text not null, fila_id text, detalle jsonb,
  fecha timestamptz not null default now()
);

alter table public.organizaciones enable row level security;
alter table public.miembros enable row level security;
alter table public.invitaciones enable row level security;
alter table public.proyectos enable row level security;
alter table public.auditoria enable row level security;

-- Rol del usuario actual en una empresa (null si no pertenece). Search_path vacío: todo va calificado.
create or replace function public.mi_rol(o uuid) returns text
language sql stable security definer set search_path = '' as
$$ select rol from public.miembros where org_id = o and user_id = auth.uid() $$;

drop policy if exists org_ver on public.organizaciones;
create policy org_ver on public.organizaciones for select to authenticated using (public.mi_rol(id) is not null);
drop policy if exists mie_ver on public.miembros;
create policy mie_ver on public.miembros for select to authenticated using (public.mi_rol(org_id) is not null);
drop policy if exists mie_rol on public.miembros;
create policy mie_rol on public.miembros for update to authenticated
  using (public.mi_rol(org_id) = 'admin') with check (public.mi_rol(org_id) = 'admin');
drop policy if exists mie_quitar on public.miembros;
create policy mie_quitar on public.miembros for delete to authenticated
  using (public.mi_rol(org_id) = 'admin' and user_id <> auth.uid());
drop policy if exists inv_admin on public.invitaciones;
create policy inv_admin on public.invitaciones for all to authenticated
  using (public.mi_rol(org_id) = 'admin') with check (public.mi_rol(org_id) = 'admin');
drop policy if exists pro_ver on public.proyectos;
create policy pro_ver on public.proyectos for select to authenticated using (public.mi_rol(org_id) is not null);
drop policy if exists pro_crear on public.proyectos;
create policy pro_crear on public.proyectos for insert to authenticated
  with check (public.mi_rol(org_id) in ('admin','ingeniero'));
drop policy if exists pro_editar on public.proyectos;
create policy pro_editar on public.proyectos for update to authenticated
  using (public.mi_rol(org_id) in ('admin','ingeniero')) with check (public.mi_rol(org_id) in ('admin','ingeniero'));
drop policy if exists pro_borrar on public.proyectos;
create policy pro_borrar on public.proyectos for delete to authenticated
  using (public.mi_rol(org_id) = 'admin' or (public.mi_rol(org_id) = 'ingeniero' and creado_por = auth.uid()));
drop policy if exists aud_ver on public.auditoria;
create policy aud_ver on public.auditoria for select to authenticated using (public.mi_rol(org_id) = 'admin');

-- Crea la empresa (máx. 5 por usuario, solo con correo confirmado) y deja al usuario como admin.
create or replace function public.crear_organizacion(p_nombre text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare nuevo uuid;
begin
  if auth.uid() is null then raise exception 'Debes iniciar sesión'; end if;
  if not exists (select 1 from auth.users where id = auth.uid() and email_confirmed_at is not null) then
    raise exception 'Confirma tu correo antes de crear una empresa'; end if;
  if (select count(*) from public.miembros where user_id = auth.uid() and rol = 'admin') >= 5 then
    raise exception 'Límite de empresas por usuario alcanzado'; end if;
  insert into public.organizaciones(nombre) values (trim(p_nombre)) returning id into nuevo;
  insert into public.miembros(org_id, user_id, rol) values (nuevo, auth.uid(), 'admin');
  return nuevo;
end $$;

-- Acepta invitaciones vigentes para el correo CONFIRMADO del usuario (se lee de auth.users, no del token).
create or replace function public.aceptar_invitaciones() returns integer
language plpgsql security definer set search_path = '' as $$
declare v_email text; n integer;
begin
  if auth.uid() is null then return 0; end if;
  select lower(email) into v_email from auth.users where id = auth.uid() and email_confirmed_at is not null;
  if v_email is null then return 0; end if;
  insert into public.miembros(org_id, user_id, rol)
    select org_id, auth.uid(), rol from public.invitaciones where email = v_email and expira > now()
  on conflict (org_id, user_id) do nothing;
  get diagnostics n = row_count;
  delete from public.invitaciones where email = v_email;
  return n;
end $$;

-- Miembros: no se cambian org_id/user_id y la empresa conserva al menos un admin.
create or replace function public.proteger_miembros() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and (new.org_id <> old.org_id or new.user_id <> old.user_id) then
    raise exception 'No se pueden cambiar la empresa ni el usuario de una membresía'; end if;
  if old.rol = 'admin' and (tg_op = 'DELETE' or new.rol <> 'admin')
     and exists (select 1 from public.organizaciones where id = old.org_id)
     and not exists (select 1 from public.miembros where org_id = old.org_id and rol = 'admin' and user_id <> old.user_id) then
    raise exception 'La empresa debe conservar al menos un administrador'; end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
drop trigger if exists t_proteger_miembros on public.miembros;
create trigger t_proteger_miembros before update or delete on public.miembros for each row execute function public.proteger_miembros();

-- Proyectos: org_id y creado_por inmutables, 'actualizado' lo fija el servidor y el JSON se valida.
create or replace function public.proteger_proyecto() returns trigger
language plpgsql set search_path = '' as $$
declare k text; v jsonb;
begin
  if tg_op = 'UPDATE' then
    if new.org_id <> old.org_id then raise exception 'No se puede mover un proyecto a otra empresa'; end if;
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
drop trigger if exists t_proteger_proyecto on public.proyectos;
create trigger t_proteger_proyecto before insert or update on public.proyectos for each row execute function public.proteger_proyecto();

-- Invitaciones: correo normalizado, vigencia de 14 días y máximo 50 pendientes por empresa.
create or replace function public.proteger_invitacion() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.email := lower(trim(new.email));
  if new.email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Correo no válido'; end if;
  new.invitado_por := auth.uid();
  new.expira := now() + interval '14 days';
  if tg_op = 'INSERT' and (select count(*) from public.invitaciones where org_id = new.org_id and expira > now()) >= 50 then
    raise exception 'Demasiadas invitaciones pendientes'; end if;
  return new;
end $$;
drop trigger if exists t_proteger_invitacion on public.invitaciones;
create trigger t_proteger_invitacion before insert or update on public.invitaciones for each row execute function public.proteger_invitacion();

-- Auditoría de cambios (proyectos, miembros e invitaciones). Solo la lee un admin de la empresa.
create or replace function public.auditar() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r jsonb; o jsonb;
begin
  r := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  o := case when tg_op = 'UPDATE' then to_jsonb(old) end;
  insert into public.auditoria(org_id, user_id, tabla, accion, fila_id, detalle)
  values ((r ->> 'org_id')::uuid, auth.uid(), tg_table_name, tg_op, coalesce(r ->> 'id', r ->> 'user_id'),
          case when tg_table_name = 'miembros' then jsonb_build_object('user_id', r ->> 'user_id', 'rol', r ->> 'rol', 'rol_anterior', o ->> 'rol')
               when tg_table_name = 'invitaciones' then jsonb_build_object('email', r ->> 'email', 'rol', r ->> 'rol')
               else jsonb_build_object('nombre', r ->> 'nombre') end);
  return null;
end $$;
drop trigger if exists t_aud_proyectos on public.proyectos;
create trigger t_aud_proyectos after insert or update or delete on public.proyectos for each row execute function public.auditar();
drop trigger if exists t_aud_miembros on public.miembros;
create trigger t_aud_miembros after insert or update or delete on public.miembros for each row execute function public.auditar();
drop trigger if exists t_aud_invitaciones on public.invitaciones;
create trigger t_aud_invitaciones after insert or update or delete on public.invitaciones for each row execute function public.auditar();

-- Permisos mínimos (en Supabase los privilegios por defecto son más amplios: se restablecen aquí).
revoke all on public.organizaciones, public.miembros, public.invitaciones, public.proyectos, public.auditoria from anon, authenticated;
grant select on public.organizaciones, public.auditoria to authenticated;
grant select, delete on public.miembros to authenticated;
grant update (rol) on public.miembros to authenticated;
grant select, insert, update, delete on public.invitaciones, public.proyectos to authenticated;
revoke all on function public.mi_rol(uuid), public.crear_organizacion(text), public.aceptar_invitaciones(),
  public.proteger_miembros(), public.proteger_proyecto(), public.proteger_invitacion(), public.auditar() from public, anon;
grant execute on function public.mi_rol(uuid), public.crear_organizacion(text), public.aceptar_invitaciones() to authenticated;
