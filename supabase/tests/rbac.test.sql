BEGIN;
SELECT plan(36);

-- Keep an unrelated assignment throughout the account lifecycle tests.
INSERT INTO auth.users (id) VALUES ('00000000-0000-4000-a000-000000000099');
INSERT INTO private.user_roles VALUES ('00000000-0000-4000-a000-000000000099', 'player');

INSERT INTO auth.users (id) VALUES
  ('00000000-0000-4000-a000-000000000001'),
  ('00000000-0000-4000-a000-000000000002');
INSERT INTO auth.identities (user_id, provider_id, provider, identity_data) VALUES
  ('00000000-0000-4000-a000-000000000001', 'a', 'custom:telegram',
   '{"sub":"a","custom_claims":{"id":5000000001}}'),
  ('00000000-0000-4000-a000-000000000002', 'b', 'custom:telegram',
   '{"sub":"b","custom_claims":{"id":5000000002}}');
INSERT INTO private.telegram_whitelist (telegram_id) VALUES (5000000001), (5000000002);

SELECT columns_are('private', 'telegram_whitelist', ARRAY['telegram_id'],
  'The whitelist stores only Telegram IDs');
SELECT table_privs_are('private', 'user_roles', 'authenticated', ARRAY['SELECT'],
  'Signed-in users only have SELECT on user_roles');
SELECT table_privs_are('private', 'role_permissions', 'authenticated', ARRAY['SELECT'],
  'Signed-in users only have SELECT on role_permissions');
SELECT enum_has_labels('private', 'app_permission', ARRAY['game.play'],
  'The only app permission is game.play');
SELECT enum_has_labels('private', 'app_role', ARRAY['player'],
  'Player is the only app role');
SELECT col_is_pk('private', 'user_roles', ARRAY['user_id', 'role']::NAME[],
  'Each assignment is identified by both the account and the role');
SELECT results_eq($$SELECT role::TEXT, permission::TEXT FROM private.role_permissions$$,
  $$VALUES ('player', 'game.play')$$, 'Only the player permission is seeded');
SELECT is_empty($$
  SELECT 1 FROM private.user_roles
  WHERE user_id IN ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000002')
$$,
  'Creating an account and adding its Telegram ID grants no role');
SELECT throws_ok($$INSERT INTO private.user_roles VALUES (gen_random_uuid(), 'player')$$,
  '23503', NULL, 'A role must belong to an Auth user');
SELECT throws_ok($$INSERT INTO private.role_permissions VALUES ('player', 'game.play')$$,
  '23505', NULL, 'A role cannot receive a permission twice');

SET LOCAL ROLE anon;
SELECT throws_ok($$SELECT * FROM private.role_permissions$$,
  '42501', NULL, 'Anonymous users cannot read permission mappings');
SELECT throws_ok($$SELECT * FROM private.user_roles$$,
  '42501', NULL, 'Anonymous users cannot read assignments');
SELECT throws_ok($$INSERT INTO private.role_permissions VALUES ('player', 'game.play')$$,
  '42501', NULL, 'Anonymous users cannot grant permissions');

SET LOCAL ROLE authenticated;
SELECT is_empty($$SELECT * FROM private.user_roles$$,
  'A missing subject returns no assignments');
SELECT is_empty($$SELECT * FROM private.role_permissions$$,
  'A missing subject returns no permissions');
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-a000-000000000001","user_roles":["player"],"user_metadata":{"user_roles":["player"]}}';
SELECT is_empty($$SELECT * FROM private.user_roles$$,
  'Token role claims cannot substitute for an assignment');
SELECT throws_ok($$INSERT INTO private.user_roles VALUES ('00000000-0000-4000-a000-000000000001', 'player')$$,
  '42501', NULL, 'Signed-in users cannot grant themselves a role');
SELECT is_empty($$SELECT * FROM private.role_permissions$$,
  'Token role claims cannot grant permissions');
SELECT throws_ok($$DELETE FROM private.role_permissions$$,
  '42501', NULL, 'Signed-in users cannot change permission mappings');
