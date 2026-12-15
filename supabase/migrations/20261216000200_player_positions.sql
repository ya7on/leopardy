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
