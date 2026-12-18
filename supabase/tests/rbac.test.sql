BEGIN;
SELECT plan(29);

-- Keep an unrelated assignment throughout the account lifecycle tests.
INSERT INTO auth.users (id) VALUES ('00000000-0000-4000-a000-000000000099');
INSERT INTO private.user_roles VALUES ('00000000-0000-4000-a000-000000000099', 'player');

INSERT INTO auth.users (id) VALUES
  ('00000000-0000-4000-a000-000000000001');
INSERT INTO auth.identities (user_id, provider_id, provider, identity_data) VALUES
  ('00000000-0000-4000-a000-000000000001', 'a', 'custom:telegram',
   '{"sub":"a","custom_claims":{"id":5000000001}}');
INSERT INTO private.telegram_whitelist (telegram_id) VALUES (5000000001);

SELECT columns_are('private', 'telegram_whitelist', ARRAY['telegram_id'],
  'The whitelist stores only Telegram IDs');
SELECT ok(
  NOT has_schema_privilege('anon', 'private', 'USAGE')
  AND NOT has_schema_privilege('authenticated', 'private', 'USAGE'),
  'API clients cannot use the private schema');
SELECT table_privs_are('private', 'user_roles', 'anon', ARRAY[]::TEXT[],
  'Anonymous users have no direct access to user_roles');
SELECT table_privs_are('private', 'role_permissions', 'anon', ARRAY[]::TEXT[],
  'Anonymous users have no direct access to role_permissions');
SELECT table_privs_are('private', 'user_roles', 'authenticated', ARRAY[]::TEXT[],
  'Signed-in users have no direct access to user_roles');
SELECT table_privs_are('private', 'role_permissions', 'authenticated', ARRAY[]::TEXT[],
  'Signed-in users have no direct access to role_permissions');
SELECT is_empty($$
  SELECT tablename FROM pg_tables
  WHERE schemaname = 'private' AND tablename IN ('user_roles', 'role_permissions') AND NOT rowsecurity
$$, 'Both RBAC tables keep RLS enabled');
SELECT is_empty($$
  SELECT policyname FROM pg_policies
  WHERE schemaname = 'private' AND tablename IN ('user_roles', 'role_permissions')
$$, 'Neither RBAC table has policies');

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
  WHERE user_id = '00000000-0000-4000-a000-000000000001'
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
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-a000-000000000001"}';
SELECT throws_ok($$INSERT INTO private.user_roles VALUES ('00000000-0000-4000-a000-000000000001', 'player')$$,
  '42501', NULL, 'Signed-in users cannot grant themselves a role');
RESET ROLE;

INSERT INTO private.user_roles VALUES ('00000000-0000-4000-a000-000000000001', 'player');
SELECT throws_ok($$INSERT INTO private.user_roles VALUES ('00000000-0000-4000-a000-000000000001', 'player')$$,
  '23505', NULL, 'An account cannot receive the same role twice');

SET LOCAL ROLE authenticated;
SELECT throws_ok($$SELECT * FROM private.user_roles$$,
  '42501', NULL, 'Players cannot directly read their own roles');
SELECT throws_ok($$SELECT * FROM private.role_permissions$$,
  '42501', NULL, 'Players cannot directly read their own permissions');
SELECT throws_ok($$UPDATE private.user_roles SET role = 'player'$$,
  '42501', NULL, 'Players cannot edit role assignments');
SELECT throws_ok($$DELETE FROM private.role_permissions$$,
  '42501', NULL, 'Players cannot revoke permissions');
SELECT ok(public.has_tournament_access(), 'The listed player has site access');
RESET ROLE;

DELETE FROM private.telegram_whitelist WHERE telegram_id = 5000000001;
SET LOCAL ROLE authenticated;
SELECT ok(NOT public.has_tournament_access(), 'Whitelist removal revokes site access');
RESET ROLE;
SELECT results_eq($$
  SELECT role::TEXT FROM private.user_roles WHERE user_id = '00000000-0000-4000-a000-000000000001'
$$, $$VALUES ('player')$$, 'Whitelist removal preserves the role assignment');

DELETE FROM auth.users WHERE id = '00000000-0000-4000-a000-000000000001';
SELECT is_empty($$
  SELECT 1 FROM private.user_roles WHERE user_id = '00000000-0000-4000-a000-000000000001'
$$, 'Deleting an Auth user clears their roles');
SELECT results_eq($$
  SELECT role::TEXT FROM private.user_roles WHERE user_id = '00000000-0000-4000-a000-000000000099'
$$, $$VALUES ('player')$$, 'Deleting one account preserves another player''s role');

SELECT * FROM finish();
ROLLBACK;
