INSERT INTO private.role_permissions (role, permission)
VALUES ('admin', 'board.manage'), ('admin', 'item.manage')
ON CONFLICT (role, permission) DO NOTHING;
