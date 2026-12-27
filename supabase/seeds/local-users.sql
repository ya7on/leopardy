-- Use only the local stack. Do not add this file to the shared db.seed list.
WITH new_users AS (
  INSERT INTO auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    confirmation_token, recovery_token, email_change_token_new, email_change,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) VALUES (
    '00000000-0000-0000-0000-000000000000', GEN_RANDOM_UUID(),
    'authenticated', 'authenticated', 'admin@example.test',
    extensions.crypt('pass', extensions.gen_salt('bf', 10)), NOW(),
    '', '', '', '', '{"provider":"email","providers":["email"]}', '{"display_name":"Admin"}', NOW(), NOW()
  )
  ON CONFLICT DO NOTHING
  RETURNING id, email
), new_identities AS (
  INSERT INTO auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
  SELECT id::TEXT, id, JSONB_BUILD_OBJECT('sub', id, 'email', email, 'email_verified', TRUE),
         'email', NOW(), NOW()
  FROM new_users
), local_admin AS (
  SELECT id FROM new_users
  UNION ALL
  SELECT id FROM auth.users WHERE email = 'admin@example.test' AND NOT is_sso_user
), admin_role AS (
  INSERT INTO private.user_roles (user_id, role)
  SELECT id, 'admin' FROM local_admin
  ON CONFLICT (user_id, role) DO NOTHING
), local_game AS (
  SELECT 'c567539d-2fba-42e2-ba78-486ed9c1ac6c'::UUID AS id
), new_game AS (
  INSERT INTO public.games (id, board_id, created_by, join_code, name, started_at)
  SELECT local_game.id, boards.id, local_admin.id, 'TEST23', 'Тестовая игра', NOW()
  FROM local_game CROSS JOIN public.boards CROSS JOIN local_admin
  WHERE boards.name = 'Default board'
  ORDER BY boards.created_at, boards.id
  LIMIT 1
  ON CONFLICT (id) DO NOTHING
)
INSERT INTO public.players (game_id, user_id)
SELECT local_game.id, local_admin.id
FROM local_game CROSS JOIN local_admin
ON CONFLICT (game_id, user_id) DO NOTHING;
