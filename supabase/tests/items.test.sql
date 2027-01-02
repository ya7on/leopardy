BEGIN;
SELECT plan(11);

SELECT enum_has_labels('public', 'item_kind', ARRAY['cursed_dice', 'magnet', 'penalty', 'birthday', 'redistribution', 'golden_dice']);
SELECT enum_has_labels('public', 'target_mode', ARRAY['self', 'other_player', 'any_player']);
SELECT results_eq($$
  SELECT kind::TEXT, target_mode::TEXT, price, drop_weight FROM public.items ORDER BY kind::TEXT
$$, $$VALUES
  ('birthday', 'self', NULL, 10),
  ('cursed_dice', 'any_player', 5, 20),
  ('golden_dice', 'any_player', 5, 20),
  ('magnet', 'other_player', NULL, 20),
  ('penalty', 'other_player', 3, 20),
  ('redistribution', 'self', NULL, 1)
$$,
  'The seed sets the target mode, price and drop weight for each item');
SELECT throws_ok($$INSERT INTO public.items DEFAULT VALUES$$,
  '23502', NULL, 'A catalog item requires a kind');
SELECT throws_ok($$INSERT INTO public.items (kind) VALUES ('unknown')$$,
  '22P02', NULL, 'A catalog item cannot have an unknown kind');
SELECT col_is_unique('public', 'items', 'kind', 'Each kind has at most one catalog entry');
SELECT col_type_is('public', 'items', 'kind', 'item_kind', 'The catalog uses the item kind enum');
SELECT col_is_null('public', 'items', 'price', 'An item can be unavailable in the shop');
SELECT col_is_null('public', 'items', 'drop_weight', 'An item can be excluded from random drops');
SELECT col_has_check('public', 'items', 'price', 'The catalog checks item prices');
SELECT col_has_check('public', 'items', 'drop_weight', 'The catalog checks drop weights');

SELECT * FROM finish();
ROLLBACK;
