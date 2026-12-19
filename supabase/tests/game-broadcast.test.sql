BEGIN;
SELECT plan(6);

INSERT INTO auth.users (id) VALUES
  ('00000000-0000-4000-a000-000000000001'),
  ('00000000-0000-4000-a000-000000000002');

WITH board AS (
  INSERT INTO public.boards (name) VALUES ('Broadcast') RETURNING id
)
INSERT INTO public.games (id, board_id, starts_at)
SELECT '00000000-0000-4000-a000-000000000010', id, NOW() FROM board;
INSERT INTO public.players (game_id, user_id) VALUES
  ('00000000-0000-4000-a000-000000000010', '00000000-0000-4000-a000-000000000001');

SET LOCAL realtime.topic = 'game:00000000-0000-4000-a000-000000000010';
INSERT INTO realtime.messages (topic, extension, private) VALUES
  (realtime.topic(), 'broadcast', TRUE),
  (realtime.topic(), 'presence', TRUE),
  ('game:00000000-0000-4000-a000-000000000011', 'broadcast', TRUE);

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-a000-000000000001"}';
SELECT results_eq($$SELECT topic, extension FROM realtime.messages$$,
  $$VALUES (realtime.topic(), 'broadcast'::TEXT)$$,
  'A participant without roles can read broadcasts for the joined topic');
SELECT throws_ok($$INSERT INTO realtime.messages (topic, extension, private)
  VALUES (realtime.topic(), 'broadcast', TRUE)$$,
  '42501', NULL, 'Participants cannot publish game events');

SET LOCAL realtime.topic = 'game:00000000-0000-4000-a000-000000000011';
SELECT is_empty($$SELECT 1 FROM realtime.messages$$, 'A player cannot subscribe to another game');
SET LOCAL realtime.topic = 'game:00000000-0000-4000-a000-000000000010';
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-a000-000000000002"}';
SELECT is_empty($$SELECT 1 FROM realtime.messages$$, 'A nonparticipant cannot subscribe');

SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-a000-000000000001"}';
SET LOCAL ROLE anon;
SELECT is_empty($$SELECT 1 FROM realtime.messages$$, 'Anonymous clients cannot subscribe');

RESET ROLE;
DELETE FROM public.players WHERE game_id = '00000000-0000-4000-a000-000000000010';
SET LOCAL ROLE authenticated;
SELECT is_empty($$SELECT 1 FROM realtime.messages$$, 'A former participant cannot subscribe');

SELECT * FROM finish();
ROLLBACK;
