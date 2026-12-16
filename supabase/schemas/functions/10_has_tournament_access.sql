-- Only Auth manages identities. Never accept a peer ID from the caller or user_metadata.
create or replace function public.has_tournament_access()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.identities as identity
    join private.telegram_whitelist as allowed
      on allowed.telegram_id::text = identity.identity_data #>> '{custom_claims,id}'
    where identity.user_id = auth.uid()
      and identity.provider = 'custom:telegram'
  );
$$;

revoke all on function public.has_tournament_access() from public, anon, authenticated;
grant execute on function public.has_tournament_access() to authenticated;
