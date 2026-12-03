create type public.app_role as enum ('admin', 'cobrador');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nombre text not null default '',
  created_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.user_roles where user_id = _user_id and role = _role) $$;

create or replace function public.is_staff(_user_id uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.user_roles where user_id = _user_id) $$;

revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;
revoke execute on function public.is_staff(uuid) from public, anon;
grant execute on function public.is_staff(uuid) to authenticated, service_role;

create policy "Ver perfiles" on public.profiles for select to authenticated using (true);
create policy "Editar propio perfil" on public.profiles for update to authenticated using (auth.uid() = id);
create policy "Ver propio rol o admin" on public.user_roles for select to authenticated
  using (auth.uid() = user_id or public.has_role(auth.uid(), 'admin'));

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, nombre)
  values (new.id, coalesce(new.raw_user_meta_data->>'nombre', new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)));
  if not exists (select 1 from public.user_roles where role = 'admin') then
    insert into public.user_roles (user_id, role) values (new.id, 'admin');
  else
    insert into public.user_roles (user_id, role) values (new.id, 'cobrador');
  end if;
  return new;
end; $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  telefono text not null default '',
  direccion text not null default '',
  created_by uuid,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.clientes to authenticated;
grant all on public.clientes to service_role;
alter table public.clientes enable row level security;
create policy "Staff ve clientes" on public.clientes for select to authenticated using (public.is_staff(auth.uid()));
create policy "Staff crea clientes" on public.clientes for insert to authenticated with check (public.is_staff(auth.uid()));
create policy "Staff edita clientes" on public.clientes for update to authenticated using (public.is_staff(auth.uid()));
create policy "Admin borra clientes" on public.clientes for delete to authenticated using (public.has_role(auth.uid(), 'admin'));

create table public.prestamos (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  monto numeric(12,2) not null check (monto > 0),
  interes numeric(6,2) not null default 0 check (interes >= 0),
  plazo_dias integer not null check (plazo_dias > 0),
  total numeric(12,2) not null,
  cuota_diaria numeric(12,2) not null,
  fecha_inicio date not null default current_date,
  created_by uuid,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.prestamos to authenticated;
grant all on public.prestamos to service_role;
alter table public.prestamos enable row level security;
create policy "Staff ve prestamos" on public.prestamos for select to authenticated using (public.is_staff(auth.uid()));
create policy "Staff crea prestamos" on public.prestamos for insert to authenticated with check (public.is_staff(auth.uid()));
create policy "Admin edita prestamos" on public.prestamos for update to authenticated using (public.has_role(auth.uid(), 'admin'));
create policy "Admin borra prestamos" on public.prestamos for delete to authenticated using (public.has_role(auth.uid(), 'admin'));

create table public.pagos (
  id uuid primary key default gen_random_uuid(),
  prestamo_id uuid not null references public.prestamos(id) on delete cascade,
  monto numeric(12,2) not null check (monto > 0),
  cobrador_id uuid default auth.uid(),
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.pagos to authenticated;
grant all on public.pagos to service_role;
alter table public.pagos enable row level security;
create policy "Staff ve pagos" on public.pagos for select to authenticated using (public.is_staff(auth.uid()));
create policy "Staff registra pagos" on public.pagos for insert to authenticated with check (public.is_staff(auth.uid()) and cobrador_id = auth.uid());
create policy "Admin borra pagos" on public.pagos for delete to authenticated using (public.has_role(auth.uid(), 'admin'));

create index on public.pagos (prestamo_id);
create index on public.pagos (created_at);
create index on public.prestamos (cliente_id);