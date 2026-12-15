create type private.tournament_role as enum ('player', 'admin');

alter table private.telegram_whitelist
  add column role private.tournament_role not null default 'player',
  add unique (telegram_id, role);

create table private.player_scores (
  telegram_id bigint primary key,
  points integer not null default 0,
  -- Keep the player-only rule valid even if the whitelist role changes.
  role private.tournament_role generated always as ('player'::private.tournament_role) stored,
  foreign key (telegram_id, role)
    references private.telegram_whitelist (telegram_id, role) on delete cascade
);

alter table private.player_scores enable row level security;
revoke all on private.player_scores from public, anon, authenticated;

create function public.get_standings()
returns table (player text, points integer)
language sql
stable
security definer
set search_path = ''
as $$
  with players as (
    select w.telegram_id, row_number() over (order by w.telegram_id) as number
    from private.telegram_whitelist w
    where w.role = 'player' and public.has_tournament_access()
  )
  select coalesce(
           nullif(trim(profile.data ->> 'full_name'), ''),
           nullif(trim(profile.data ->> 'name'), ''),
           nullif(trim(profile.data ->> 'preferred_username'), ''),
           'Игрок ' || p.number
         ) as player,
         coalesce(s.points, 0) as points
  from players p
  left join private.player_scores s using (telegram_id)
  left join lateral (
    select i.identity_data as data
    from auth.identities i
    where i.provider = 'custom:telegram'
      and i.identity_data #>> '{custom_claims,id}' = p.telegram_id::text
    order by i.last_sign_in_at desc nulls last, i.id
    limit 1
  ) profile on true
  order by points desc, player, p.telegram_id;
$$;

revoke all on function public.get_standings() from public, anon, authenticated;
grant execute on function public.get_standings() to authenticated;
