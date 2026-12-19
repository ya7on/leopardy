BEGIN;
SELECT plan(35);
SET LOCAL TIME ZONE 'Asia/Tbilisi';

SELECT throws_ok($$INSERT INTO public.boards (name) VALUES (NULL)$$,
  '23502', NULL, 'A board requires a name');
WITH board AS (
  INSERT INTO public.boards (name) VALUES ('Test board') RETURNING id, created_at, updated_at
)
SELECT ok(
  id IS NOT NULL
  AND created_at BETWEEN STATEMENT_TIMESTAMP() AND CLOCK_TIMESTAMP()
  AND updated_at BETWEEN STATEMENT_TIMESTAMP() AND CLOCK_TIMESTAMP(),
  'A board gets an ID and timestamps at insertion'
)
FROM board;

SELECT throws_ok($$INSERT INTO public.items DEFAULT VALUES$$,
  '23502', NULL, 'An item requires a kind');
SELECT throws_ok($$INSERT INTO public.items (kind) VALUES ('unknown')$$,
  '22P02', NULL, 'An item cannot have an unknown kind');

SELECT fk_ok('public', 'inventory', 'player_id', 'public', 'players', 'id');
SELECT fk_ok('public', 'inventory', 'item_id', 'public', 'items', 'id');
SELECT fk_ok('public', 'item_events', 'event_id', 'public', 'game_events', 'id');
SELECT fk_ok('public', 'item_events', 'player_id', 'public', 'players', 'id');
SELECT fk_ok('public', 'item_events', 'item_id', 'public', 'items', 'id');
SELECT enum_has_labels('public', 'item_event_kind', ARRAY['add']);
SELECT throws_ok($$
  INSERT INTO public.item_events (event_id, player_id, item_id)
  VALUES (gen_random_uuid(), gen_random_uuid(), gen_random_uuid())
$$, '23502', NULL, 'An item event requires a kind');
SELECT throws_ok($$INSERT INTO public.item_events (kind) VALUES ('unknown')$$,
  '22P02', NULL, 'An item event cannot have an unknown kind');

INSERT INTO public.boards (id, name) VALUES ('40000000-0000-4000-a000-000000000001', 'Shared board');
SELECT throws_ok($$INSERT INTO public.games (starts_at) VALUES (NOW())$$,
  '23502', NULL, 'A game requires a board');
SELECT throws_ok($$
  INSERT INTO public.games (board_id, starts_at) VALUES ('40000000-0000-4000-a000-000000000002', NOW())
$$, '23503', NULL, 'A game must reference an existing board');
SELECT throws_ok($$
  INSERT INTO public.games (board_id, starts_at, finished_at)
  VALUES ('40000000-0000-4000-a000-000000000001', NOW(), NOW() - INTERVAL '1 second')
$$, '23514', NULL, 'A game cannot finish before it starts');

INSERT INTO auth.users (id) VALUES ('00000000-0000-4000-a000-000000000001');
INSERT INTO public.games (id, board_id, starts_at) VALUES
  ('10000000-0000-4000-a000-000000000001', '40000000-0000-4000-a000-000000000001', NOW()),
  ('10000000-0000-4000-a000-000000000002', '40000000-0000-4000-a000-000000000001', NOW() - INTERVAL '1 hour');
SELECT throws_ok($$DELETE FROM public.boards WHERE id = '40000000-0000-4000-a000-000000000001'$$,
  '23503', NULL, 'A board in use cannot be deleted');

INSERT INTO public.players (id, game_id, user_id) VALUES
  ('20000000-0000-4000-a000-000000000001', '10000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000001'),
  ('20000000-0000-4000-a000-000000000002', '10000000-0000-4000-a000-000000000002', '00000000-0000-4000-a000-000000000001');

SELECT results_eq($$
  SELECT position, coins FROM public.players WHERE user_id = '00000000-0000-4000-a000-000000000001'
$$, $$VALUES (0, 0), (0, 0)$$, 'Players start at zero in each game');
SELECT throws_ok($$
  INSERT INTO public.players (game_id, user_id)
  VALUES ('10000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000001')
$$, '23505', NULL, 'A user cannot join the same game twice');
SELECT throws_ok($$UPDATE public.players SET position = -1 WHERE id = '20000000-0000-4000-a000-000000000001'$$,
  '23514', NULL, 'A player cannot move before the first cell');
SELECT throws_ok($$UPDATE public.players SET coins = -1 WHERE id = '20000000-0000-4000-a000-000000000001'$$,
  '23514', NULL, 'A player cannot have a negative balance');

SELECT throws_ok($$INSERT INTO public.dice_rolls (min, max, value) VALUES (2, 5, 1)$$,
  '23514', NULL, 'A roll cannot fall below its minimum');
SELECT throws_ok($$INSERT INTO public.dice_rolls (min, max, value) VALUES (2, 5, 6)$$,
  '23514', NULL, 'A roll cannot exceed its maximum');
INSERT INTO public.dice_rolls (id, min, max, value) VALUES
  ('30000000-0000-4000-a000-000000000001', 1, 3, 1),
  ('30000000-0000-4000-a000-000000000002', 1, 3, 3),
  ('30000000-0000-4000-a000-000000000003', 1, 3, 2);

