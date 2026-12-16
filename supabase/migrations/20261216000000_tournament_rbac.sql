create type private.tournament_role as enum ('player');
create type private.tournament_permission as enum ('game.play');

create table private.user_roles (
  user_id uuid not null references auth.users (id) on delete cascade,
  role private.tournament_role not null,
  primary key (user_id, role)
);

create table private.role_permissions (
  role private.tournament_role not null,
  permission private.tournament_permission not null,
  primary key (role, permission)
);

alter table private.user_roles enable row level security;
alter table private.role_permissions enable row level security;
revoke all on private.user_roles, private.role_permissions from public, anon, authenticated;

insert into private.role_permissions (role, permission) values ('player', 'game.play');

-- Keep roles with no permissions and hide all assignments outside the whitelist.
create or replace function private.my_role_permissions()
returns table (role private.tournament_role, permission private.tournament_permission)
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
