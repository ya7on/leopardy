-- SQL-standard bodies bind the private helper at creation time. Callers do
-- not need USAGE on the private schema or SELECT on the underlying tables.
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
