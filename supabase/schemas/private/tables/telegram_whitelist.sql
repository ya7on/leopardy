create table private.telegram_whitelist (
  telegram_id bigint primary key check (telegram_id > 0)
);

alter table private.telegram_whitelist enable row level security;
revoke all on private.telegram_whitelist from public, anon, authenticated;
