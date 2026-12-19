BEGIN;
SELECT plan(3);

SELECT is_empty($$SELECT 1 FROM private.user_roles$$, 'No roles are assigned by default');
SELECT is_empty($$SELECT 1 FROM private.role_permissions$$, 'No permissions are granted by default');

SET LOCAL ROLE authenticated;
SELECT throws_ok($$INSERT INTO private.user_roles DEFAULT VALUES$$,
  '42501', NULL, 'Signed-in users cannot grant themselves a role');

SELECT * FROM finish();
ROLLBACK;
