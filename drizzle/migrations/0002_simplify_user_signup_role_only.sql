create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.user_roles (user_id, role) values (new.id, 'cobrador') on conflict do nothing;
  return new;
end; $$;

comment on table public.profiles is 'DEPRECATED: unused, app stores only auth credentials and user_roles';