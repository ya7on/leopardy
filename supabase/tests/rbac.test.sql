BEGIN;
SELECT plan(5);

SELECT enum_has_labels('private', 'app_role', ARRAY['admin']);
SELECT enum_has_labels('private', 'app_permission', ARRAY['board.manage', 'item.manage']);

INSERT INTO auth.users (id, raw_user_meta_data) VALUES
  ('00000000-0000-4000-a000-000000000001', '{"display_name":"Leo"}'),
  ('00000000-0000-4000-a000-000000000002', '{"display_name":"Max"}');

SELECT results_eq($$SELECT role::TEXT, permission::TEXT FROM private.role_permissions ORDER BY permission$$,
  $$VALUES ('admin', 'board.manage'), ('admin', 'item.manage')$$, 'The admin role has both management permissions');

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-a000-000000000001"}';
SELECT throws_ok($$INSERT INTO private.user_roles VALUES ('00000000-0000-4000-a000-000000000001', 'admin')$$,
  '42501', NULL, 'Signed-in users cannot grant themselves a role');
RESET ROLE;

INSERT INTO private.user_roles VALUES
  ('00000000-0000-4000-a000-000000000001', 'admin'),
  ('00000000-0000-4000-a000-000000000002', 'admin');

DELETE FROM auth.users WHERE id = '00000000-0000-4000-a000-000000000001';
SELECT results_eq($$
  SELECT user_id, role::TEXT FROM private.user_roles
  WHERE user_id IN ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000002')
$$, $$VALUES ('00000000-0000-4000-a000-000000000002'::UUID, 'admin')$$,
  'Deleting an account removes only its own roles');

SELECT * FROM finish();
ROLLBACK;
