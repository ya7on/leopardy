BEGIN;
SELECT plan(14);
SET LOCAL TIME ZONE 'Asia/Tbilisi';

INSERT INTO auth.users (id) VALUES ('00000000-0000-4000-a000-000000000001');
INSERT INTO public.games (id, starts_at) VALUES
  ('10000000-0000-4000-a000-000000000001', NOW()),
  ('10000000-0000-4000-a000-000000000002', NOW());
INSERT INTO public.players (id, game_id, user_id) VALUES
  ('20000000-0000-4000-a000-000000000001', '10000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000001'),
  ('20000000-0000-4000-a000-000000000002', '10000000-0000-4000-a000-000000000002', '00000000-0000-4000-a000-000000000001');
INSERT INTO public.dice_rolls (id, min, max, value) VALUES
  ('30000000-0000-4000-a000-000000000001', 1, 6, 4),
  ('30000000-0000-4000-a000-000000000002', 1, 6, 6),
  ('30000000-0000-4000-a000-000000000003', 1, 6, 2);

SELECT col_is_pk('public', 'player_movements', 'id', 'Each movement has its own primary key');
SELECT col_type_is('public', 'player_movements', 'id', 'uuid', 'Movement IDs are UUIDs');
WITH moved AS (
  INSERT INTO public.player_movements (player_id, dice_roll_id)
  VALUES ('20000000-0000-4000-a000-000000000001', '30000000-0000-4000-a000-000000000001')
  RETURNING id, created_at
)
SELECT ok(id IS NOT NULL AND created_at = NOW(), 'A movement gets an ID and timestamp') FROM moved;

UPDATE public.player_movements SET created_at = '2026-12-17 23:59:59+00'
WHERE player_id = '20000000-0000-4000-a000-000000000001';
SELECT throws_ok($$
  INSERT INTO public.player_movements (player_id, dice_roll_id, created_at)
  VALUES ('20000000-0000-4000-a000-000000000001', '30000000-0000-4000-a000-000000000002', '2026-12-17 00:00:00+00')
$$, '23505', NULL, 'Different local dates within one UTC day still conflict');
SELECT lives_ok($$
  INSERT INTO public.player_movements (player_id, dice_roll_id, created_at)
  VALUES ('20000000-0000-4000-a000-000000000001', '30000000-0000-4000-a000-000000000002', '2026-12-18 00:00:00+00')
$$, 'The same player can move again at UTC midnight on the same local date');
SELECT lives_ok($$
  INSERT INTO public.player_movements (player_id, dice_roll_id, created_at)
  VALUES ('20000000-0000-4000-a000-000000000002', '30000000-0000-4000-a000-000000000003', '2026-12-18 00:00:00+00')
$$, 'The same user can move in another game on the same UTC day');
SELECT results_eq($$
  SELECT r.value FROM public.player_movements AS m
  JOIN public.dice_rolls AS r ON r.id = m.dice_roll_id
  WHERE m.player_id = '20000000-0000-4000-a000-000000000001'
  ORDER BY m.created_at
$$, $$VALUES (4), (6)$$, 'A player history contains only rolls linked to that player');

SELECT throws_ok($$
  INSERT INTO public.player_movements (dice_roll_id) VALUES ('30000000-0000-4000-a000-000000000001')
$$, '23502', NULL, 'A movement requires a player');
SELECT throws_ok($$
  INSERT INTO public.player_movements (player_id) VALUES ('20000000-0000-4000-a000-000000000001')
$$, '23502', NULL, 'A movement requires a roll');
SELECT throws_ok($$
  INSERT INTO public.player_movements (player_id, dice_roll_id, created_at)
  VALUES ('20000000-0000-4000-a000-000000000001', '30000000-0000-4000-a000-000000000001', NULL)
$$, '23502', NULL, 'A movement requires a creation time');
SELECT throws_ok($$
  INSERT INTO public.player_movements (player_id, dice_roll_id)
  VALUES (gen_random_uuid(), '30000000-0000-4000-a000-000000000001')
$$, '23503', NULL, 'A movement requires an existing player');
SELECT throws_ok($$
  INSERT INTO public.player_movements (player_id, dice_roll_id, created_at)
  VALUES ('20000000-0000-4000-a000-000000000001', gen_random_uuid(), '2026-12-19 00:00:00+00')
$$, '23503', NULL, 'A movement requires an existing roll');

SELECT table_privs_are('public', 'player_movements', 'anon', ARRAY[]::TEXT[],
  'Anonymous users have no direct access to movements');
SELECT table_privs_are('public', 'player_movements', 'authenticated', ARRAY[]::TEXT[],
  'Signed-in users have no direct access to movements');

SELECT * FROM finish();
ROLLBACK;
