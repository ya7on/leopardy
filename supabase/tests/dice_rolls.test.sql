BEGIN;
SELECT plan(8);

SELECT col_is_pk('public', 'dice_rolls', 'id', 'Each roll has its own primary key');
SELECT col_type_is('public', 'dice_rolls', 'value', 'integer', 'Roll values are integers');
SELECT hasnt_column('public', 'dice_rolls', 'player_id', 'Rolls are independent of players');

WITH rolls AS (
  INSERT INTO public.dice_rolls (value) VALUES (4), (4)
  RETURNING id, created_at
)
SELECT ok(COUNT(DISTINCT id) = 2 AND COUNT(*) FILTER (WHERE created_at = NOW()) = 2,
  'Repeated results get distinct IDs and a default roll time') FROM rolls;

SELECT throws_ok($$INSERT INTO public.dice_rolls DEFAULT VALUES$$,
  '23502', NULL, 'A roll requires a value');
SELECT throws_ok($$INSERT INTO public.dice_rolls (value, created_at) VALUES (1, NULL)$$,
  '23502', NULL, 'A roll requires a creation time');

SELECT table_privs_are('public', 'dice_rolls', 'anon', ARRAY[]::TEXT[],
  'Anonymous users have no direct access to dice rolls');
SELECT table_privs_are('public', 'dice_rolls', 'authenticated', ARRAY[]::TEXT[],
  'Signed-in users have no direct access to dice rolls');

SELECT * FROM finish();
ROLLBACK;
