create or replace function public.get_me()
returns jsonb
language sql
stable
security invoker
return (
  with assigned as (select * from private.my_role_permissions())
  select jsonb_build_object(
    'id', auth.uid(),
    'roles', array(select distinct role from assigned order by role),
    'permissions', array(
      select distinct permission from assigned where permission is not null order by permission
    )
  )
);

revoke all on function public.get_me() from public, anon, authenticated;
grant execute on function public.get_me() to authenticated;
