BEGIN;
SELECT plan(32);

SELECT throws_ok($$INSERT INTO auth.users (id) VALUES (gen_random_uuid())$$,
  '23514', NULL, 'An account requires user metadata');
SELECT throws_ok($$INSERT INTO auth.users (id, raw_user_meta_data) VALUES (gen_random_uuid(), '{"extra":1}')$$,
  '23514', NULL, 'An account requires a username');
SELECT throws_ok($$INSERT INTO auth.users (id, raw_user_meta_data) VALUES (gen_random_uuid(), '{"username":null}')$$,
  '23514', NULL, 'A username cannot be null');
SELECT throws_ok($$INSERT INTO auth.users (id, raw_user_meta_data) VALUES (gen_random_uuid(), '{"username":123}')$$,
  '23514', NULL, 'A username must be a string');
SELECT throws_ok($$INSERT INTO auth.users (id, raw_user_meta_data) VALUES (gen_random_uuid(), '{"username":""}')$$,
  '23514', NULL, 'A username cannot be empty');
SELECT throws_ok($$INSERT INTO auth.users (id, raw_user_meta_data) VALUES (gen_random_uuid(), '{"username":"   "}')$$,
  '23514', NULL, 'A username cannot contain only spaces');
SELECT throws_ok($$
  INSERT INTO auth.users (id, raw_user_meta_data) VALUES (gen_random_uuid(), jsonb_build_object('username', repeat('Я', 25)))
$$, '23514', NULL, 'A username cannot have 25 characters');
SELECT lives_ok($$
  INSERT INTO auth.users (id, raw_user_meta_data) VALUES (gen_random_uuid(), jsonb_build_object('username', repeat('Я', 24)))
$$, 'A username can have 24 characters');
SELECT lives_ok($$
  INSERT INTO auth.users (id, raw_user_meta_data) VALUES (gen_random_uuid(), '{"username":"Leo_Ёжик_ёлка09"}')
$$, 'A username can contain English and Russian letters, digits and underscores');
SELECT throws_ok(
  format($$
    INSERT INTO auth.users (id, raw_user_meta_data) VALUES (gen_random_uuid(), jsonb_build_object('username', %L))
  $$, username),
  '23514', NULL, 'A username cannot contain ' || reason
)
FROM (VALUES
  (' Leo', 'a space at the start'),
  ('Leo ', 'a space at the end'),
  ('Leo Max', 'a space between words'),
  ('Leo-Max', 'a hyphen'),
  ('Léo', 'an accented Latin letter'),
  ('Літо', 'a Cyrillic letter outside the Russian alphabet'),
  ('Leo٣', 'a non-ASCII digit'),
  ('Leo  Max', 'two adjacent spaces'),
  (E'Leo\tMax', 'a tab'),
  (E'Leo\n', 'a final line feed'),
  (U&'Leo\00A0Max', 'a non-breaking space'),
  (U&'L\200Beo', 'a zero-width space'),
  (U&'L\202Eeo', 'a direction override'),
  (U&'\3164', 'a Hangul filler'),
  ('Leo🐈', 'an emoji'),
  ('Leoℹ', 'a pictographic letter'),
  ('Leo!', 'an exclamation mark')
) AS invalid(username, reason);

INSERT INTO auth.users (id, raw_user_meta_data)
VALUES ('00000000-0000-4000-a000-000000000001', '{"username":"Л","extra":{"a":true}}');
SELECT is(
  (SELECT raw_user_meta_data FROM auth.users WHERE id = '00000000-0000-4000-a000-000000000001'),
  '{"username":"Л"}'::JSONB, 'An insert keeps only the username'
);
SELECT lives_ok($$
  INSERT INTO auth.users (id, raw_user_meta_data) VALUES (gen_random_uuid(), '{"username":"Л"}')
$$, 'Two accounts can have the same username');
UPDATE auth.users SET raw_user_meta_data = '{"username":"Leo","role":"admin"}'
WHERE id = '00000000-0000-4000-a000-000000000001';
SELECT throws_ok($$
  UPDATE auth.users SET raw_user_meta_data = '{}' WHERE id = '00000000-0000-4000-a000-000000000001'
$$, '23514', NULL, 'An update cannot remove the username');
SELECT throws_ok($$
  UPDATE auth.users SET raw_user_meta_data = '{"username":"Leo@"}' WHERE id = '00000000-0000-4000-a000-000000000001'
$$, '23514', NULL, 'An update cannot set an invalid username');
SELECT is(
  (SELECT raw_user_meta_data FROM auth.users WHERE id = '00000000-0000-4000-a000-000000000001'),
  '{"username":"Leo"}'::JSONB, 'An update keeps only the new username'
);

UPDATE auth.users SET deleted_at = NOW() WHERE id = '00000000-0000-4000-a000-000000000001';
UPDATE auth.users SET raw_user_meta_data = '{}' WHERE id = '00000000-0000-4000-a000-000000000001';
SELECT is(
  (SELECT raw_user_meta_data FROM auth.users WHERE id = '00000000-0000-4000-a000-000000000001'),
  '{}'::JSONB, 'Auth can clear the metadata after it sets deleted_at'
);

SELECT * FROM finish();
ROLLBACK;
