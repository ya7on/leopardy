create table private.user_roles (
  user_id uuid not null references auth.users (id) on delete cascade,
  role private.tournament_role not null,
  primary key (user_id, role)
);

alter table private.user_roles enable row level security;
revoke all on private.user_roles from public, anon, authenticated;
