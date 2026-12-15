begin;
select plan(12);

insert into auth.users (id) values
  ('00000000-0000-4000-a000-000000000001'),
  ('00000000-0000-4000-a000-000000000002'),
  ('00000000-0000-4000-a000-000000000003');

insert into auth.identities (user_id, provider_id, provider, identity_data) values
  ('00000000-0000-4000-a000-000000000001', 'a', 'custom:telegram',
   '{"sub":"a","custom_claims":{"id":5000000001},"full_name":"Alice"}'),
  ('00000000-0000-4000-a000-000000000002', 'b', 'custom:telegram',
   '{"sub":"b","custom_claims":{"id":5000000002},"name":"Admin"}'),
  ('00000000-0000-4000-a000-000000000003', 'c', 'custom:telegram',
   '{"sub":"c","custom_claims":{"id":5000000003},"name":"Charlie"}'),
  ('00000000-0000-4000-a000-000000000003', 'd', 'custom:other',
   '{"sub":"d","custom_claims":{"id":5000000004},"name":"Wrong provider"}');

insert into private.telegram_whitelist (telegram_id, role) values (5000000002, 'admin');
insert into private.telegram_whitelist (telegram_id) values (5000000001), (5000000004);
update private.player_state set coins = 100 where telegram_id = 5000000001;

select is((select role::text from private.telegram_whitelist where telegram_id = 5000000001),
  'player', 'Whitelist entries default to player');
select throws_ok($$insert into private.telegram_whitelist values (5, 'unknown')$$,
  '22P02', null, 'Only the tournament roles are accepted');

set local role anon;
select throws_ok($$select * from public.get_standings()$$,
  '42501', null, 'Anonymous users cannot read standings');

set local role authenticated;
select is_empty($$select * from public.get_standings()$$, 'A missing subject gets no standings');
set local request.jwt.claims = '{"sub":"00000000-0000-4000-a000-000000000003"}';
select is_empty($$select * from public.get_standings()$$, 'An unlisted user gets no standings');

set local request.jwt.claims = '{"sub":"00000000-0000-4000-a000-000000000001"}';
select results_eq($$select player, coins from public.get_standings()$$,
  $$values ('Alice', 100), ('Игрок 2', 0)$$,
  'Players see only players, including zero coins before the first login');
select throws_ok($$select * from private.player_state$$,
  '42501', null, 'Players cannot read private game state or IDs');
select throws_ok($$update private.player_state set coins = 999$$,
  '42501', null, 'Players cannot change balances');
select throws_ok($$update private.telegram_whitelist set role = 'admin'$$,
  '42501', null, 'Players cannot change roles');
reset role;

insert into private.telegram_whitelist (telegram_id) values (5000000003);
update private.player_state set coins = 200 where telegram_id = 5000000003;
update private.player_state set coins = -10 where telegram_id = 5000000001;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-a000-000000000002"}';
select results_eq($$select * from public.get_standings()$$,
  $$values ('Charlie', 200), ('Игрок 3', 0), ('Alice', -10)$$,
  'Admins see current balances in descending order without appearing in the list');
select throws_ok($$update private.player_state set coins = 15, cell = 5$$,
  '42501', null, 'Admin sessions cannot write private tables directly');
reset role;

delete from private.telegram_whitelist where telegram_id = 5000000001;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-a000-000000000001"}';
select is_empty($$select * from public.get_standings()$$, 'Removal revokes standings access');

select * from finish();
rollback;