RESET ROLE;

INSERT INTO private.user_roles VALUES ('00000000-0000-4000-a000-000000000001', 'player');
SELECT throws_ok($$INSERT INTO private.user_roles VALUES ('00000000-0000-4000-a000-000000000001', 'player')$$,
  '23505', NULL, 'An account cannot receive the same role twice');

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-a000-000000000002"}';
SELECT is_empty($$SELECT * FROM private.user_roles$$,
  'A second caller cannot see assignments for the first account');
SELECT is_empty($$SELECT * FROM private.role_permissions$$,
  'A second caller cannot see permissions for the first account');

-- Keep the same claims while changing the underlying grants.
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-a000-000000000001"}';
SELECT results_eq($$SELECT user_id, role::TEXT FROM private.user_roles$$,
  $$VALUES ('00000000-0000-4000-a000-000000000001'::UUID, 'player')$$,
  'The player sees only their own assignment');
SELECT results_eq($$SELECT role::TEXT, permission::TEXT FROM private.role_permissions$$,
  $$VALUES ('player', 'game.play')$$, 'The player sees the permission for their role');
SELECT throws_ok($$UPDATE private.user_roles SET role = 'player'$$,
  '42501', NULL, 'Players cannot edit role assignments');
SELECT throws_ok($$DELETE FROM private.role_permissions$$,
  '42501', NULL, 'Players cannot revoke permissions they can read');
RESET ROLE;

DELETE FROM private.role_permissions WHERE permission = 'game.play';
SET LOCAL ROLE authenticated;
SELECT results_eq($$SELECT role::TEXT FROM private.user_roles$$, $$VALUES ('player')$$,
  'A role stays visible when it grants no permissions');
SELECT is_empty($$SELECT * FROM private.role_permissions$$,
  'Removing a permission takes effect in the same session');
RESET ROLE;

INSERT INTO private.role_permissions VALUES ('player', 'game.play');
DELETE FROM private.user_roles WHERE user_id = '00000000-0000-4000-a000-000000000001';
SET LOCAL ROLE authenticated;
SELECT is_empty($$SELECT * FROM private.role_permissions$$,
  'Role removal clears effective permissions immediately');
RESET ROLE;

INSERT INTO private.user_roles VALUES ('00000000-0000-4000-a000-000000000001', 'player');
SET LOCAL ROLE authenticated;
SELECT results_eq($$SELECT role::TEXT, permission::TEXT FROM private.role_permissions$$,
  $$VALUES ('player', 'game.play')$$, 'Reassignment restores permissions in the same session');
SELECT ok(public.has_tournament_access(), 'The listed player has site access');
RESET ROLE;

DELETE FROM private.telegram_whitelist WHERE telegram_id = 5000000001;
SET LOCAL ROLE authenticated;
SELECT ok(NOT public.has_tournament_access(), 'Whitelist removal revokes site access');
SELECT results_eq($$SELECT user_id, role::TEXT FROM private.user_roles$$,
  $$VALUES ('00000000-0000-4000-a000-000000000001'::UUID, 'player')$$,
  'An unlisted player still sees only their own assignment');
SELECT results_eq($$SELECT role::TEXT, permission::TEXT FROM private.role_permissions$$,
  $$VALUES ('player', 'game.play')$$, 'Whitelist removal preserves permission visibility');
RESET ROLE;

DELETE FROM auth.users WHERE id = '00000000-0000-4000-a000-000000000001';
SELECT is_empty($$
  SELECT 1 FROM private.user_roles WHERE user_id = '00000000-0000-4000-a000-000000000001'
$$, 'Deleting an Auth user clears their roles');
SELECT results_eq($$
  SELECT role::TEXT FROM private.user_roles WHERE user_id = '00000000-0000-4000-a000-000000000099'
$$, $$VALUES ('player')$$, 'Deleting one account preserves another player''s role');

SELECT * FROM finish();
ROLLBACK;
