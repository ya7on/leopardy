BEGIN;
SELECT plan(3);

INSERT INTO auth.users (id, raw_user_meta_data) VALUES
  ('00000000-0000-4000-a000-000000000001', '{"username":"Leo"}'),
  ('00000000-0000-4000-a000-000000000002', '{"username":"Max"}');

SELECT results_eq($$SELECT role::TEXT, permission::TEXT FROM private.role_permissions$$,
  $$VALUES ('player', 'game.play')$$, 'Only the player permission is seeded');

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-a000-000000000001"}';
SELECT throws_ok($$INSERT INTO private.user_roles VALUES ('00000000-0000-4000-a000-000000000001', 'player')$$,
  '42501', NULL, 'Signed-in users cannot grant themselves a role');
RESET ROLE;

INSERT INTO private.user_roles VALUES
  ('00000000-0000-4000-a000-000000000001', 'player'),
  ('00000000-0000-4000-a000-000000000002', 'player');

DELETE FROM auth.users WHERE id = '00000000-0000-4000-a000-000000000001';
SELECT results_eq($$
  SELECT user_id, role::TEXT FROM private.user_roles
  WHERE user_id IN ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000002')
$$, $$VALUES ('00000000-0000-4000-a000-000000000002'::UUID, 'player')$$,
  'Deleting an account removes only its own roles');

SELECT * FROM finish();
ROLLBACK;
