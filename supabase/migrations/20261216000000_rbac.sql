CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;

CREATE TYPE private.app_role AS ENUM ('player');
CREATE TYPE private.app_permission AS ENUM ('game.read', 'game.play');

CREATE TABLE private.user_roles (
  user_id UUID NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  role private.app_role NOT NULL,
  PRIMARY KEY (user_id, role)
);

CREATE TABLE private.role_permissions (
  role private.app_role NOT NULL,
  permission private.app_permission NOT NULL,
  PRIMARY KEY (role, permission)
);

ALTER TABLE private.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.role_permissions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.user_roles, private.role_permissions FROM PUBLIC, anon, authenticated;
