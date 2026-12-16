begin;
select plan(4);

select ok(
  not has_schema_privilege('anon', 'public', 'CREATE')
  and not has_schema_privilege('authenticated', 'public', 'CREATE'),
  'API clients cannot create objects in the public schema'
);

select is_empty(
  $$select tablename from pg_tables where schemaname = 'public' and not rowsecurity$$,
  'All tables in the public schema have row level security enabled'
);

select columns_are('private', 'telegram_whitelist', array['telegram_id'],
  'The whitelist stores only Telegram IDs');

select enum_has_labels('private', 'tournament_permission', array['game.play'],
  'The only tournament permission is game.play');

select * from finish();
rollback;
