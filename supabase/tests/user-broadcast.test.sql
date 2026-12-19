BEGIN;
SELECT plan(4);

SET LOCAL realtime.topic = 'user:00000000-0000-4000-a000-000000000001';
INSERT INTO realtime.messages (topic, extension, private) VALUES
  (realtime.topic(), 'broadcast', TRUE),
  (realtime.topic(), 'presence', TRUE),
  ('user:00000000-0000-4000-a000-000000000002', 'broadcast', TRUE);

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-a000-000000000001"}';
SELECT results_eq($$SELECT topic, extension FROM realtime.messages$$,
  $$VALUES (realtime.topic(), 'broadcast'::TEXT)$$,
  'Users without game permissions can receive only their own broadcasts');
SELECT throws_ok($$INSERT INTO realtime.messages (topic, extension, private)
  VALUES (realtime.topic(), 'broadcast', TRUE)$$,
  '42501', NULL, 'Users cannot publish to their own channel');

SET LOCAL realtime.topic = 'user:00000000-0000-4000-a000-000000000002';
SELECT is_empty($$SELECT 1 FROM realtime.messages$$, 'Users cannot subscribe to another user’s channel');

SET LOCAL ROLE anon;
SET LOCAL realtime.topic = 'user:00000000-0000-4000-a000-000000000001';
SELECT is_empty($$SELECT 1 FROM realtime.messages$$, 'Anonymous clients cannot subscribe to user channels');

SELECT * FROM finish();
ROLLBACK;
