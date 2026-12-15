create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table private.telegram_whitelist (
  telegram_id bigint primary key check (telegram_id > 0)
);

alter table private.telegram_whitelist enable row level security;
revoke all on private.telegram_whitelist from public, anon, authenticated;

-- Only Auth manages identities. Never accept a peer ID from the caller or user_metadata.
create function public.has_tournament_access()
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
