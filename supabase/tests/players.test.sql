BEGIN;
SELECT plan(14);

INSERT INTO auth.users (id) VALUES
  ('00000000-0000-4000-a000-000000000001'),
  ('00000000-0000-4000-a000-000000000002');
INSERT INTO public.games (id, starts_at) VALUES
  ('10000000-0000-4000-a000-000000000001', NOW()),
  ('10000000-0000-4000-a000-000000000002', NOW());

INSERT INTO public.players (game_id, user_id) VALUES
  ('10000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000001'),
  ('10000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000002'),
  ('10000000-0000-4000-a000-000000000002', '00000000-0000-4000-a000-000000000001');

SELECT col_is_pk('public', 'players', ARRAY['game_id', 'user_id']::NAME[],
  'A player is identified by game and user');
SELECT results_eq($$
  SELECT position, coins, created_at, updated_at FROM public.players
  WHERE game_id = '10000000-0000-4000-a000-000000000001'
    AND user_id = '00000000-0000-4000-a000-000000000001'
$$, $$VALUES (0, 0, NOW(), NOW())$$, 'Joining sets both timestamps and starts the player at zero');

SELECT throws_ok($$
  INSERT INTO public.players (game_id, user_id)
  VALUES ('10000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000001')
$$, '23505', NULL, 'A user cannot join the same game twice');
SELECT throws_ok($$
  INSERT INTO public.players (game_id, user_id)
  VALUES (gen_random_uuid(), '00000000-0000-4000-a000-000000000001')
$$, '23503', NULL, 'A player needs an existing game');
SELECT throws_ok($$
  INSERT INTO public.players (game_id, user_id)
  VALUES ('10000000-0000-4000-a000-000000000001', gen_random_uuid())
$$, '23503', NULL, 'A player needs an existing Auth user');

UPDATE public.players SET position = 7, coins = 12, updated_at = NOW()
WHERE game_id = '10000000-0000-4000-a000-000000000001'
  AND user_id = '00000000-0000-4000-a000-000000000001';
SELECT results_eq($$
  SELECT position, coins FROM public.players
  WHERE game_id IN ('10000000-0000-4000-a000-000000000001', '10000000-0000-4000-a000-000000000002')
  ORDER BY game_id, user_id
$$, $$VALUES (7, 12), (0, 0), (0, 0)$$, 'Progress is independent across games and users');

SELECT throws_ok($$UPDATE public.players SET position = -1$$,
  '23514', NULL, 'A player cannot move before the first cell');
SELECT throws_ok($$UPDATE public.players SET coins = -1$$,
  '23514', NULL, 'A player cannot have a negative balance');
SELECT throws_ok($$UPDATE public.players SET position = NULL$$,
  '23502', NULL, 'A position is required');
SELECT throws_ok($$UPDATE public.players SET coins = NULL$$,
  '23502', NULL, 'A balance is required');
SELECT throws_ok($$UPDATE public.players SET created_at = NULL$$,
  '23502', NULL, 'A join time is required');
SELECT throws_ok($$UPDATE public.players SET updated_at = NULL$$,
  '23502', NULL, 'A player needs an update time');

SELECT table_privs_are('public', 'players', 'anon', ARRAY[]::TEXT[],
  'Anonymous users have no direct access to players');
SELECT table_privs_are('public', 'players', 'authenticated', ARRAY[]::TEXT[],
  'Signed-in users have no direct access to players');

SELECT * FROM finish();
ROLLBACK;
