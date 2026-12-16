create table private.role_permissions (
  role private.tournament_role not null,
  permission public.tournament_permission not null,
  primary key (role, permission)
);

alter table private.role_permissions enable row level security;
revoke all on private.role_permissions from public, anon, authenticated;
