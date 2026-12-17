INSERT INTO private.role_permissions (role, permission)
VALUES ('player', 'game.play')
ON CONFLICT (role, permission) DO NOTHING;
