BEGIN;
SELECT plan(16);

SELECT col_is_pk('public', 'games', 'id', 'The game ID is the primary key');
SELECT col_type_is('public', 'games', 'id', 'uuid', 'Game IDs are UUIDs');

WITH unnamed AS (
  INSERT INTO public.games (id, starts_at)
  VALUES ('10000000-0000-4000-a000-000000000001', NOW()) RETURNING name
)
SELECT ok(name IS NULL, 'A game can be created without a name') FROM unnamed;
WITH named AS (
  UPDATE public.games SET name = 'Winter Cup', updated_at = NOW()
  WHERE id = '10000000-0000-4000-a000-000000000001' RETURNING name
)
SELECT is(name, 'Winter Cup', 'An existing game can be named later') FROM named;
SELECT lives_ok($$
  INSERT INTO public.games (starts_at, name) VALUES (NOW() + INTERVAL '1 day', 'Winter Cup')
$$, 'Games can share a name');

WITH inserted AS (
  INSERT INTO public.games (starts_at) VALUES
    (NOW() - INTERVAL '30 minutes'),
    (NOW()),
    (NOW() + INTERVAL '1 day')
  RETURNING id, starts_at, finished_at
)
SELECT ok(
  COUNT(DISTINCT id) = 3 AND COUNT(finished_at) = 0
    AND COUNT(*) FILTER (WHERE starts_at <= NOW()) = 2,
  'Past, present and future games get distinct IDs and start with no finish time'
) FROM inserted;

WITH scheduled AS (
  INSERT INTO public.games (starts_at) VALUES (NOW() + INTERVAL '1 day')
  RETURNING created_at, updated_at
)
SELECT ok(created_at = NOW() AND updated_at = NOW(),
  'Both timestamps default to insertion time regardless of the game start') FROM scheduled;
SELECT throws_ok($$INSERT INTO public.games (starts_at, created_at) VALUES (NOW(), NULL)$$,
  '23502', NULL, 'A game needs a creation time');
SELECT throws_ok($$INSERT INTO public.games (starts_at, updated_at) VALUES (NOW(), NULL)$$,
  '23502', NULL, 'A game needs an update time');

SELECT throws_ok($$INSERT INTO public.games (starts_at) VALUES (NULL)$$,
  '23502', NULL, 'A game needs a start time');
SELECT throws_ok($$
  INSERT INTO public.games (starts_at, finished_at) VALUES (NOW(), NOW() - INTERVAL '1 second')
$$, '23514', NULL, 'A game cannot finish before it starts');
SELECT lives_ok($$
  INSERT INTO public.games (starts_at, finished_at)
  VALUES ('2026-12-17 20:00:00+04', '2026-12-17 16:00:00+00')
$$, 'A game can finish at the instant it starts, even with different UTC offsets');
SELECT lives_ok($$
  INSERT INTO public.games (starts_at, finished_at) VALUES (NOW() - INTERVAL '1 hour', NOW())
$$, 'A game can finish after it starts');
SELECT throws_ok($$
  UPDATE public.games SET finished_at = starts_at - INTERVAL '1 second'
  WHERE starts_at = NOW()
$$, '23514', NULL, 'Updating a game cannot move its finish before its start');

SELECT table_privs_are('public', 'games', 'anon', ARRAY[]::TEXT[],
  'Anonymous users have no direct access to games');
SELECT table_privs_are('public', 'games', 'authenticated', ARRAY[]::TEXT[],
  'Signed-in users have no direct access to games');

SELECT * FROM finish();
ROLLBACK;
