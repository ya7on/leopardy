BEGIN;
SELECT plan(14);

SELECT col_is_pk('public', 'dice_rolls', 'id', 'Each roll has its own primary key');
SELECT col_type_is('public', 'dice_rolls', 'value', 'integer', 'Roll values are integers');
SELECT hasnt_column('public', 'dice_rolls', 'player_id', 'Rolls are independent of players');

WITH rolls AS (
  INSERT INTO public.dice_rolls (min, max, value) VALUES (4, 8, 4), (1, 4, 4)
  RETURNING id, created_at
)
SELECT ok(COUNT(DISTINCT id) = 2 AND COUNT(*) FILTER (WHERE created_at = NOW()) = 2,
  'Repeated results get distinct IDs and a default roll time') FROM rolls;

SELECT lives_ok($$INSERT INTO public.dice_rolls (min, max, value) VALUES (5, 5, 5)$$,
  'A single-value range is valid');
SELECT throws_ok($$INSERT INTO public.dice_rolls (max, value) VALUES (6, 3)$$,
  '23502', NULL, 'A roll requires a minimum');
SELECT throws_ok($$INSERT INTO public.dice_rolls (min, value) VALUES (1, 3)$$,
  '23502', NULL, 'A roll requires a maximum');
SELECT throws_ok($$INSERT INTO public.dice_rolls (min, max) VALUES (1, 6)$$,
  '23502', NULL, 'A roll requires a value');
SELECT throws_ok($$INSERT INTO public.dice_rolls (min, max, value) VALUES (2, 5, 1)$$,
  '23514', NULL, 'A roll cannot fall below its minimum');
SELECT throws_ok($$INSERT INTO public.dice_rolls (min, max, value) VALUES (2, 5, 6)$$,
  '23514', NULL, 'A roll cannot exceed its maximum');
SELECT throws_ok($$INSERT INTO public.dice_rolls (min, max, value) VALUES (5, 2, 3)$$,
  '23514', NULL, 'A roll cannot have a reversed range');
SELECT throws_ok($$INSERT INTO public.dice_rolls (min, max, value, created_at) VALUES (1, 6, 1, NULL)$$,
  '23502', NULL, 'A roll requires a creation time');

SELECT table_privs_are('public', 'dice_rolls', 'anon', ARRAY[]::TEXT[],
  'Anonymous users have no direct access to dice rolls');
SELECT table_privs_are('public', 'dice_rolls', 'authenticated', ARRAY[]::TEXT[],
  'Signed-in users have no direct access to dice rolls');

SELECT * FROM finish();
ROLLBACK;
