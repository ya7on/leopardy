BEGIN;
SELECT plan(10);

SELECT results_eq($$
  SELECT position, kind::TEXT
  FROM public.boards
  LEFT JOIN public.tiles ON tiles.board_id = boards.id
  WHERE boards.name = 'Default board'
  ORDER BY position
$$, $$VALUES
  (1, 'bonus'), (2, 'penalty'), (3, 'gift'),
  (4, 'bonus'), (5, 'penalty'), (6, 'gift'),
  (7, 'bonus'), (8, 'penalty'), (9, 'gift'),
  (10, 'bonus')
$$, 'The seeded board has the expected tiles at positions 1 through 10');

INSERT INTO public.boards (id, name) VALUES
  ('40000000-0000-4000-a000-000000000001', 'First board'),
  ('40000000-0000-4000-a000-000000000002', 'Second board');

WITH tile AS (
  INSERT INTO public.tiles (board_id, position, kind)
  VALUES ('40000000-0000-4000-a000-000000000001', -1, 'bonus')
  RETURNING id, created_at, updated_at
)
SELECT ok(
  id IS NOT NULL
  AND created_at BETWEEN STATEMENT_TIMESTAMP() AND CLOCK_TIMESTAMP()
  AND updated_at BETWEEN STATEMENT_TIMESTAMP() AND CLOCK_TIMESTAMP(),
  'A tile gets an ID and timestamps at insertion'
)
FROM tile;

SELECT throws_ok($$
  INSERT INTO public.tiles (board_id, position, kind)
  VALUES ('40000000-0000-4000-a000-000000000001', -1, 'penalty')
$$, '23505', NULL, 'Two tiles cannot share a position on one board');
SELECT lives_ok($$
  INSERT INTO public.tiles (board_id, position, kind)
  VALUES ('40000000-0000-4000-a000-000000000002', -1, 'penalty')
$$, 'Different boards can use the same negative position');
SELECT throws_ok($$INSERT INTO public.tiles (position, kind) VALUES (0, 'bonus')$$,
  '23502', NULL, 'A tile requires a board');
SELECT throws_ok($$
  INSERT INTO public.tiles (board_id, position, kind)
  VALUES ('40000000-0000-4000-a000-000000000003', 0, 'bonus')
$$, '23503', NULL, 'A tile must reference an existing board');
SELECT throws_ok($$
  INSERT INTO public.tiles (board_id, kind) VALUES ('40000000-0000-4000-a000-000000000001', 'bonus')
$$, '23502', NULL, 'A tile requires a position');
SELECT throws_ok($$
  INSERT INTO public.tiles (board_id, position) VALUES ('40000000-0000-4000-a000-000000000001', 0)
$$, '23502', NULL, 'A tile requires a kind');
SELECT lives_ok($$
  INSERT INTO public.tiles (board_id, position, kind)
  VALUES ('40000000-0000-4000-a000-000000000001', 1, 'gift')
$$, 'A tile can have the gift kind');
SELECT throws_ok($$
  INSERT INTO public.tiles (board_id, position, kind)
  VALUES ('40000000-0000-4000-a000-000000000001', 0, 'unknown')
$$, '22P02', NULL, 'A tile cannot have an unknown kind');

SELECT * FROM finish();
ROLLBACK;
