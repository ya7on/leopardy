begin;
select plan(21);

insert into private.telegram_whitelist (telegram_id, role) values
  (5000000001, 'player'), (5000000002, 'player'), (5000000003, 'admin');

select results_eq(
  $$select telegram_id, coins, cell from private.player_state order by telegram_id$$,
  $$values (5000000001, 0, 0), (5000000002, 0, 0)$$,
  'Only players start with zero coins on cell zero'
);
select throws_ok($$insert into private.player_state (telegram_id) values (5000000001)$$,
  '23505', null, 'A player has one state for the current game');
select throws_ok($$insert into private.player_state (telegram_id) values (5000000003)$$,
  '23503', null, 'Admins cannot have game state');
select throws_ok($$insert into private.player_state (telegram_id) values (5000000004)$$,
  '23503', null, 'Unlisted accounts cannot have game state');
select throws_ok($$update private.player_state set coins = null$$,
  '23502', null, 'A player needs a coin balance');
select throws_ok($$update private.player_state set cell = null$$,
  '23502', null, 'A player needs a cell');

update private.player_state set cell = 14;
select is((select count(*) from private.player_state where cell = 14), 2::bigint,
  'Multiple players can share a cell');
update private.player_state set coins = coins + 100, cell = cell + 5 where telegram_id = 5000000001;
select results_eq(
  $$select telegram_id, coins, cell from private.player_state order by telegram_id$$,
  $$values (5000000001, 100, 19), (5000000002, 0, 14)$$,
  'One move can change the cell and balance of just one player'
);
select throws_ok($$update private.player_state set cell = -1, coins = 200 where telegram_id = 5000000001$$,
  '23514', null, 'A negative cell invalidates the entire move');
select results_eq($$select coins, cell from private.player_state where telegram_id = 5000000001$$,
  $$values (100, 19)$$, 'An invalid move leaves both values unchanged');

update private.telegram_whitelist set role = 'player' where telegram_id = 5000000001;
select results_eq($$select coins, cell from private.player_state where telegram_id = 5000000001$$,
  $$values (100, 19)$$, 'Re-saving the player role preserves progress');
select throws_ok($$update private.telegram_whitelist set role = 'admin' where telegram_id = 5000000001$$,
  '23503', null, 'Changing roles cannot discard a nonzero balance');
update private.player_state set coins = 0 where telegram_id = 5000000001;
update private.telegram_whitelist set role = 'admin' where telegram_id = 5000000001;
select is_empty($$select * from private.player_state where telegram_id = 5000000001$$,
  'Becoming an admin clears the game state');
update private.telegram_whitelist set role = 'player' where telegram_id = 5000000001;
select results_eq($$select coins, cell from private.player_state where telegram_id = 5000000001$$,
  $$values (0, 0)$$, 'An admin returning as a player starts from scratch');
update private.player_state set coins = 25 where telegram_id = 5000000002;
delete from private.telegram_whitelist where telegram_id = 5000000002;
select is_empty($$select * from private.player_state where telegram_id = 5000000002$$,
  'Removing a player clears both their balance and position');

set local role anon;
select throws_ok($$select * from private.player_state$$,
  '42501', null, 'Anonymous users cannot read player state');
select throws_ok($$update private.player_state set cell = 10$$,
  '42501', null, 'Anonymous users cannot move players');

set local role authenticated;
select throws_ok($$select * from private.player_state$$,
  '42501', null, 'Signed-in clients cannot read private state directly');
select throws_ok($$insert into private.player_state (telegram_id) values (5000000002)$$,
  '42501', null, 'Signed-in clients cannot create state');
select throws_ok($$update private.player_state set cell = 10$$,
  '42501', null, 'Signed-in clients cannot move players directly');
select throws_ok($$delete from private.player_state$$,
  '42501', null, 'Signed-in clients cannot delete state');

select * from finish();
rollback;
