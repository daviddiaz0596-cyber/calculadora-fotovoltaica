-- Calculadora fotovoltaica · esquema multiempresa (Supabase / PostgreSQL)
-- Ejecutar completo en: Supabase → SQL Editor. Requiere activar "Confirm email" en Authentication.
create extension if not exists pgcrypto;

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
  actualizado timestamptz not null default now(),
  unique (org_id, nombre)
);

alter table public.organizaciones enable row level security;
alter table public.miembros enable row level security;
alter table public.invitaciones enable row level security;
alter table public.proyectos enable row level security;

-- Rol del usuario actual en una empresa (null si no pertenece). security definer evita recursión de RLS.
create function public.mi_rol(o uuid) returns text
language sql stable security definer set search_path = public as
$$ select rol from public.miembros where org_id = o and user_id = auth.uid() $$;

create policy org_ver on public.organizaciones for select to authenticated using (public.mi_rol(id) is not null);
create policy mie_ver on public.miembros for select to authenticated using (public.mi_rol(org_id) is not null);
create policy mie_rol on public.miembros for update to authenticated
  using (public.mi_rol(org_id) = 'admin') with check (public.mi_rol(org_id) = 'admin');
create policy mie_quitar on public.miembros for delete to authenticated
  using (public.mi_rol(org_id) = 'admin' and user_id <> auth.uid());
create policy inv_admin on public.invitaciones for all to authenticated
  using (public.mi_rol(org_id) = 'admin') with check (public.mi_rol(org_id) = 'admin');
create policy pro_ver on public.proyectos for select to authenticated using (public.mi_rol(org_id) is not null);
create policy pro_crear on public.proyectos for insert to authenticated
  with check (public.mi_rol(org_id) in ('admin','ingeniero'));
create policy pro_editar on public.proyectos for update to authenticated
  using (public.mi_rol(org_id) in ('admin','ingeniero')) with check (public.mi_rol(org_id) in ('admin','ingeniero'));
create policy pro_borrar on public.proyectos for delete to authenticated
  using (public.mi_rol(org_id) = 'admin' or (public.mi_rol(org_id) = 'ingeniero' and creado_por = auth.uid()));

-- Crea la empresa y deja al usuario actual como admin.
create function public.crear_organizacion(p_nombre text) returns uuid
language plpgsql security definer set search_path = public as $$
declare nuevo uuid;
begin
  if auth.uid() is null then raise exception 'Debes iniciar sesión'; end if;
  insert into public.organizaciones(nombre) values (trim(p_nombre)) returning id into nuevo;
  insert into public.miembros(org_id, user_id, rol) values (nuevo, auth.uid(), 'admin');
  return nuevo;
end $$;

-- Convierte en membresías las invitaciones hechas al correo del usuario actual.
create function public.aceptar_invitaciones() returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if auth.uid() is null then return 0; end if;
  insert into public.miembros(org_id, user_id, rol)
    select org_id, auth.uid(), rol from public.invitaciones
    where email = lower(auth.jwt() ->> 'email')
  on conflict (org_id, user_id) do nothing;
  get diagnostics n = row_count;
  delete from public.invitaciones where email = lower(auth.jwt() ->> 'email');
  return n;
end $$;

revoke all on function public.crear_organizacion(text), public.aceptar_invitaciones() from public, anon;
grant execute on function public.crear_organizacion(text), public.aceptar_invitaciones() to authenticated;
