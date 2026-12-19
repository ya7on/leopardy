CREATE FUNCTION private.can_receive_game_events()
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

REVOKE ALL ON FUNCTION private.can_receive_game_events() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.can_receive_game_events() TO authenticated;

CREATE POLICY game_broadcast_receive ON realtime.messages
FOR SELECT TO authenticated
USING (
  extension = 'broadcast'
  AND topic = (SELECT realtime.topic())
  AND (SELECT private.can_receive_game_events())
);

CREATE POLICY user_broadcast_receive ON realtime.messages
FOR SELECT TO authenticated
USING (
  extension = 'broadcast'
  AND topic = (SELECT realtime.topic())
  AND topic = 'user:' || (SELECT auth.uid())::TEXT
);
