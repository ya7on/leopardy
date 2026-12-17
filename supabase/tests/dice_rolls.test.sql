BEGIN;
SELECT plan(11);

INSERT INTO auth.users (id) VALUES ('00000000-0000-4000-a000-000000000001');
INSERT INTO public.games (id, starts_at) VALUES
  ('10000000-0000-4000-a000-000000000001', NOW()),
  ('10000000-0000-4000-a000-000000000002', NOW());
INSERT INTO public.players (game_id, user_id) VALUES
  ('10000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000001'),
  ('10000000-0000-4000-a000-000000000002', '00000000-0000-4000-a000-000000000001');

SELECT col_is_pk('public', 'dice_rolls', 'id', 'Each roll has its own primary key');
SELECT col_type_is('public', 'dice_rolls', 'value', 'integer', 'Roll values are integers');

WITH rolls AS (
  INSERT INTO public.dice_rolls (player_id, value)
  SELECT p.id, 4 FROM public.players p
  CROSS JOIN generate_series(1, 2)
  WHERE p.game_id = '10000000-0000-4000-a000-000000000001'
  RETURNING id, created_at
)
SELECT ok(COUNT(DISTINCT id) = 2 AND COUNT(*) FILTER (WHERE created_at = NOW()) = 2,
  'Repeated results get distinct IDs and a default roll time') FROM rolls;

INSERT INTO public.dice_rolls (player_id, value)
SELECT id, 6 FROM public.players WHERE game_id = '10000000-0000-4000-a000-000000000002';
SELECT results_eq($$
  SELECT p.game_id, r.value FROM public.dice_rolls r
  JOIN public.players p ON p.id = r.player_id
  WHERE p.user_id = '00000000-0000-4000-a000-000000000001'
  ORDER BY p.game_id
$$, $$VALUES
  ('10000000-0000-4000-a000-000000000001'::UUID, 4),
  ('10000000-0000-4000-a000-000000000001'::UUID, 4),
  ('10000000-0000-4000-a000-000000000002'::UUID, 6)
$$, 'The same user has a separate roll history in each game');

SELECT throws_ok($$INSERT INTO public.dice_rolls (value) VALUES (1)$$,
  '23502', NULL, 'A roll requires a player');
SELECT throws_ok($$
  INSERT INTO public.dice_rolls (player_id, value)
  VALUES ('00000000-0000-4000-a000-000000000001', 1)
$$, '23503', NULL, 'An Auth user ID cannot substitute for a player ID');
SELECT throws_ok($$INSERT INTO public.dice_rolls (player_id) SELECT id FROM public.players$$,
  '23502', NULL, 'A roll requires a value');
SELECT throws_ok($$
  INSERT INTO public.dice_rolls (player_id, value, created_at) SELECT id, 1, NULL FROM public.players
$$, '23502', NULL, 'A roll requires a creation time');
SELECT throws_ok($$
  DELETE FROM public.players WHERE game_id = '10000000-0000-4000-a000-000000000001'
$$, '23503', NULL, 'A player with recorded rolls cannot be deleted');

SELECT table_privs_are('public', 'dice_rolls', 'anon', ARRAY[]::TEXT[],
  'Anonymous users have no direct access to dice rolls');
SELECT table_privs_are('public', 'dice_rolls', 'authenticated', ARRAY[]::TEXT[],
  'Signed-in users have no direct access to dice rolls');

SELECT * FROM finish();
ROLLBACK;
