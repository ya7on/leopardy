BEGIN;
SELECT plan(36);

SELECT results_eq($$
  SELECT position::INTEGER, tile ->> 'kind', (tile ->> 'destination')::INTEGER
  FROM public.boards
  CROSS JOIN jsonb_array_elements(tiles) WITH ORDINALITY AS t(tile, position)
  WHERE name = 'Default board'
  ORDER BY position
$$, $$VALUES
  (1, 'bonus', NULL), (2, 'portal', 6), (3, 'gift', NULL),
  (4, 'bonus', NULL), (5, 'gift', NULL), (6, 'penalty', NULL),
  (7, 'bonus', NULL), (8, 'bonus', NULL), (9, 'gift', NULL),
  (10, 'bonus', NULL), (11, 'bonus', NULL), (12, 'gift', NULL),
  (13, 'portal', 7), (14, 'bonus', NULL), (15, 'penalty', NULL),
  (16, 'gift', NULL), (17, 'curse', NULL), (18, 'penalty', NULL),
  (19, 'gift', NULL), (20, 'portal', 24), (21, 'bonus', NULL),
  (22, 'penalty', NULL), (23, 'gift', NULL), (24, 'bonus', NULL),
  (25, 'bonus', NULL), (26, 'bonus', NULL), (27, 'penalty', NULL),
  (28, 'gift', NULL), (29, 'bonus', NULL), (30, 'gift', NULL),
  (31, 'portal', 25), (32, 'gift', NULL), (33, 'bonus', NULL),
  (34, 'penalty', NULL), (35, 'bonus', NULL), (36, 'curse', NULL),
  (37, 'bonus', NULL), (38, 'portal', 42), (39, 'penalty', NULL),
  (40, 'gift', NULL), (41, 'bonus', NULL), (42, 'penalty', NULL),
  (43, 'bonus', NULL), (44, 'gift', NULL), (45, 'bonus', NULL),
  (46, 'bonus', NULL), (47, 'gift', NULL), (48, 'penalty', NULL),
  (49, 'bonus', NULL), (50, 'bonus', NULL)
$$, 'The default board has the expected tiles at positions 1 thru 50');
SELECT results_eq($$
  SELECT jsonb_array_length(curve), curve -> 0, curve -> -1
  FROM public.boards WHERE name = 'Default board'
$$, $$VALUES (
  14,
  '{"position":[-3.684,0,13.508],"in":[0,0,0],"out":[-7.368,0,6.14]}'::JSONB,
  '{"position":[2.456,0,-2.456],"in":[-2.456,0,0],"out":[0,0,0]}'::JSONB
)$$, 'The default curve has 14 points and the expected start and finish');

WITH board AS (
  INSERT INTO public.boards (name, tiles, curve)
  VALUES ('Test board', '[{"kind":"bonus"}]', '[
    {"position":[0,0,0],"in":[0,0,0],"out":[1,0,0]},
    {"position":[3,0,0],"in":[-1,0,0],"out":[0,0,0]}
  ]')
  RETURNING id, created_at, updated_at
)
SELECT ok(
  id IS NOT NULL
  AND created_at = NOW()
  AND updated_at = NOW(),
  'A board with one tile and two points gets an ID and the transaction start time for both timestamps'
)
FROM board;

SELECT throws_ok($$UPDATE public.boards SET name = NULL WHERE name = 'Test board'$$,
  '23502', NULL, 'A board requires a name');
SELECT throws_ok($$
  INSERT INTO public.boards (name, curve) SELECT name, curve FROM public.boards WHERE name = 'Test board'
$$, '23502', NULL, 'A board requires tiles');
SELECT throws_ok($$
  INSERT INTO public.boards (name, tiles) SELECT name, tiles FROM public.boards WHERE name = 'Test board'
$$, '23502', NULL, 'A board requires a curve');
SELECT lives_ok($$
  INSERT INTO public.boards (name, tiles, curve)
  SELECT 'Large board', jsonb_agg(tiles -> 0), jsonb_agg(curve -> 0)
  FROM public.boards CROSS JOIN generate_series(1, 100)
  WHERE name = 'Test board'
$$, 'A board can have 100 tiles and 100 curve points');

SELECT throws_ok($$UPDATE public.boards SET tiles = '{}' WHERE name = 'Test board'$$,
  '23514', NULL, 'Tiles must be an array');
SELECT throws_ok($$UPDATE public.boards SET tiles = '[]' WHERE name = 'Test board'$$,
  '23514', NULL, 'A board requires at least one tile');
SELECT throws_ok($$
  UPDATE public.boards SET tiles = tiles || (tiles -> 0) WHERE name = 'Large board'
$$, '23514', NULL, 'A board cannot have 101 tiles');
SELECT throws_ok($$UPDATE public.boards SET tiles = '[null]' WHERE name = 'Test board'$$,
  '23514', NULL, 'A tile cannot be null');
