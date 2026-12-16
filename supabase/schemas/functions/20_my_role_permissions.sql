-- Both RPCs use the same caller and whitelist check. Keep roles without permissions.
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
