create type private.tournament_role as enum ('player', 'admin');

alter table private.telegram_whitelist
  add column role private.tournament_role not null default 'player';
