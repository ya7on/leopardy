CREATE POLICY user_broadcast_receive ON realtime.messages
FOR SELECT TO authenticated
USING (
  extension = 'broadcast'
  AND topic = (SELECT realtime.topic())
  AND topic = 'user:' || (SELECT auth.uid())::TEXT
);
