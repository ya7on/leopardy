-- Preserve existing read access without restoring revoked grants.
INSERT INTO private.role_permissions (role, permission)
SELECT role, 'game.read'
FROM private.role_permissions
WHERE permission = 'game.play';

CREATE OR REPLACE FUNCTION private.can_receive_game_events()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.players p
    JOIN private.user_roles ur ON ur.user_id = p.user_id
    JOIN private.role_permissions rp ON rp.role = ur.role
    WHERE p.user_id = auth.uid()
      AND rp.permission = 'game.read'
      AND 'game:' || p.game_id::TEXT = realtime.topic()
  );
$$;
