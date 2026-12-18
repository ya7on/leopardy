BEGIN;
SELECT plan(6);

INSERT INTO auth.users (id) VALUES
  ('00000000-0000-4000-a000-000000000001'),
  ('00000000-0000-4000-a000-000000000002');

SELECT results_eq($$SELECT role::TEXT, permission::TEXT FROM private.role_permissions$$,
  $$VALUES ('player', 'game.play')$$, 'Only the player permission is seeded');
SELECT throws_ok($$INSERT INTO private.role_permissions VALUES ('player', 'game.play')$$,
  '23505', NULL, 'A role cannot receive a permission twice');
SELECT throws_ok($$INSERT INTO private.user_roles VALUES (gen_random_uuid(), 'player')$$,
  '23503', NULL, 'A role must belong to an Auth user');

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-a000-000000000001"}';
SELECT throws_ok($$INSERT INTO private.user_roles VALUES ('00000000-0000-4000-a000-000000000001', 'player')$$,
  '42501', NULL, 'Signed-in users cannot grant themselves a role');
RESET ROLE;

INSERT INTO private.user_roles VALUES
  ('00000000-0000-4000-a000-000000000001', 'player'),
  ('00000000-0000-4000-a000-000000000002', 'player');
SELECT throws_ok($$INSERT INTO private.user_roles VALUES ('00000000-0000-4000-a000-000000000001', 'player')$$,
  '23505', NULL, 'An account cannot receive the same role twice');

DELETE FROM auth.users WHERE id = '00000000-0000-4000-a000-000000000001';
SELECT results_eq($$
  SELECT user_id, role::TEXT FROM private.user_roles
  WHERE user_id IN ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000002')
$$, $$VALUES ('00000000-0000-4000-a000-000000000002'::UUID, 'player')$$,
  'Deleting an account removes only its own roles');

SELECT * FROM finish();
ROLLBACK;
