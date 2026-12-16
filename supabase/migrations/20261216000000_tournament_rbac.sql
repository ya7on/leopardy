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

-- Supabase Auth reads assignments when issuing or refreshing a token.
grant usage on schema private to supabase_auth_admin;
grant select on private.user_roles to supabase_auth_admin;
create policy "Auth can read tournament roles"
  on private.user_roles for select to supabase_auth_admin using (true);

create function public.custom_access_token_hook(event jsonb)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_set(
    event #- '{claims,user_role}',
    '{claims,user_roles}',
    coalesce(jsonb_agg(r.role order by r.role), '[]'::jsonb)
  )
  from private.user_roles r
  where r.user_id = (event ->> 'user_id')::uuid;
$$;

revoke all on function public.custom_access_token_hook(jsonb) from public, anon, authenticated, service_role;
grant usage on schema public to supabase_auth_admin;
grant execute on function public.custom_access_token_hook(jsonb) to supabase_auth_admin;

create function public.authorize(requested_permission public.tournament_permission)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_tournament_access() and exists (
    select 1
    from private.role_permissions rp
    where rp.permission = requested_permission
      and (auth.jwt() -> 'user_roles') @> jsonb_build_array(rp.role)
  );
$$;

revoke all on function public.authorize(public.tournament_permission) from public, anon, authenticated;
grant execute on function public.authorize(public.tournament_permission) to authenticated;
