REVOKE USAGE ON SCHEMA private FROM authenticated;
REVOKE ALL ON private.user_roles, private.role_permissions FROM PUBLIC, anon, authenticated;

DROP POLICY "Read permissions for own roles" ON private.role_permissions;
DROP POLICY "Read own roles" ON private.user_roles;
