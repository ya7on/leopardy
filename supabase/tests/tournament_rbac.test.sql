begin;
select plan(32);

-- Keep an unrelated assignment throughout the account lifecycle tests.
insert into auth.users (id) values ('00000000-0000-4000-a000-000000000099');
insert into private.user_roles values ('00000000-0000-4000-a000-000000000099', 'player');

insert into auth.users (id) values
  ('00000000-0000-4000-a000-000000000001'),
  ('00000000-0000-4000-a000-000000000002');
insert into auth.identities (user_id, provider_id, provider, identity_data) values
  ('00000000-0000-4000-a000-000000000001', 'a', 'custom:telegram',
   '{"sub":"a","custom_claims":{"id":5000000001}}'),
  ('00000000-0000-4000-a000-000000000002', 'b', 'custom:telegram',
   '{"sub":"b","custom_claims":{"id":5000000002}}');
insert into private.telegram_whitelist (telegram_id) values (5000000001), (5000000002);

select columns_are('private', 'telegram_whitelist', array['telegram_id'],
  'The whitelist stores only Telegram IDs');
select enum_has_labels('private', 'tournament_permission', array['game.play'],
  'The only tournament permission is game.play');
select enum_has_labels('private', 'tournament_role', array['player'],
  'Player is the only tournament role');
select col_is_pk('private', 'user_roles', array['user_id', 'role']::name[],
  'Each assignment is identified by both the account and the role');
select results_eq($$select role::text, permission::text from private.role_permissions$$,
  $$values ('player', 'game.play')$$, 'Only the player permission is seeded');
select is_empty($$
  select 1 from private.user_roles
  where user_id in ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000002')
$$,
  'Creating an account and adding its Telegram ID grants no role');
select throws_ok($$insert into private.user_roles values (gen_random_uuid(), 'player')$$,
  '23503', null, 'A role must belong to an Auth user');
select throws_ok($$insert into private.role_permissions values ('player', 'game.play')$$,
  '23505', null, 'A role cannot receive a permission twice');

set local role anon;
select throws_ok($$select * from private.role_permissions$$,
  '42501', null, 'Anonymous users cannot read permission mappings');
select throws_ok($$select * from private.user_roles$$,
  '42501', null, 'Anonymous users cannot read assignments');
select throws_ok($$insert into private.role_permissions values ('player', 'game.play')$$,
  '42501', null, 'Anonymous users cannot grant permissions');

set local role authenticated;
select is_empty($$select * from private.user_roles$$,
  'A missing subject returns no assignments');
select is_empty($$select * from private.role_permissions$$,
  'A missing subject returns no permissions');
set local request.jwt.claims = '{"sub":"00000000-0000-4000-a000-000000000001","user_roles":["player"],"user_metadata":{"user_roles":["player"]}}';
select is_empty($$select * from private.user_roles$$,
  'Token role claims cannot substitute for an assignment');
select throws_ok($$insert into private.user_roles values ('00000000-0000-4000-a000-000000000001', 'player')$$,
  '42501', null, 'Signed-in users cannot grant themselves a role');
select is_empty($$select * from private.role_permissions$$,
  'Token role claims cannot grant permissions');
select throws_ok($$delete from private.role_permissions$$,
  '42501', null, 'Signed-in users cannot change permission mappings');
reset role;

insert into private.user_roles values ('00000000-0000-4000-a000-000000000001', 'player');
select throws_ok($$insert into private.user_roles values ('00000000-0000-4000-a000-000000000001', 'player')$$,
  '23505', null, 'An account cannot receive the same role twice');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-a000-000000000002"}';
select is_empty($$select * from private.user_roles$$,
  'A second caller cannot see assignments for the first account');
select is_empty($$select * from private.role_permissions$$,
  'A second caller cannot see permissions for the first account');

-- Keep the same claims while changing the underlying grants.
set local request.jwt.claims = '{"sub":"00000000-0000-4000-a000-000000000001"}';
select results_eq($$select user_id, role::text from private.user_roles$$,
  $$values ('00000000-0000-4000-a000-000000000001'::uuid, 'player')$$,
  'The player sees only their own assignment');
select results_eq($$select role::text, permission::text from private.role_permissions$$,
  $$values ('player', 'game.play')$$, 'The player sees the permission for their role');
select throws_ok($$update private.user_roles set role = 'player'$$,
  '42501', null, 'Players cannot edit role assignments');
select throws_ok($$delete from private.role_permissions$$,
  '42501', null, 'Players cannot revoke permissions they can read');
reset role;

delete from private.role_permissions where permission = 'game.play';
set local role authenticated;
select results_eq($$select role::text from private.user_roles$$, $$values ('player')$$,
  'A role stays visible when it grants no permissions');
select is_empty($$select * from private.role_permissions$$,
  'Removing a permission takes effect in the same session');
reset role;

insert into private.role_permissions values ('player', 'game.play');
delete from private.user_roles where user_id = '00000000-0000-4000-a000-000000000001';
set local role authenticated;
select is_empty($$select * from private.role_permissions$$,
  'Role removal clears effective permissions immediately');
reset role;

insert into private.user_roles values ('00000000-0000-4000-a000-000000000001', 'player');
set local role authenticated;
select results_eq($$select role::text, permission::text from private.role_permissions$$,
  $$values ('player', 'game.play')$$, 'Reassignment restores permissions in the same session');
reset role;

delete from private.telegram_whitelist where telegram_id = 5000000001;
set local role authenticated;
select is_empty($$select * from private.user_roles$$,
  'Unlisted users see no assignments');
select is_empty($$select * from private.role_permissions$$,
  'Removing a player from the whitelist also hides permission mappings');
reset role;

delete from auth.users where id = '00000000-0000-4000-a000-000000000001';
select is_empty($$
  select 1 from private.user_roles where user_id = '00000000-0000-4000-a000-000000000001'
$$, 'Deleting an Auth user clears their roles');
select results_eq($$
  select role::text from private.user_roles where user_id = '00000000-0000-4000-a000-000000000099'
$$, $$values ('player')$$, 'Deleting one account preserves another player''s role');

select * from finish();
rollback;
