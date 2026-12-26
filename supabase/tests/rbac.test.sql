BEGIN;
SELECT plan(3);

SELECT is_empty($$SELECT UNNEST(ENUM_RANGE(NULL::private.app_role))$$, 'There are no application roles');
SELECT is_empty($$SELECT UNNEST(ENUM_RANGE(NULL::private.app_permission))$$, 'There are no application permissions');

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-a000-000000000001"}';
SELECT throws_ok($$INSERT INTO private.user_roles VALUES ('00000000-0000-4000-a000-000000000001', 'admin')$$,
  '42501', NULL, 'Signed-in users cannot grant themselves a role');

SELECT * FROM finish();
ROLLBACK;
