create type private.tournament_role as enum ('player', 'admin');

alter table private.telegram_whitelist
  add column role private.tournament_role not null default 'player',
  add unique (telegram_id, role);

create table private.player_balances (
  telegram_id bigint primary key,
  coins integer not null default 0,
  -- Keep the player-only rule valid even if the whitelist role changes.
  role private.tournament_role generated always as ('player'::private.tournament_role) stored,
  foreign key (telegram_id, role)
    references private.telegram_whitelist (telegram_id, role) on delete cascade
);

alter table private.player_balances enable row level security;
revoke all on private.player_balances from public, anon, authenticated;

create table private.player_positions (
  telegram_id bigint primary key,
  cell integer not null default 0 check (cell >= 0),
  role private.tournament_role generated always as ('player'::private.tournament_role) stored,
  foreign key (telegram_id, role)
    references private.telegram_whitelist (telegram_id, role) on delete cascade
);

alter table private.player_positions enable row level security;
revoke all on private.player_positions from public, anon, authenticated;

insert into private.player_positions (telegram_id)
select telegram_id from private.telegram_whitelist where role = 'player';

create function private.sync_player_position()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.role = 'player' then
    insert into private.player_positions (telegram_id) values (new.telegram_id)
    on conflict (telegram_id) do nothing;
  else
    delete from private.player_positions where telegram_id = old.telegram_id;
  end if;
  return new;
end;
$$;

-- The player reference must exist before insertion and be released before promotion.
create trigger start_player
after insert or update of role on private.telegram_whitelist
for each row when (new.role = 'player')
execute function private.sync_player_position();

create trigger remove_player_before_promotion
before update of role on private.telegram_whitelist
for each row when (old.role = 'player' and new.role = 'admin')
execute function private.sync_player_position();

create function public.get_standings()
returns table (player text, coins integer)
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
         coalesce(b.coins, 0) as coins
  from players p
  left join private.player_balances b using (telegram_id)
  left join lateral (
    select i.identity_data as data
    from auth.identities i
    where i.provider = 'custom:telegram'
      and i.identity_data #>> '{custom_claims,id}' = p.telegram_id::text
    order by i.last_sign_in_at desc nulls last, i.id
    limit 1
  ) profile on true
  order by coins desc, player, p.telegram_id;
$$;

revoke all on function public.get_standings() from public, anon, authenticated;
grant execute on function public.get_standings() to authenticated;
