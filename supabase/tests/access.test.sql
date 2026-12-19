BEGIN;
SELECT plan(30);

SELECT ok(
  NOT has_schema_privilege('anon', 'public', 'CREATE')
  AND NOT has_schema_privilege('authenticated', 'public', 'CREATE'),
  'API clients cannot create objects in the public schema');
SELECT ok(
  NOT has_schema_privilege('anon', 'private', 'USAGE')
  AND NOT has_schema_privilege('authenticated', 'private', 'USAGE'),
  'API clients cannot use the private schema');

SELECT is_empty($$
  SELECT schemaname, tablename FROM pg_tables
  WHERE schemaname IN ('public', 'private') AND NOT rowsecurity
$$, 'All application tables have RLS enabled');
SELECT is_empty($$
  SELECT policyname FROM pg_policies
  WHERE schemaname = 'private' AND tablename IN ('user_roles', 'role_permissions')
$$, 'RBAC tables have no policies');

SELECT table_privs_are(t.schema_name::NAME, t.table_name::NAME, r.role_name::NAME, ARRAY[]::TEXT[])
FROM (VALUES
  ('public', 'boards'),
  ('public', 'tiles'),
  ('public', 'items'),
  ('public', 'games'),
  ('public', 'players'),
  ('public', 'inventory'),
  ('public', 'game_events'),
  ('public', 'item_events'),
  ('public', 'dice_rolls'),
  ('public', 'player_movements'),
  ('public', 'coin_transactions'),
  ('private', 'user_roles'),
  ('private', 'role_permissions')
) AS t(schema_name, table_name)
CROSS JOIN (VALUES ('anon'), ('authenticated')) AS r(role_name);

SELECT * FROM finish();
ROLLBACK;
