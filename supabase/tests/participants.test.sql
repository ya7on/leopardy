begin;
select plan(17);

insert into private.participants (telegram_id) values (5000000001), (5000000002);
insert into private.participants (telegram_id, role) values (5000000003, 'admin');

select results_eq(
  $$select telegram_id, role::text, coins, cell from private.participants order by telegram_id$$,
  $$values (5000000001, 'player', 0, 0), (5000000002, 'player', 0, 0), (5000000003, 'admin', 0, 0)$$,
  'Adding a participant initializes coins and cell without a Telegram login'
);
select throws_ok($$update private.participants set role = null where telegram_id = 5000000001$$,
  '23502', null, 'A participant needs a role');
select throws_ok($$update private.participants set coins = null where telegram_id = 5000000001$$,
  '23502', null, 'A participant needs a coin balance');
select throws_ok($$update private.participants set cell = null where telegram_id = 5000000001$$,
  '23502', null, 'A participant needs a cell');
select throws_ok($$update private.participants set coins = 1 where role = 'admin'$$,
  '23514', null, 'Admins cannot receive coins');
select throws_ok($$update private.participants set cell = 1 where role = 'admin'$$,
  '23514', null, 'Admins cannot move on the board');

update private.participants set cell = 14 where role = 'player';
select is((select count(*) from private.participants where cell = 14), 2::bigint,
  'Players can share a cell');
update private.participants set coins = coins + 100, cell = cell + 5 where telegram_id = 5000000001;
select results_eq(
  $$select telegram_id, coins, cell from private.participants where role = 'player' order by telegram_id$$,
  $$values (5000000001, 100, 19), (5000000002, 0, 14)$$,
  'One move can change the cell and balance of just one player'
);
select throws_ok($$update private.participants set cell = -1, coins = 200 where telegram_id = 5000000001$$,
  '23514', null, 'A negative cell invalidates the entire move');
select results_eq($$select coins, cell from private.participants where telegram_id = 5000000001$$,
  $$values (100, 19)$$, 'An invalid move leaves both values unchanged');

select throws_ok($$update private.participants set role = 'admin' where telegram_id = 5000000001$$,
  '23514', null, 'Changing roles cannot silently discard progress');
update private.participants set role = 'admin', coins = 0, cell = 0 where telegram_id = 5000000001;
select results_eq($$select role::text, coins, cell from private.participants where telegram_id = 5000000001$$,
  $$values ('admin', 0, 0)$$, 'A player can become an admin with an explicit reset');
update private.participants set role = 'player' where telegram_id = 5000000001;
select results_eq($$select role::text, coins, cell from private.participants where telegram_id = 5000000001$$,
  $$values ('player', 0, 0)$$, 'An admin returning as a player starts from scratch');
delete from private.participants where telegram_id = 5000000002;
insert into private.participants (telegram_id) values (5000000002);
select results_eq($$select coins, cell from private.participants where telegram_id = 5000000002$$,
  $$values (0, 0)$$, 'Removing and re-adding a participant resets progress');

set local role anon;
select throws_ok($$update private.participants set cell = 10$$,
  '42501', null, 'Anonymous users cannot move players');
select throws_ok($$delete from private.participants$$,
  '42501', null, 'Anonymous users cannot remove participants');

set local role authenticated;
select throws_ok($$update private.participants set cell = 10$$,
  '42501', null, 'Signed-in clients cannot move players directly');

select * from finish();
rollback;
