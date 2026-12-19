import type { QueryExecutor } from '../db.ts'
import type { BroadcastEvent } from '../events.ts'

type SendInput = BroadcastEvent & { topic: string }
type SendGameInput = BroadcastEvent & { gameId: string }
type SendUserInput = BroadcastEvent & { userId: string }

async function send(db: QueryExecutor, { topic, event, payload }: SendInput): Promise<void> {
  await db.query('SELECT realtime.send($1::JSONB, $2, $3, TRUE)', [payload, event, topic])
}

export function sendGame(db: QueryExecutor, { gameId, ...message }: SendGameInput): Promise<void> {
  return send(db, { ...message, topic: `game:${gameId}` })
}

export function sendUser(db: QueryExecutor, { userId, ...message }: SendUserInput): Promise<void> {
  return send(db, { ...message, topic: `user:${userId}` })
}
