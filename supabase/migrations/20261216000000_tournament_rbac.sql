create type private.tournament_role as enum ('player');
create type public.tournament_permission as enum ('game.play');

create table private.user_roles (
  user_id uuid not null references auth.users (id) on delete cascade,
  role private.tournament_role not null,
  primary key (user_id, role)
);

create table private.role_permissions (
  role private.tournament_role not null,
  permission public.tournament_permission not null,
  primary key (role, permission)
);

alter table private.user_roles enable row level security;
alter table private.role_permissions enable row level security;
revoke all on private.user_roles, private.role_permissions from public, anon, authenticated;

insert into private.role_permissions (role, permission) values ('player', 'game.play');

-- Resolve the caller once for both the Edge Function and SQL authorization.
create or replace function private.my_role_permissions()
returns table (role private.tournament_role, permission public.tournament_permission)
language sql
stable
security definer
set search_path = ''
as $$
  select ur.role, rp.permission
  from private.user_roles ur
  left join private.role_permissions rp on rp.role = ur.role
  where ur.user_id = auth.uid() and public.has_tournament_access();
$$;

revoke all on function private.my_role_permissions() from public, anon, authenticated;
grant execute on function private.my_role_permissions() to authenticated;

-- The Data API can read only the caller's rows, without access to private tables.
create view public.my_role_permissions with (security_invoker = true) as
  select role::text, permission::text from private.my_role_permissions();

revoke all on public.my_role_permissions from public, anon, authenticated;
grant select on public.my_role_permissions to authenticated;

create or replace function public.authorize(requested_permission public.tournament_permission)
returns boolean
language sql
stable
security invoker
return exists (
  select 1 from private.my_role_permissions() p
  where p.permission = requested_permission
);

revoke all on function public.authorize(public.tournament_permission) from public, anon, authenticated;
grant execute on function public.authorize(public.tournament_permission) to authenticated;
