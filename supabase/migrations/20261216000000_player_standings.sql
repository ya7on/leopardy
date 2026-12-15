create type private.tournament_role as enum ('player', 'admin');

-- Renaming keeps current members, grants and row level security intact.
alter table private.telegram_whitelist rename to participants;
alter table private.participants rename constraint telegram_whitelist_pkey to participants_pkey;
alter table private.participants rename constraint telegram_whitelist_telegram_id_check
  to participants_telegram_id_check;

alter table private.participants
  add column role private.tournament_role not null default 'player',
  add column coins integer not null default 0,
  add column cell integer not null default 0 check (cell >= 0),
  add constraint admins_do_not_play check (role = 'player' or (coins = 0 and cell = 0));

create or replace function public.has_tournament_access()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.identities i
    join private.participants p
      on p.telegram_id::text = i.identity_data #>> '{custom_claims,id}'
    where i.user_id = auth.uid()
      and i.provider = 'custom:telegram'
  );
$$;

create function public.get_standings()
returns table (player text, coins integer)
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
           nullif(trim(profile.data ->> 'full_name'), ''),
           nullif(trim(profile.data ->> 'name'), ''),
           nullif(trim(profile.data ->> 'preferred_username'), ''),
           'Игрок ' || row_number() over (order by p.telegram_id)
         ) as player,
         p.coins
  from private.participants p
  left join lateral (
    select i.identity_data as data
    from auth.identities i
    where i.provider = 'custom:telegram'
      and i.identity_data #>> '{custom_claims,id}' = p.telegram_id::text
    order by i.last_sign_in_at desc nulls last, i.id
    limit 1
  ) profile on true
  where p.role = 'player' and public.has_tournament_access()
  order by p.coins desc, player, p.telegram_id;
$$;

revoke all on function public.get_standings() from public, anon, authenticated;
grant execute on function public.get_standings() to authenticated;