SELECT throws_ok($$
  INSERT INTO public.game_events DEFAULT VALUES
$$, '23502', NULL, 'An event requires a game');
SELECT throws_ok($$
  INSERT INTO public.game_events (game_id) VALUES ('10000000-0000-4000-a000-000000000003')
$$, '23503', NULL, 'An event must reference an existing game');
WITH created AS (
  INSERT INTO public.game_events (game_id) VALUES ('10000000-0000-4000-a000-000000000001')
  RETURNING id, created_at
)
SELECT ok(
  id IS NOT NULL AND created_at BETWEEN STATEMENT_TIMESTAMP() AND CLOCK_TIMESTAMP(),
  'An event gets an ID and creation time at insertion'
)
FROM created;

SELECT throws_ok($$
  INSERT INTO public.player_movements (player_id, dice_roll_id)
  VALUES ('20000000-0000-4000-a000-000000000001', '30000000-0000-4000-a000-000000000001')
$$, '23502', NULL, 'A movement requires an event');
SELECT throws_ok($$
  INSERT INTO public.player_movements (player_id, dice_roll_id, event_id)
  VALUES ('20000000-0000-4000-a000-000000000001', '30000000-0000-4000-a000-000000000001',
    '50000000-0000-4000-a000-000000000001')
$$, '23503', NULL, 'A movement must reference an existing event');

INSERT INTO public.game_events (id, game_id) VALUES
  ('50000000-0000-4000-a000-000000000001', '10000000-0000-4000-a000-000000000001'),
  ('50000000-0000-4000-a000-000000000002', '10000000-0000-4000-a000-000000000001'),
  ('50000000-0000-4000-a000-000000000003', '10000000-0000-4000-a000-000000000002');

SELECT throws_ok($$
  INSERT INTO public.item_events (event_id, kind, player_id, item_id)
  VALUES ('50000000-0000-4000-a000-000000000001', 'add',
    '20000000-0000-4000-a000-000000000001', '20000000-0000-4000-a000-000000000002')
$$, '23503', NULL, 'A player ID without a matching item cannot identify an item in an event');

INSERT INTO public.player_movements (player_id, dice_roll_id, event_id, created_at)
VALUES ('20000000-0000-4000-a000-000000000001', '30000000-0000-4000-a000-000000000001',
  '50000000-0000-4000-a000-000000000001', '2026-12-17 23:59:59+00');

SELECT throws_ok($$
  INSERT INTO public.player_movements (player_id, dice_roll_id, event_id, created_at)
  VALUES ('20000000-0000-4000-a000-000000000001', '30000000-0000-4000-a000-000000000002',
    '50000000-0000-4000-a000-000000000002', '2026-12-17 00:00:00+00')
$$, '23505', NULL, 'Different local dates within one UTC day still conflict');
SELECT lives_ok($$
  INSERT INTO public.player_movements (player_id, dice_roll_id, event_id, created_at)
  VALUES ('20000000-0000-4000-a000-000000000001', '30000000-0000-4000-a000-000000000002',
    '50000000-0000-4000-a000-000000000002', '2026-12-18 00:00:00+00')
$$, 'The same player can move again at UTC midnight on the same local date');
SELECT lives_ok($$
  INSERT INTO public.player_movements (player_id, dice_roll_id, event_id, created_at)
  VALUES ('20000000-0000-4000-a000-000000000002', '30000000-0000-4000-a000-000000000003',
    '50000000-0000-4000-a000-000000000003', '2026-12-18 00:00:00+00')
$$, 'The same user can move in another game on the same UTC day');

SELECT throws_ok($$
  INSERT INTO public.coin_transactions (player_id, event_id)
  VALUES ('20000000-0000-4000-a000-000000000001', '50000000-0000-4000-a000-000000000001')
$$, '23502', NULL, 'A coin transaction requires an amount');
SELECT throws_ok($$
  INSERT INTO public.coin_transactions (player_id, event_id, amount)
  VALUES ('20000000-0000-4000-a000-000000000003', '50000000-0000-4000-a000-000000000001', 1)
$$, '23503', NULL, 'A coin transaction must reference an existing player');
SELECT throws_ok($$
  INSERT INTO public.coin_transactions (player_id, event_id, amount)
  VALUES ('20000000-0000-4000-a000-000000000001', '50000000-0000-4000-a000-000000000004', 1)
$$, '23503', NULL, 'A coin transaction must reference an existing event');

INSERT INTO public.coin_transactions (player_id, event_id, amount) VALUES
  ('20000000-0000-4000-a000-000000000001', '50000000-0000-4000-a000-000000000001', 10),
  ('20000000-0000-4000-a000-000000000001', '50000000-0000-4000-a000-000000000002', -5),
  ('20000000-0000-4000-a000-000000000002', '50000000-0000-4000-a000-000000000003', 0);
SELECT results_eq($$
  SELECT amount FROM public.coin_transactions
  WHERE player_id IN ('20000000-0000-4000-a000-000000000001', '20000000-0000-4000-a000-000000000002')
  ORDER BY amount
$$, $$VALUES (-5), (0), (10)$$, 'Coin transactions allow negative, zero and positive amounts');

SELECT * FROM finish();
ROLLBACK;
