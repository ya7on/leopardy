-- Run only against the local stack. Keep out of the shared db.seed list.
WITH new_users AS (
  INSERT INTO auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    confirmation_token, recovery_token, email_change_token_new, email_change,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) VALUES (
    '00000000-0000-0000-0000-000000000000', GEN_RANDOM_UUID(),
    'authenticated', 'authenticated', 'admin@example.test',
    extensions.crypt('pass', extensions.gen_salt('bf', 10)), NOW(),
    '', '', '', '', '{"provider":"email","providers":["email"]}', '{}', NOW(), NOW()
  )
  ON CONFLICT DO NOTHING
  RETURNING id, email
)
INSERT INTO auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
SELECT id::TEXT, id, JSONB_BUILD_OBJECT('sub', id, 'email', email, 'email_verified', TRUE),
       'email', NOW(), NOW()
FROM new_users;
