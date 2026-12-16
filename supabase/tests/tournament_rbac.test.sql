begin;
select plan(33);

insert into auth.users (id) values
  ('00000000-0000-4000-a000-000000000001'),
  ('00000000-0000-4000-a000-000000000002');
insert into auth.identities (user_id, provider_id, provider, identity_data) values
  ('00000000-0000-4000-a000-000000000001', 'a', 'custom:telegram',
   '{"sub":"a","custom_claims":{"id":5000000001}}'),
  ('00000000-0000-4000-a000-000000000002', 'b', 'custom:telegram',
   '{"sub":"b","custom_claims":{"id":5000000002}}');
insert into private.telegram_whitelist (telegram_id) values (5000000001), (5000000002);

select enum_has_labels('private', 'tournament_role', array['player'],
  'Player is the only tournament role');
select col_is_pk('private', 'user_roles', array['user_id', 'role']::name[],
  'Each assignment is identified by both the account and the role');
select results_eq($$select role::text, permission::text from private.role_permissions$$,
  $$values ('player', 'game.play')$$, 'Only the player permission is seeded');
select is_empty($$select * from private.user_roles$$,
  'Creating an account and adding its Telegram ID grants no role');
select throws_ok($$insert into private.user_roles values (gen_random_uuid(), 'player')$$,
  '23503', null, 'A role must belong to an Auth user');
select throws_ok($$insert into private.role_permissions values ('player', 'game.play')$$,
  '23505', null, 'A role cannot receive a permission twice');

set local role anon;
select throws_ok($$select public.authorize('game.play')$$,
  '42501', null, 'Anonymous users cannot call authorize');
select throws_ok($$select public.get_me()$$,
  '42501', null, 'Anonymous users cannot call get_me');
select throws_ok($$select * from private.user_roles$$,
  '42501', null, 'Anonymous users cannot read assignments');
select throws_ok($$insert into private.role_permissions values ('player', 'game.play')$$,
  '42501', null, 'Anonymous users cannot grant permissions');

set local role authenticated;
select ok(not public.authorize('game.play'), 'A missing user ID grants nothing');
select is(public.get_me(), '{"id":null,"roles":[],"permissions":[]}'::jsonb,
  'A missing subject returns a null ID and empty lists');
set local request.jwt.claims = '{"sub":"00000000-0000-4000-a000-000000000001","user_roles":["player"],"user_metadata":{"user_roles":["player"]}}';
select ok(public.has_tournament_access() and not public.authorize('game.play'),
  'Site access, stale claims and editable metadata do not authorize play');
select is(public.get_me(),
  '{"id":"00000000-0000-4000-a000-000000000001","roles":[],"permissions":[]}'::jsonb,
  'Token role claims do not appear in the permission snapshot');
select throws_ok($$insert into private.user_roles values ('00000000-0000-4000-a000-000000000001', 'player')$$,
  '42501', null, 'Signed-in users cannot grant themselves a role');
select throws_ok($$select * from private.role_permissions$$,
  '42501', null, 'Signed-in users cannot read permission mappings directly');
select throws_ok($$delete from private.role_permissions$$,
  '42501', null, 'Signed-in users cannot change permission mappings');
reset role;

insert into private.user_roles values ('00000000-0000-4000-a000-000000000001', 'player');
select throws_ok($$insert into private.user_roles values ('00000000-0000-4000-a000-000000000001', 'player')$$,
  '23505', null, 'An account cannot receive the same role twice');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-a000-000000000002"}';
select ok(public.has_tournament_access() and not public.authorize('game.play'),
  'Another whitelisted account cannot use the role of the first user');
select is(public.get_me(),
  '{"id":"00000000-0000-4000-a000-000000000002","roles":[],"permissions":[]}'::jsonb,
  'A second caller sees only their own Auth UUID and assignments');

-- Keep the same claims while changing the underlying grants.
set local request.jwt.claims = '{"sub":"00000000-0000-4000-a000-000000000001"}';
select ok(public.authorize('game.play'), 'A player can play without custom JWT claims');
select is(public.get_me(),
  '{"id":"00000000-0000-4000-a000-000000000001","roles":["player"],"permissions":["game.play"]}'::jsonb,
  'get_me returns exactly the caller ID, assigned roles and permissions');
select ok(not public.authorize(null), 'A missing permission is denied');
select throws_ok($$select * from private.user_roles$$,
  '42501', null, 'Even players cannot enumerate user roles');
select throws_ok($$update private.user_roles set role = 'player'$$,
  '42501', null, 'Players cannot edit role assignments');
reset role;

delete from private.role_permissions where permission = 'game.play';
set local role authenticated;
select ok(not public.authorize('game.play'), 'Permission removal applies to the same token');
select is(public.get_me(),
  '{"id":"00000000-0000-4000-a000-000000000001","roles":["player"],"permissions":[]}'::jsonb,
  'A role stays visible when it grants no permissions');
reset role;

insert into private.role_permissions values ('player', 'game.play');
delete from private.user_roles where user_id = '00000000-0000-4000-a000-000000000001';
set local role authenticated;
select ok(not public.authorize('game.play'), 'Role removal denies play in the same session');
select is(public.get_me(),
  '{"id":"00000000-0000-4000-a000-000000000001","roles":[],"permissions":[]}'::jsonb,
  'Role removal clears effective permissions immediately');
reset role;

insert into private.user_roles values ('00000000-0000-4000-a000-000000000001', 'player');
set local role authenticated;
select ok(public.authorize('game.play'), 'Reassignment restores play in the same session');
reset role;

delete from private.telegram_whitelist where telegram_id = 5000000001;
set local role authenticated;
select ok(not public.authorize('game.play'), 'Whitelist removal blocks an assigned player');
select is(public.get_me(),
  '{"id":"00000000-0000-4000-a000-000000000001","roles":[],"permissions":[]}'::jsonb,
  'Unlisted users still see their own Auth UUID but no roles or permissions');
reset role;

delete from auth.users where id = '00000000-0000-4000-a000-000000000001';
select is_empty($$select * from private.user_roles$$, 'Deleting an Auth user clears their roles');

select * from finish();
rollback;
