BEGIN;
SELECT plan(6);

INSERT INTO auth.users (id, raw_user_meta_data) VALUES
  ('00000000-0000-4000-a000-000000000001', '{"display_name":"Leo"}'),
  ('00000000-0000-4000-a000-000000000002', '{"display_name":"Max"}'),
  ('00000000-0000-4000-a000-000000000003', '{"display_name":"Sam"}');

INSERT INTO private.user_roles VALUES ('00000000-0000-4000-a000-000000000002', 'admin');

WITH board AS (
  INSERT INTO public.boards (name, tiles, curve)
  VALUES ('Broadcast', '[{"kind":"bonus"}]', '[
    {"position":[0,0,0],"in":[0,0,0],"out":[1,0,0]},
    {"position":[3,0,0],"in":[-1,0,0],"out":[0,0,0]}
  ]')
  RETURNING id
)
INSERT INTO public.games (id, board_id, created_by, join_code, started_at, state)
SELECT '00000000-0000-4000-a000-000000000010', id, '00000000-0000-4000-a000-000000000001',
       'BRD222', NOW(), '{"type":"lobby"}'
FROM board;
INSERT INTO public.players (game_id, user_id) VALUES
  ('00000000-0000-4000-a000-000000000010', '00000000-0000-4000-a000-000000000001'),
  ('00000000-0000-4000-a000-000000000010', '00000000-0000-4000-a000-000000000003');

SET LOCAL realtime.topic = 'game:00000000-0000-4000-a000-000000000010';
INSERT INTO realtime.messages (topic, extension, private) VALUES
  (realtime.topic(), 'broadcast', TRUE),
  (realtime.topic(), 'presence', TRUE),
  ('game:00000000-0000-4000-a000-000000000011', 'broadcast', TRUE);

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-a000-000000000001"}';
SELECT results_eq($$SELECT topic, extension FROM realtime.messages$$,
  $$VALUES (realtime.topic(), 'broadcast'::TEXT)$$,
  'A participant can read only broadcasts for the joined topic');
SELECT throws_ok($$INSERT INTO realtime.messages (topic, extension, private)
  VALUES (realtime.topic(), 'broadcast', TRUE)$$,
  '42501', NULL, 'Participants cannot publish game events');

SET LOCAL realtime.topic = 'game:00000000-0000-4000-a000-000000000011';
SELECT is_empty($$SELECT 1 FROM realtime.messages$$, 'A player cannot subscribe to another game');
SET LOCAL realtime.topic = 'game:00000000-0000-4000-a000-000000000010';
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-a000-000000000002"}';
SELECT is_empty($$SELECT 1 FROM realtime.messages$$, 'An admin outside the game cannot subscribe');
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-a000-000000000003"}';
SELECT results_eq($$SELECT topic, extension FROM realtime.messages$$,
  $$VALUES (realtime.topic(), 'broadcast'::TEXT)$$,
  'Another participant can read the same game broadcasts');

SET LOCAL ROLE anon;
SELECT is_empty($$SELECT 1 FROM realtime.messages$$, 'Anonymous clients cannot subscribe');

SELECT * FROM finish();
ROLLBACK;
