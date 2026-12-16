CREATE TYPE private.tournament_role AS ENUM ('player');
CREATE TYPE private.tournament_permission AS ENUM ('game.play');

CREATE TABLE private.user_roles (
  user_id UUID NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  role private.tournament_role NOT NULL,
  PRIMARY KEY (user_id, role)
);

CREATE TABLE private.role_permissions (
  role private.tournament_role NOT NULL,
  permission private.tournament_permission NOT NULL,
  PRIMARY KEY (role, permission)
);

ALTER TABLE private.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.role_permissions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.user_roles, private.role_permissions FROM PUBLIC, anon, authenticated;

INSERT INTO private.role_permissions (role, permission) VALUES ('player', 'game.play');

GRANT USAGE ON SCHEMA private TO authenticated;
GRANT SELECT ON private.user_roles, private.role_permissions TO authenticated;

CREATE POLICY "Read own roles while on the whitelist"
ON private.user_roles FOR SELECT TO authenticated
USING (user_id = (SELECT auth.uid()) AND (SELECT public.has_tournament_access()));

-- RLS on user_roles limits this subquery to the caller's active assignments.
CREATE POLICY "Read permissions for own roles"
ON private.role_permissions FOR SELECT TO authenticated
USING (role IN (SELECT ur.role FROM private.user_roles ur));
