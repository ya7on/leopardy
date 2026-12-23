BEGIN;
SELECT plan(10);

SELECT enum_has_labels('public', 'item_kind', ARRAY['banana', 'magnet']);
SELECT results_eq($$
  SELECT kind::TEXT, price, drop_weight FROM public.items ORDER BY kind::TEXT
$$, $$VALUES ('banana', 5, 2), ('magnet', NULL, 2)$$,
  'The seed gives both items equal drop weights and sells only the banana for five coins');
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
