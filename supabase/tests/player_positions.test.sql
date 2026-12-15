begin;
select plan(16);

insert into private.telegram_whitelist (telegram_id, role) values
  (5000000001, 'player'), (5000000002, 'player'), (5000000003, 'admin');

select results_eq(
  $$select telegram_id, cell from private.player_positions order by telegram_id$$,
  $$values (5000000001, 0), (5000000002, 0)$$,
  'Only players automatically start on cell zero'
);
select throws_ok($$insert into private.player_positions (telegram_id) values (5000000001)$$,
  '23505', null, 'A player cannot occupy two cells');
select throws_ok($$insert into private.player_positions (telegram_id) values (5000000003)$$,
  '23503', null, 'Admins cannot occupy cells');
select throws_ok($$insert into private.player_positions (telegram_id) values (5000000004)$$,
  '23503', null, 'Unlisted accounts cannot occupy cells');
select throws_ok($$update private.player_positions set cell = -1$$,
  '23514', null, 'Positions cannot be negative');
select throws_ok($$update private.player_positions set cell = null$$,
  '23502', null, 'A position requires a cell');

update private.player_positions set cell = 14;
select is((select count(*) from private.player_positions where cell = 14), 2::bigint,
  'Multiple players can share a cell after moving');
update private.player_positions set cell = cell + 5 where telegram_id = 5000000001;
update private.telegram_whitelist set role = 'player' where telegram_id = 5000000001;
select results_eq(
  $$select telegram_id, cell from private.player_positions order by telegram_id$$,
  $$values (5000000001, 19), (5000000002, 14)$$,
  'Movement affects only one player and re-saving the role preserves progress'
);

update private.telegram_whitelist set role = 'admin' where telegram_id = 5000000001;
select is_empty($$select * from private.player_positions where telegram_id = 5000000001$$,
  'Becoming an admin removes the position');
update private.telegram_whitelist set role = 'player' where telegram_id = 5000000001;
select is((select cell from private.player_positions where telegram_id = 5000000001), 0,
  'An admin returning as a player starts at zero');
delete from private.telegram_whitelist where telegram_id = 5000000002;
select is_empty($$select * from private.player_positions where telegram_id = 5000000002$$,
  'Removing a player clears their position');

set local role anon;
select throws_ok($$select * from private.player_positions$$,
  '42501', null, 'Anonymous users cannot read positions');
select throws_ok($$update private.player_positions set cell = 10$$,
  '42501', null, 'Anonymous users cannot move players');

set local role authenticated;
select throws_ok($$select * from private.player_positions$$,
  '42501', null, 'Signed-in clients cannot read private positions directly');
select throws_ok($$update private.player_positions set cell = 10$$,
  '42501', null, 'Signed-in clients cannot move players directly');
select throws_ok($$delete from private.player_positions$$,
  '42501', null, 'Signed-in clients cannot delete positions');

select * from finish();
rollback;
