BEGIN;
SELECT plan(6);

INSERT INTO auth.users (id, raw_user_meta_data) VALUES
  ('00000000-0000-4000-a000-000000000001', '{"username":"Leo"}'),
  ('00000000-0000-4000-a000-000000000002', '{"username":"Max"}'),
  ('00000000-0000-4000-a000-000000000003', '{"username":"Sam"}');
INSERT INTO private.user_roles VALUES
  ('00000000-0000-4000-a000-000000000001', 'player'),
  ('00000000-0000-4000-a000-000000000002', 'player');
INSERT INTO private.role_permissions (role, permission)
VALUES ('player', 'game.play')
ON CONFLICT (role, permission) DO NOTHING;

WITH board AS (
  INSERT INTO public.boards (name, tiles, curve)
  VALUES ('Broadcast', '[{"kind":"bonus"}]', '[
    {"position":[0,0,0],"in":[0,0,0],"out":[1,0,0]},
    {"position":[3,0,0],"in":[-1,0,0],"out":[0,0,0]}
  ]')
  RETURNING id
)
INSERT INTO public.games (id, board_id, created_by, started_at)
SELECT '00000000-0000-4000-a000-000000000010', id, '00000000-0000-4000-a000-000000000001', NOW() FROM board;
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
  'A participant with game.play can only read broadcasts for the joined topic');
SELECT throws_ok($$INSERT INTO realtime.messages (topic, extension, private)
  VALUES (realtime.topic(), 'broadcast', TRUE)$$,
  '42501', NULL, 'Participants cannot publish game events');

SET LOCAL realtime.topic = 'game:00000000-0000-4000-a000-000000000011';
SELECT is_empty($$SELECT 1 FROM realtime.messages$$, 'A player cannot subscribe to another game');
SET LOCAL realtime.topic = 'game:00000000-0000-4000-a000-000000000010';
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-a000-000000000002"}';
SELECT is_empty($$SELECT 1 FROM realtime.messages$$, 'game.play alone does not grant access');
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-a000-000000000003"}';
SELECT is_empty($$SELECT 1 FROM realtime.messages$$, 'A participant without game.play cannot subscribe');

SET LOCAL ROLE anon;
SELECT is_empty($$SELECT 1 FROM realtime.messages$$, 'Anonymous clients cannot subscribe');

SELECT * FROM finish();
ROLLBACK;
