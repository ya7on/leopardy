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

grant usage on schema private to authenticated;
grant select on private.user_roles, private.role_permissions to authenticated;

create policy "Read own roles while on the whitelist"
on private.user_roles for select to authenticated
using (user_id = (select auth.uid()) and (select public.has_tournament_access()));

-- RLS on user_roles limits this subquery to the caller's active assignments.
create policy "Read permissions for own roles"
on private.role_permissions for select to authenticated
using (role in (select ur.role from private.user_roles ur));