SELECT throws_ok($$UPDATE public.boards SET tiles = '[{}]' WHERE name = 'Test board'$$,
  '23514', NULL, 'A tile requires a kind');
SELECT throws_ok($$UPDATE public.boards SET tiles = '[{"kind":"unknown"}]' WHERE name = 'Test board'$$,
  '23514', NULL, 'A tile cannot have an unknown kind');
SELECT throws_ok($$UPDATE public.boards SET tiles = '[{"kind":"gift","position":1}]' WHERE name = 'Test board'$$,
  '23514', NULL, 'A tile cannot have additional fields');
SELECT throws_ok($$UPDATE public.boards SET tiles = '[{"kind":"bonus","destination":0}]' WHERE name = 'Test board'$$,
  '23514', NULL, 'A bonus tile cannot have a destination');
SELECT throws_ok($$UPDATE public.boards SET tiles = '[{"kind":"penalty","destination":0}]' WHERE name = 'Test board'$$,
  '23514', NULL, 'A penalty tile cannot have a destination');
SELECT throws_ok($$UPDATE public.boards SET tiles = '[{"kind":"gift","destination":0}]' WHERE name = 'Test board'$$,
  '23514', NULL, 'A gift tile cannot have a destination');
SELECT throws_ok($$UPDATE public.boards SET tiles = '[{"kind":"curse","destination":0}]' WHERE name = 'Test board'$$,
  '23514', NULL, 'A curse tile cannot have a destination');
SELECT throws_ok($$UPDATE public.boards SET tiles = '[{"destination":0}]' WHERE name = 'Test board'$$,
  '23514', NULL, 'A tile with a destination requires a kind');
SELECT throws_ok($$UPDATE public.boards SET tiles = '[{"kind":"portal"}]' WHERE name = 'Test board'$$,
  '23514', NULL, 'A portal requires a destination');
SELECT throws_ok($$UPDATE public.boards SET tiles = '[{"kind":"portal","destination":-1}]' WHERE name = 'Test board'$$,
  '23514', NULL, 'A portal cannot move a player to the start');
SELECT lives_ok($$UPDATE public.boards SET tiles = '[{"kind":"portal","destination":1}]' WHERE name = 'Test board'$$,
  'The tile schema does not limit the destination to the length of the board');
SELECT throws_ok($$UPDATE public.boards SET tiles = '[{"kind":"portal","destination":0.5}]' WHERE name = 'Test board'$$,
  '23514', NULL, 'A destination must be an integer');
SELECT lives_ok($$UPDATE public.boards SET tiles = '[{"kind":"portal","destination":0}]' WHERE name = 'Test board'$$,
  'A portal can have its own index as the destination');
SELECT lives_ok($$
  UPDATE public.boards SET tiles = '[{"kind":"portal","destination":1},{"kind":"portal","destination":0}]'
  WHERE name = 'Test board'
$$, 'Two portals can move players in opposite directions between the first and last tiles');

SELECT throws_ok($$UPDATE public.boards SET curve = '{}' WHERE name = 'Test board'$$,
  '23514', NULL, 'The curve must be an array');
SELECT throws_ok($$UPDATE public.boards SET curve = curve - 1 WHERE name = 'Test board'$$,
  '23514', NULL, 'A curve requires at least two points');
SELECT throws_ok($$
  UPDATE public.boards SET curve = curve || (curve -> 0) WHERE name = 'Large board'
$$, '23514', NULL, 'A curve cannot have 101 points');
SELECT throws_ok($$UPDATE public.boards SET curve = curve || '[null]' WHERE name = 'Test board'$$,
  '23514', NULL, 'A curve point cannot be null');
SELECT throws_ok($$UPDATE public.boards SET curve = curve #- '{0,position}' WHERE name = 'Test board'$$,
  '23514', NULL, 'A curve point requires a position');
SELECT throws_ok($$UPDATE public.boards SET curve = curve #- '{0,in}' WHERE name = 'Test board'$$,
  '23514', NULL, 'A curve point requires the in field');
SELECT throws_ok($$UPDATE public.boards SET curve = curve #- '{0,out}' WHERE name = 'Test board'$$,
  '23514', NULL, 'A curve point requires the out field');
SELECT throws_ok($$UPDATE public.boards SET curve[0]['tilt'] = '0' WHERE name = 'Test board'$$,
  '23514', NULL, 'A curve point cannot have additional fields');
SELECT throws_ok($$UPDATE public.boards SET curve[0]['position'] = '[0,1]' WHERE name = 'Test board'$$,
  '23514', NULL, 'A position cannot have only two coordinates');
SELECT throws_ok($$UPDATE public.boards SET curve[0]['in'] = '[0,1,2,3]' WHERE name = 'Test board'$$,
  '23514', NULL, 'The in vector cannot have four coordinates');
SELECT throws_ok($$UPDATE public.boards SET curve[0]['out'][1] = '"1"' WHERE name = 'Test board'$$,
  '23514', NULL, 'The out vector requires numeric coordinates');

SELECT * FROM finish();
ROLLBACK;
